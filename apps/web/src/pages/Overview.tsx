import type { ReactNode } from "react";
import { useMembers, useNotifications } from "../api";
import { Countdown } from "../components/Countdown";
import { Journey } from "../components/Journey";
import { Columns } from "../components/Shell";
import { LightString } from "../components/LightString";
import { ModeToggle } from "../components/ModePicker";
import { Badge, ButtonLink, Card, CardTitle, ErrorMessage, Loading } from "../components/ui";
import { day, inDays, MISSING_LABEL, PERSON_STATUS, todayIST, when } from "../lib/format";
import { MODE_INFO, setLocalMode, useExchangeMode } from "../lib/mode";
import { useEventCtx, type EventCtx } from "./EventLayout";

// Same news as the backend sends, using the names of the pages in this app.
const NEWS: Record<string, string> = {
  NEW_ASSIGNMENT: "You have a match now. Open it on My match.",
  ASSIGNMENT_CHANGED: "Your match has changed because someone left. Meet your new one on My match.",
  COMMITMENT_AFFECTED: "Your match has changed, and you had already bought or sent a gift for the person before. Open My match, and ask the organizer what to do with that gift.",
};

interface Next { title: string; text: ReactNode; to?: string; action?: string }
function nextStep({ event, me, active }: EventCtx): Next {
  const { status, isOrganizer } = event;
  const unfinished = active && me!.missing.length > 0;
  if (status === "CANCELLED") return { title: "This exchange is closed", text: "The organizer ended it. Nothing more will happen here." };
  if (status === "COMPLETED") return { title: "The Santas are revealed!", text: "Find out who was behind your gift.", to: "reveal", action: "Meet my Santa" };
  if (me && !active) return { title: "You left this exchange", text: "You will not give or receive a gift here. You can still delete your data.", to: "privacy", action: "Privacy options" };
  if (status === "RECOVERY_PENDING" && isOrganizer) return { title: "Someone left the exchange", text: "Preview a repaired draw. You decide whether to use it.", to: "recovery", action: "Open Santa Rescue" };
  if (status === "RECOVERY_PENDING") return { title: "The draw is being repaired", text: "Someone left, so your match could change. Hold off on buying until the organizer confirms.", to: unfinished ? "onboarding" : "assignment", action: unfinished ? "Finish my wishlist" : "See my match" };
  if (status === "REGISTRATION_OPEN") {
    if (unfinished) return {
      title: "Finish your wishlist", to: "onboarding", action: "Continue",
      text: <>You join the draw once these are done:<ul className="mt-2 list-disc pl-5 text-ink">{me!.missing.map((m) => <li key={m}>{MISSING_LABEL[m] ?? m}</li>)}</ul></>,
    };
    if (isOrganizer) return { title: "Invite your friends", text: "Send each person their own link, and watch the lights come on.", to: "organizer", action: "Manage invites" };
    return { title: "You are all set", text: "Your wishlist is ready. You can change it until registration closes.", to: "onboarding", action: "Edit my wishlist" };
  }
  if (status === "REGISTRATION_CLOSED") return isOrganizer
    ? { title: "Time for the draw", text: "Registration is closed. Check the draw and publish it.", to: "organizer", action: "Go to the draw" }
    : { title: "The draw is coming", text: unfinished ? "Your wishlist was not finished before registration closed, so you are not in this draw. Talk to your organizer." : "The organizer will publish it soon. Then you will have a present to open." };
  if (active && !unfinished) return { title: "Your match is waiting", text: "Open it when nobody is looking over your shoulder.", to: "assignment", action: "See my match" };
  return { title: "The draw is done", text: isOrganizer ? "Follow how the gifts are going." : "Your wishlist was not finished in time, so you are not in this draw.", ...(isOrganizer && { to: "organizer", action: "See progress" }) };
}

