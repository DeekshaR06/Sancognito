import type { RecoveryPreview } from "@santashift/contracts";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError, useRefresh } from "../api";
import { Columns } from "../components/Shell";
import { Button, ButtonLink, Card, CardTitle, Confirm, Empty, ErrorMessage } from "../components/ui";
import { DRAW_REASON } from "../lib/format";
import { useEventCtx } from "./EventLayout";

export default function Recovery() {
  const { event } = useEventCtx();
  const refresh = useRefresh(event.eventId);
  const [plan, setPlan] = useState<RecoveryPreview | null>(null);
  const [ask, setAsk] = useState(false);
  const [note, setNote] = useState("");
  const preview = useMutation({ mutationFn: () => api.recoveryPreview(event.eventId), onSuccess: (p) => { setPlan(p); setNote(""); } });
  const commit = useMutation({
    mutationFn: () => api.recoveryCommit(event.eventId, plan!.previewId),
    onSuccess: async () => { setAsk(false); await refresh(); },
    onError: (e) => { if (e instanceof ApiError && e.code === "STALE_PREVIEW") { setAsk(false); setPlan(null); setNote("Something changed since that preview, so it is out of date. Make a new one."); } },
  });
  const cancel = useMutation({ mutationFn: () => api.recoveryCancel(event.eventId), onSuccess: () => { setPlan(null); setNote("We kept the current draw. Santa Rescue stays open until you confirm a repaired draw."); } });

  if (commit.isSuccess) return (
    <Card className="mx-auto max-w-2xl bg-mint">
      <h2 className="text-3xl">Christmas is saved!</h2>
      <p className="mt-2 text-lg">The repaired draw is live. Everyone whose match changed will see it on their overview.</p>
      <ButtonLink to="../organizer" className="mt-5">Back to the exchange</ButtonLink>
    </Card>
  );
  if (event.status !== "RECOVERY_PENDING") return <Empty title="Nothing to rescue"><p>If someone leaves after the draw, you can repair it here.</p></Empty>;

  const total = plan ? plan.preserved + plan.changed : 0;
  return (
    <>
    <Columns
      main={<>
        <Card>
          <CardTitle hint={plan ? undefined : "We look for a new full draw that changes as little as possible. Nothing happens until you confirm."}>Santa Rescue</CardTitle>
          {note && <p role="status" className="mb-5 rounded-xl bg-candle px-4 py-3 font-semibold">{note}</p>}
          {!plan && <Button busy={preview.isPending} onClick={() => preview.mutate()}>Preview a repaired draw</Button>}
          {plan && !plan.feasible && (
            <div aria-live="polite">
              <p className="text-xl font-bold">We could not repair the draw yet.</p>
              <p className="mt-2">{plan.reason && DRAW_REASON[plan.reason]}</p>
              <p className="mt-2 text-muted">You can invite someone new, ask people to update their wishlists, or close the exchange. The current draw has not changed.</p>
              <div className="mt-5 flex flex-wrap gap-3"><ButtonLink to="../organizer">Invite a replacement</ButtonLink><Button variant="soft" busy={preview.isPending} onClick={() => preview.mutate()}>Try again</Button></div>
            </div>
          )}
          {plan?.feasible && (
            <div aria-live="polite">
              <p className="text-lg">We found a full draw for {total} people.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-mint p-5"><p className="font-display text-6xl font-semibold">{plan.preserved}</p><p className="font-semibold">{plan.preserved === 1 ? "match stays" : "matches stay"} the same</p></div>
                <div className="rounded-2xl bg-candle p-5"><p className="font-display text-6xl font-semibold">{plan.changed}</p><p className="font-semibold">{plan.changed === 1 ? "match is" : "matches are"} new or changed</p></div>
              </div>
              <div aria-hidden className="mt-5 flex gap-1.5">{Array.from({ length: total }, (_, i) => <span key={i} className={`h-4 flex-1 rounded-full ${i < plan.preserved ? "bg-pine" : "bg-[#F2B84B]"}`} />)}</div>
              <dl className="mt-6 divide-y divide-line border-y border-line">
                {([["Purchased gifts affected", plan.purchasedAffected], ["Shipped or delivered gifts affected", plan.shippedAffected]] as const).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-3"><dt>{k}</dt><dd className={`font-bold ${v ? "text-berry" : "text-pine"}`}>{v || "None"}</dd></div>
                ))}
              </dl>
              {plan.purchasedAffected + plan.shippedAffected > 0 && <p className="mt-4 rounded-xl bg-[#fdeef1] px-4 py-3 font-semibold">Some people already bought or sent a gift for someone who is no longer their match. The app will tell them privately. Please help them decide what to do with it.</p>}
              <div className="mt-6 flex flex-wrap gap-3">
                <Button onClick={() => { commit.reset(); setAsk(true); }}>Use this draw</Button>
                <Button variant="soft" busy={cancel.isPending} onClick={() => cancel.mutate()}>Keep the current draw</Button>
              </div>
              <p className="mt-4 text-muted">This preview works for 30 minutes.</p>
            </div>
          )}
          <ErrorMessage error={preview.error ?? cancel.error} className="mt-5" />
        </Card>
      </>}
      side={<>
        <Card>
          <CardTitle>What we protect first</CardTitle>
          <ol className="grid gap-3">
            {["Gifts already shipped or delivered", "Gifts already purchased", "Every other match that still works", "People who both chose to reconnect"].map((t, i) => <li key={t} className="flex gap-3"><span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-night font-bold text-lamp">{i + 1}</span>{t}</li>)}
          </ol>
        </Card>
        <Card className="bg-frost"><h2 className="text-xl">Matches stay secret</h2><p className="mt-2">You see totals only, never who has whom. The reveal waits until a repaired draw is confirmed.</p></Card>
      </>}
    />
      {ask && <Confirm title="Use the repaired draw?" action="Confirm new draw" busy={commit.isPending} error={commit.error} onConfirm={() => commit.mutate()} onClose={() => setAsk(false)}>It replaces the current draw for everyone straight away. This cannot be undone.</Confirm>}
    </>
  );
}
