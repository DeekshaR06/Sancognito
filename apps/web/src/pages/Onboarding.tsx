import { emptyProfile, getMissingProfileFields, type Event, type Profile } from "@santashift/contracts";
import { useMutation } from "@tanstack/react-query";
import { Check as Tick, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { api, useMembers, useRefresh } from "../api";
import { useAuth } from "../auth/AuthContext";
import { Avatar } from "../components/Avatar";
import { Button, ButtonLink, Card, CardTitle, Check, Empty, ErrorMessage, Input, Loading, TextArea } from "../components/ui";
import { MISSING_LABEL, range, rupees } from "../lib/format";
import { useExchangeMode } from "../lib/mode";
import { useEventCtx } from "./EventLayout";

type Feeling = "none" | "nominate" | "exclude";
interface Form {
  displayName: string; city: string; spendMin: string; spendMax: string;
  happy: string; wanted: string; appreciate: string; avoid: string;
  practical: { name: string; priceMin: string; priceMax: string }[];
  dream: { text: string }[]; surpriseMe: boolean;
  feelings: Record<string, Feeling>;
  share: Profile["shareWithSanta"];
}
const toForm = (p: Profile): Form => ({
  displayName: p.displayName, city: p.city ?? "", spendMin: p.spendMin?.toString() ?? "", spendMax: p.spendMax?.toString() ?? "",
  happy: p.questionnaire.happy, wanted: p.questionnaire.wanted, appreciate: p.questionnaire.appreciate, avoid: p.questionnaire.avoid ?? "",
  practical: p.practical.length ? p.practical.map((i) => ({ name: i.name, priceMin: `${i.priceMin}`, priceMax: `${i.priceMax}` })) : [0, 1].map(() => ({ name: "", priceMin: "", priceMax: "" })),
  dream: p.dream.map((text) => ({ text })), surpriseMe: p.surpriseMe,
  feelings: Object.fromEntries([...p.nominates.map((id) => [id, "nominate"]), ...p.excludes.map((id) => [id, "exclude"])]),
  share: p.shareWithSanta,
});
const isMoney = (s: string) => /^\d{1,8}$/.test(s.trim()) && Number(s) <= 10_000_000;
const num = (s: string) => (isMoney(s) ? Number(s) : null);

/** activeIds: the API only accepts people who are still in the exchange, so anyone who left is dropped. */
function toProfile(f: Form, activeIds: Set<string>): Profile {
  const pick = (x: Feeling) => Object.entries(f.feelings).filter(([id, v]) => v === x && activeIds.has(id)).map(([id]) => id);
  return {
    ...emptyProfile(f.displayName.trim()), city: f.city.trim() || undefined, spendMin: num(f.spendMin), spendMax: num(f.spendMax),
    questionnaire: { happy: f.happy.trim(), wanted: f.wanted.trim(), appreciate: f.appreciate.trim(), avoid: f.avoid.trim() || undefined },
    practical: f.practical.filter((i) => i.name.trim()).map((i) => ({ name: i.name.trim(), priceMin: num(i.priceMin) ?? 0, priceMax: num(i.priceMax) ?? 0 })),
    dream: f.dream.map((d) => d.text.trim()).filter(Boolean), surpriseMe: f.surpriseMe,
    excludes: pick("exclude"), nominates: pick("nominate"), shareWithSanta: f.share,
  };
}

const IDEAS: [string, number, number][] = [
  ["Scented soap set", 100, 250], ["Handmade notebook", 150, 350], ["Filter coffee powder", 200, 450], ["Paperback novel", 250, 500],
  ["Ceramic mug", 300, 600], ["Desk plant", 300, 700], ["Cosy socks", 300, 500], ["Board game", 600, 1200], ["Table lamp", 700, 1500],
  ["Bluetooth speaker", 1000, 2500], ["Backpack", 1200, 2500], ["Headphones", 1500, 4000], ["Kettle", 1200, 2500],
];
const STEPS = ["About you", "Budget", "Questions", "Gift ideas", "People"] as const;
const STEP_FIELDS = [["displayName"], ["spendRange"], ["questionnaire.happy", "questionnaire.wanted", "questionnaire.appreciate"], ["wishlist"], []];

/** Problems on one step, by field. Empty means you can go on. */
function problems(step: number, f: Form, event: Event): Record<string, string> {
  const out: Record<string, string> = {};
  if (step === 0 && !f.displayName.trim()) out.displayName = "Tell your friends who you are.";
  if (step === 1) {
    if (!isMoney(f.spendMin)) out.spendMin = "Enter a whole number of rupees.";
    if (!isMoney(f.spendMax)) out.spendMax = "Enter a whole number of rupees.";
    if (!out.spendMin && !out.spendMax) {
      const [a, b] = [Number(f.spendMin), Number(f.spendMax)];
      if (a > b) out.spendMax = "This must be at least your lowest amount.";
      else if (Math.max(a, event.minBudget) > Math.min(b, event.maxBudget)) out.spendMax = `Some of your range must fall between ${rupees(event.minBudget)} and ${rupees(event.maxBudget)}.`;
    }
  }
  if (step === 2) {
    if (!f.happy.trim()) out.happy = "A few words are enough.";
    if (!f.wanted.trim()) out.wanted = "A few words are enough.";
    if (!f.appreciate.trim()) out.appreciate = "A few words are enough.";
  }
  if (step === 3) {
    f.practical.forEach((p, i) => {
      if (!p.name.trim()) { if (p.priceMin || p.priceMax) out[`name${i}`] = "Name this gift, or remove it."; return; }
      if (!isMoney(p.priceMin) || !isMoney(p.priceMax)) out[`price${i}`] = "Add a rough lowest and highest price.";
      else if (Number(p.priceMin) > Number(p.priceMax)) out[`price${i}`] = "The highest price must be at least the lowest.";
    });
    if (!f.surpriseMe && f.practical.filter((p) => p.name.trim()).length < 2) out.wishlist = "Add at least two gift ideas, or turn on Surprise me.";
  }
  return out;
}

export default function Onboarding() {
  const { event, me } = useEventCtx();
  const members = useMembers(event.eventId);
  if (!me) return null;
  const editable = ["REGISTRATION_OPEN", "RECOVERY_PENDING"].includes(event.status) && me.status !== "WITHDRAWN";
  if (!editable) return (
    <Empty title="Your wishlist is locked">
      <p>Registration is closed, so nothing can be changed now.</p>
      <ButtonLink to="../privacy" variant="soft" className="mt-5">See what my Santa can see</ButtonLink>
    </Empty>
  );
  if (members.error) return <ErrorMessage error={members.error} onRetry={() => void members.refetch()} />;
  if (!members.data) return <Loading />;
  return <Wizard />;
}

function Wizard() {
  const { event, me } = useEventCtx();
  const mode = useExchangeMode(event);
  const nearby = mode === "NEARBY";
  const { user } = useAuth();
  const members = useMembers(event.eventId).data!;
  const others = members.filter((m) => m.userId !== user?.id && ["ACCEPTED", "PROFILE_INCOMPLETE", "READY"].includes(m.status));
  const refresh = useRefresh(event.eventId);
  const { register, control, setValue, getValues } = useForm<Form>({ defaultValues: toForm(me!.profile) });
  const f = useWatch({ control }) as Form;
  const items = useFieldArray({ control, name: "practical" });
  const dreams = useFieldArray({ control, name: "dream" });
  const [step, setStep] = useState(0);
  const [tried, setTried] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const save = useMutation({
    mutationFn: () => api.saveProfile(event.eventId, toProfile(getValues(), new Set(others.map((m) => m.userId)))),
    onSuccess: refresh,
  });
  const errors = tried ? problems(step, f, event) : {};
  const go = (n: number) => { setTried(false); moved.current = true; setStep(n); };
  useEffect(() => { if (moved.current) top.current?.focus(); }, [step]);

  const next = async () => {
    setTried(true);
    if (Object.keys(problems(step, getValues(), event)).length) return;
    try { await save.mutateAsync(); go(step + 1); } catch { /* shown below */ }
  };
  const missing = getMissingProfileFields(toProfile(f, new Set()), event);
  const stepDone = (i: number) => i < 4 ? !STEP_FIELDS[i]!.some((x) => missing.includes(x)) : Object.values(f.feelings).some((v) => v !== "none");
  const tooFar = (p?: Form["practical"][number]) => p && isMoney(p.priceMin) && isMoney(p.priceMax) && (Number(p.priceMin) > event.maxBudget || Number(p.priceMax) < event.minBudget);

  // Only ideas that fit this event's budget and are not on the list yet.
  const quick = IDEAS.filter(([name, lo, hi]) => lo <= event.maxBudget && hi >= event.minBudget && !f.practical.some((p) => p.name.trim().toLowerCase() === name.toLowerCase())).slice(0, 8);
  const addIdea = (name: string, lo: number, hi: number) => {
    const idea = { name, priceMin: `${lo}`, priceMax: `${hi}` };
    const empty = getValues("practical").findIndex((p) => !p.name.trim() && !p.priceMin && !p.priceMax);
    if (empty >= 0) items.update(empty, idea); else items.append(idea, { shouldFocus: false });
  };

  if (step === 5) {
    const done = save.data?.missing.length === 0;
    return (
      <div ref={top} tabIndex={-1} className="mx-auto max-w-2xl outline-none">
        <Card className={done ? "bg-mint" : "bg-candle"}>
          <h2 className="text-3xl">{done ? "Your light is on!" : "Saved, with a few things left"}</h2>
          {done ? <p className="mt-2 text-lg">Your wishlist is finished and you are ready for the draw. You can change anything until registration closes.</p>
            : <ul className="mt-3 list-disc pl-5 text-lg">{save.data?.missing.map((m) => <li key={m}>{MISSING_LABEL[m] ?? m}</li>)}</ul>}
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink to="../organizer">Continue to invites</ButtonLink>
            <ButtonLink to="../privacy">See what my Santa can see</ButtonLink>
            <Button variant="outline" onClick={() => go(0)}>Edit my answers</Button>
          </div>
        </Card>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-3xl">
      <nav aria-label="Wishlist steps">
        <p className="mb-1 font-semibold sm:hidden">Step {step + 1} of 5: {STEPS[step]}</p>
        <ol className="mb-6 grid grid-cols-5 gap-1.5 sm:gap-3">
          {STEPS.map((label, i) => (
            <li key={label}>
              <button type="button" onClick={() => go(i)} aria-current={i === step ? "step" : undefined} className="flex min-h-11 w-full flex-col justify-end gap-1.5 text-left">
                <span className={`flex items-center gap-1 text-[0.9375rem] leading-tight sm:text-base ${i === step ? "font-bold" : "text-muted"}`}><span className="sr-only sm:not-sr-only">{label}</span>{stepDone(i) && <Tick className="size-4 shrink-0 text-pine" aria-label="done" />}</span>
                <span className={`h-1.5 w-full rounded-full ${i === step ? "bg-berry" : stepDone(i) ? "bg-pine" : "bg-line"}`} />
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <form noValidate onSubmit={(e) => { e.preventDefault(); void next(); }} className="grid gap-6">
        <div ref={top} tabIndex={-1} className="grid gap-6 outline-none">
          {step === 0 && <>
            <Card>
              <CardTitle hint="Everyone in this exchange can see your name and city.">About you</CardTitle>
              <div className="grid gap-5 sm:grid-cols-2">
                <Input label="Your name" maxLength={50} {...register("displayName")} error={errors.displayName} />
                <Input label="Your city" optional maxLength={60} {...register("city")} />
              </div>
            </Card>
            <Card>
              <CardTitle hint="Your Santa always sees your name, your gift ideas and whether you like surprises. You choose the rest.">What your Santa can see</CardTitle>
              <Check label="Show my city" hint={nearby ? "Optional for friends living close by." : "Helps with delivery times."} {...register("share.city")} />
              <Check label="Show my answers to the questions" hint="Helps them choose something thoughtful." {...register("share.questionnaire")} />
              <Check label="Show my dream gifts" hint="For inspiration only." {...register("share.dream")} />
              <p className="mt-4 rounded-xl bg-frost px-4 py-3">Your budget, the people you avoid and the people you want to reconnect with are never shown to anyone in the app, including the organizer.</p>
            </Card>
          </>}
          {step === 1 && (
            <Card>
              <CardTitle hint={`This exchange is for gifts between ${rupees(event.minBudget)} and ${rupees(event.maxBudget)}. Choose what feels comfortable for you.`}>What would you like to spend?</CardTitle>
              <div className="grid grid-cols-2 gap-5">
                <Input label="From (₹)" inputMode="numeric" placeholder={`${event.minBudget}`} {...register("spendMin")} error={errors.spendMin} />
                <Input label="To (₹)" inputMode="numeric" placeholder={`${event.maxBudget}`} {...register("spendMax")} error={errors.spendMax} />
              </div>
              <p className="mt-5 rounded-xl bg-frost px-4 py-3">Private. We use it to match you with someone whose gift ideas you can afford. Nobody is told what you chose.</p>
            </Card>
          )}
          {step === 2 && (
            <Card>
              <CardTitle hint="Short answers are perfect.">Help your Santa know you</CardTitle>
              <div className="grid gap-5">
                <TextArea label="What makes you happy?" maxLength={500} placeholder="Filter coffee, old Kannada songs, rainy evenings" {...register("happy")} error={errors.happy} />
                <TextArea label="What have you been wanting lately?" maxLength={500} placeholder="A good reading lamp" {...register("wanted")} error={errors.wanted} />
                <TextArea label="What kind of gifts do you appreciate?" maxLength={500} placeholder="Handmade things, useful things" {...register("appreciate")} error={errors.appreciate} />
                <TextArea label="Anything to avoid?" optional maxLength={500} placeholder="Perfume, anything with nuts" {...register("avoid")} />
              </div>
            </Card>
          )}
          {step === 3 && <>
            <Card className="bg-candle"><Check label="Surprise me" hint="I am happy with anything. This also makes it easier to find everyone a match." {...register("surpriseMe")} /></Card>
            <Card>
              <CardTitle hint={f.surpriseMe ? "Optional now, but ideas still help your Santa." : "Add at least two, with rough prices. A mix of prices makes a match easier."}>Gift ideas you would love</CardTitle>
              <ul className="grid gap-5">
                {items.fields.map((row, i) => (
                  <li key={row.id} className="grid grid-cols-2 gap-3 rounded-xl border border-line p-4 sm:grid-cols-[2fr_1fr_1fr_auto] sm:items-start">
                    <Input className="col-span-2 sm:col-span-1" label="Gift" maxLength={80} placeholder={["Paperback novel", "Ceramic mug"][i] ?? "Gift idea"} {...register(`practical.${i}.name`)} error={errors[`name${i}`]} />
                    <Input label="Lowest ₹" inputMode="numeric" {...register(`practical.${i}.priceMin`)} />
                    <Input label="Highest ₹" inputMode="numeric" {...register(`practical.${i}.priceMax`)} />
                    <button type="button" aria-label={`Remove gift ${i + 1}`} onClick={() => items.remove(i)} className="col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-frost px-3 font-semibold sm:col-span-1 sm:mt-8"><Trash2 className="size-5" aria-hidden /><span className="sm:hidden">Remove</span></button>
                    {errors[`price${i}`] ? <p className="col-span-full font-semibold text-berry">{errors[`price${i}`]}</p>
                      : tooFar(f.practical[i]) && <p className="col-span-full text-muted">This is outside the event budget of {range(event.minBudget, event.maxBudget)}, so it will not help find you a match.</p>}
                  </li>
                ))}
              </ul>
              {errors.wishlist && <p role="alert" className="mt-4 font-semibold text-berry">{errors.wishlist}</p>}
              {quick.length > 0 && items.fields.length < 20 && (
                <div className="mt-5">
                  <p className="font-semibold">Need a nudge? Tap to add, then change anything you like.</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {quick.map(([name, lo, hi]) => (
                      <button key={name} type="button" onClick={() => addIdea(name, lo, hi)} className="min-h-11 rounded-full border border-muted/40 bg-snow px-4 font-semibold hover:bg-candle">{name} <span className="font-normal text-muted">{range(lo, hi)}</span></button>
                    ))}
                  </div>
                </div>
              )}
              {items.fields.length < 20 && <Button variant="soft" className="mt-5" onClick={() => items.append({ name: "", priceMin: "", priceMax: "" })}><Plus className="size-5" aria-hidden />Add a gift idea</Button>}
            </Card>
            <Card>
              <CardTitle hint="Just for inspiration. Nobody is expected to buy these, and they never affect your match.">Dream gifts</CardTitle>
              <ul className="grid gap-3">
                {dreams.fields.map((row, i) => (
                  <li key={row.id} className="flex items-end gap-3">
                    <Input className="grow" label={`Dream ${i + 1}`} maxLength={120} {...register(`dream.${i}.text`)} />
                    <button type="button" aria-label={`Remove dream ${i + 1}`} onClick={() => dreams.remove(i)} className="grid size-12 shrink-0 place-items-center rounded-xl bg-frost"><Trash2 className="size-5" aria-hidden /></button>
                  </li>
                ))}
              </ul>
              {dreams.fields.length < 20 && <Button variant="soft" className="mt-4" onClick={() => dreams.append({ text: "" })}><Plus className="size-5" aria-hidden />Add a dream gift</Button>}
            </Card>
          </>}
          {step === 4 && (
            <Card>
              <CardTitle hint="Optional and private. Nobody is told what you choose here, and you never need to give a reason.">Anyone special, or anyone to avoid?</CardTitle>
              {others.length === 0 ? <p className="rounded-xl bg-frost px-4 py-3">Nobody else has joined yet. Come back here any time before registration closes.</p> : (
                <ul className="divide-y divide-line">
                  {others.map((m) => (
                    <li key={m.userId}>
                      <fieldset className="flex flex-wrap items-center justify-between gap-3 py-4">
                        <legend className="sr-only">{m.displayName}</legend>
                        <Avatar name={m.displayName} />
                        <span aria-hidden className="min-w-28 flex-1"><strong className="break-words">{m.displayName}</strong>{m.city && <span className="block text-muted">{m.city}</span>}</span>
                        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                          {([["none", "No preference"], ["nominate", "Reconnect"], ["exclude", "Avoid"]] as const).map(([value, label]) => {
                            const on = (f.feelings[m.userId] ?? "none") === value;
                            return (
                              <label key={value} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 font-semibold ${on ? value === "exclude" ? "border-berry bg-berry text-white" : value === "nominate" ? "border-pine bg-mint" : "border-muted bg-frost" : "border-line bg-white"}`}>
                                <input type="radio" name={m.userId} checked={on} onChange={() => setValue("feelings", { ...getValues("feelings"), [m.userId]: value }, { shouldDirty: true })} className="size-4 accent-berry" />{label}
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-4 text-muted"><strong className="text-ink">Reconnect</strong> only counts if they choose you too, and it is never a promise. <strong className="text-ink">Avoid</strong> always works, in both directions. More people may join later, so check back.</p>
            </Card>
          )}
        </div>
        <ErrorMessage error={save.error} />
        <div className="flex flex-wrap justify-between gap-3">
          {step > 0 ? <Button variant="soft" onClick={() => go(step - 1)}>Back</Button> : <span />}
          <Button type="submit" busy={save.isPending}>{step === 4 ? "Save my wishlist" : "Save and continue"}</Button>
        </div>
      </form>
    </div>
  );
}