export default function Overview() {
  const ctx = useEventCtx();
  const { event, me } = ctx;
  const members = useMembers(event.eventId, event.status === "REGISTRATION_OPEN");
  const notes = useNotifications(event.eventId, me !== null);
  const next = nextStep(ctx);
  const people = (members.data ?? []).filter((m) => m.status !== "WITHDRAWN");
  const ready = people.filter((m) => m.status === "READY").length;
  const mode = useExchangeMode(event);
  const nearby = mode === "NEARBY";
  const dates = [
    ["Wishlists due", event.registrationClosesOn], ["Draw day", event.drawDate],
    [nearby ? "Gift swap day" : "Gifts delivered", event.deliveryDeadline], ["Reveal day", event.revealDate],
  ] as const;
  const today = todayIST();
  const upcoming = dates.findIndex(([, d]) => d >= today);
  const soon = event.status === "REGISTRATION_OPEN" ? dates[0] : event.status === "REGISTRATION_CLOSED" ? dates[1] : dates[3];
  const counting = !["COMPLETED", "CANCELLED"].includes(event.status) && soon[1] > today;
  return (
    <>
    <Journey status={event.status} />
    <Columns
      main={<>
        <Card className="bg-candle">
          <h2 className="text-3xl">{next.title}</h2>
          <div className="mt-2 text-lg">{next.text}</div>
          {next.to && <ButtonLink to={next.to} className="mt-5">{next.action}</ButtonLink>}
        </Card>
        <Card>
          <CardTitle hint={people.length ? `${ready} of ${people.length} ready. Each bulb lights up when that person's wishlist is finished.` : undefined}>Who is in</CardTitle>
          {members.isPending ? <Loading /> : members.error ? <ErrorMessage error={members.error} onRetry={() => void members.refetch()} />
            : people.length === 0 ? <p className="text-muted">Nobody has joined yet.</p>
            : <LightString bulbs={people.map((m) => ({ id: m.userId, name: m.displayName, on: m.status === "READY", note: m.city && m.status === "READY" ? m.city : m.status === "READY" ? "Ready" : PERSON_STATUS[m.status].label }))} />}
        </Card>
      </>}
      side={<>
        {counting && (
          <div className="on-night relative overflow-hidden rounded-2xl bg-night p-6 text-white">
            <span aria-hidden className="absolute -top-8 -right-8 size-28 rounded-full bg-[#fff3d6]" />
            <h2 className="mb-4 max-w-[75%] text-2xl">{soon[0]} on {day(soon[1])}</h2>
            <Countdown to={soon[1]} onNight />
          </div>
        )}
        {notes.data && notes.data.length > 0 && (
          <Card>
            <CardTitle>News for you</CardTitle>
            <ul className="grid gap-4">{notes.data.map((n) => <li key={n.id}><p className="font-semibold">{NEWS[n.type] ?? n.message}</p><p className="text-base text-muted">{when(n.createdAt)}</p></li>)}</ul>
          </Card>
        )}
        <Card>
          <CardTitle hint={MODE_INFO[mode].description}>Exchange mode</CardTitle>
          {event.mode ? (
            <Badge tone="frost">{MODE_INFO[mode].title}</Badge>
          ) : (
            <ModeToggle value={mode} onChange={(m) => setLocalMode(event.eventId, m)} />
          )}
        </Card>
        <Card>
          <CardTitle>Important dates</CardTitle>
          <ol>
            {dates.map(([label, d], i) => (
              <li key={label} className="relative flex gap-4 pb-5 last:pb-0">
                {i < 3 && <span aria-hidden className={`absolute top-6 bottom-0 left-[9px] w-0.5 ${d < today ? "bg-pine" : "bg-line"}`} />}
                <span aria-hidden className={`relative mt-1 size-5 shrink-0 rounded-full border-[3px] ${d < today ? "border-pine bg-pine" : i === upcoming ? "border-berry bg-lamp" : "border-line bg-white"}`} />
                <span><strong>{label}</strong><br /><span className="text-muted">{day(d)}, {inDays(d)}</span></span>
              </li>
            ))}
          </ol>
        </Card>
      </>}
    />
    </>
  );
}
