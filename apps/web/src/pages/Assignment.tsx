import { GIFT_STATUS_ORDER, type MyAssignment } from "@santashift/contracts";
import { useMutation } from "@tanstack/react-query";
import { Check as Tick } from "lucide-react";
import { useState } from "react";
import { api, useAssignment, useRefresh } from "../api";
import { Gift } from "../components/Gift";
import { ModeToggle } from "../components/ModePicker";
import { RecipientDetails } from "../components/RecipientCard";
import { Columns } from "../components/Shell";
import { Button, Card, CardTitle, Confirm, Empty, ErrorMessage, Loading } from "../components/ui";
import { day, GIFT_LABEL, inDays, range } from "../lib/format";
import { setLocalMode, useExchangeMode } from "../lib/mode";
import { useEventCtx } from "./EventLayout";

/** Remembers that this present was opened without storing the name on the device. */
function mark(eventId: string, a: MyAssignment) {
  let h = 5381;
  for (const c of `${a.recipient.displayName}|${a.recipient.city ?? ""}`) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
  return [`santashift.opened.${eventId}`, h.toString(36)] as const;
}
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };

export default function Assignment() {
  const { event, me, active } = useEventCtx();
  const q = useAssignment(event.eventId, active && event.drawVersion > 0);
  if (!active || event.drawVersion === 0) return <Empty title="No match yet"><p>{active ? "You will have a present to open here after the draw." : "You left this exchange, so you do not have a match."}</p></Empty>;
  if (q.error) return <ErrorMessage error={q.error} onRetry={() => void q.refetch()} />;
  if (q.data === undefined) return <Loading label="Finding your match" />;
  if (q.data === null) return <Empty title="You do not have a match"><p>{event.status === "RECOVERY_PENDING" ? "You joined after the draw. You will get a match when the organizer confirms the repaired draw." : "Only people with a finished wishlist were part of this draw. Talk to your organizer if this is a surprise."}</p></Empty>;
  return <Match key={mark(event.eventId, q.data)[1]} a={q.data} myRange={me!.profile.spendMin !== null && me!.profile.spendMax !== null ? [Math.max(me!.profile.spendMin, event.minBudget), Math.min(me!.profile.spendMax, event.maxBudget)] : undefined} />;
}

function Match({ a, myRange }: { a: MyAssignment; myRange?: [number, number] }) {
  const { event } = useEventCtx();
  const [key, value] = mark(event.eventId, a);
  const [phase, setPhase] = useState<"wrapped" | "opening" | "open">(read(key) === value ? "open" : "wrapped");
  const [asking, setAsking] = useState(false);
  const refresh = useRefresh(event.eventId);
  const mode = useExchangeMode(event);
  const nearby = mode === "NEARBY";
  const steps = nearby ? GIFT_STATUS_ORDER.slice(0, 2) : GIFT_STATUS_ORDER;
  const labelFor = (s: typeof GIFT_STATUS_ORDER[number]) =>
    nearby && s === "PURCHASED" ? "Ready to hand over" : GIFT_LABEL[s];
  const rawAt = GIFT_STATUS_ORDER.indexOf(a.giftStatus);
  const at = nearby ? Math.min(rawAt, 1) : rawAt;
  const done = nearby ? rawAt >= 1 : a.giftStatus === "DELIVERED";
  const next = nearby ? (rawAt === 0 ? "PURCHASED" : undefined) : GIFT_STATUS_ORDER[rawAt + 1];
  const move = useMutation({ mutationFn: () => api.setGiftStatus(event.eventId, next!), onSuccess: async () => { await refresh(); setAsking(false); } });
  const running = event.status === "DRAWN" || event.status === "RECOVERY_PENDING";

  if (phase !== "open") {
    const open = () => {
      setPhase("opening"); write(key, value);
      setTimeout(() => setPhase("open"), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 950);
    };
    return (
      <div className="on-night overflow-hidden rounded-3xl bg-night px-5 py-12 text-center text-white">
        <h2 className="text-4xl">You have a match!</h2>
        <p className="mt-2 text-lg text-[#dde1f7]">Make sure nobody is peeking.</p>
        <button type="button" onClick={open} disabled={phase === "opening"} className="mx-auto mt-6 block rounded-3xl p-4" aria-label="Open your present">
          <Gift open={phase === "opening"} className="w-56" />
        </button>
        <Button variant="lamp" className="mt-5" onClick={open} disabled={phase === "opening"}>Open my present</Button>
      </div>
    );
  }
  return (
    <>
      {event.status === "RECOVERY_PENDING" && <p role="status" className="mb-6 rounded-2xl bg-candle px-5 py-4 font-semibold">Someone left the exchange, so your match could change. If you have not bought anything yet, wait for the organizer to confirm.</p>}
      <Columns
        main={<>
          <div className="pop-in flex flex-wrap items-center gap-6 rounded-3xl bg-night p-7 text-white">
            <Gift open className="w-28 shrink-0" />
            <div className="min-w-0">
              <p className="text-lg text-[#dde1f7]">You are the Secret Santa for</p>
              <h2 className="text-5xl break-words">{a.recipient.displayName}</h2>
              {a.recipient.city && <p className="mt-1 text-lg text-[#dde1f7]">{a.recipient.city}</p>}
            </div>
          </div>
          <Card>
            <CardTitle hint={myRange && `Your own budget is ${range(...myRange)}. ${a.recipient.displayName} cannot see it.`}>What {a.recipient.displayName} would love</CardTitle>
            <RecipientDetails who={a.recipient} myRange={myRange} />
          </Card>
        </>}
        side={
          <Card>
            <CardTitle hint={nearby ? <>Bring your gift on {day(event.deliveryDeadline)}, {inDays(event.deliveryDeadline)}.</> : <>Gifts should arrive by {day(event.deliveryDeadline)}, {inDays(event.deliveryDeadline)}.</>}>Your gift</CardTitle>
            {!event.mode && (
              <div className="mb-5">
                <ModeToggle value={mode} onChange={(m) => setLocalMode(event.eventId, m)} />
              </div>
            )}
            <ol>
              {steps.map((s, i) => (
                <li key={s} aria-current={!done && i === at ? "step" : undefined} className="relative flex items-center gap-4 pb-5 last:pb-0">
                  {i < steps.length - 1 && <span aria-hidden className={`absolute top-8 bottom-0 left-[15px] w-0.5 ${i < at ? "bg-pine" : "bg-line"}`} />}
                  <span aria-hidden className={`relative grid size-8 place-items-center rounded-full font-bold ${i < at || done ? "bg-pine text-white" : i === at ? "bg-berry text-white" : "bg-frost text-muted"}`}>{i < at || done ? <Tick className="size-5" /> : i + 1}</span>
                  <span className={!done && i === at ? "font-bold" : "text-muted"}>{labelFor(s)}</span>
                </li>
              ))}
            </ol>
            {next && running && <Button className="mt-5 w-full" onClick={() => setAsking(true)}>Mark as {labelFor(next).toLowerCase()}</Button>}
            {!next && <p className="mt-5 rounded-xl bg-mint px-4 py-3 font-semibold">{nearby ? "All set! Just bring your gift when you meet up." : "Done! You made someone's Christmas."}</p>}
            <p className="mt-4 text-muted">The organizer sees only how many gifts are at each step, not which one is yours.</p>
          </Card>
        }
      />
      {asking && next && (
        <Confirm title={`Mark as ${labelFor(next).toLowerCase()}?`} action="Yes, update it" busy={move.isPending} error={move.error} onConfirm={() => move.mutate()} onClose={() => { setAsking(false); move.reset(); }}>
          {nearby
            ? "Do this once you have bought or prepared the gift. It protects your match if someone leaves later."
            : "You can only move forward, so do this once it is true. It also protects your match if someone leaves later."}
        </Confirm>
      )}
    </>
  );
}
