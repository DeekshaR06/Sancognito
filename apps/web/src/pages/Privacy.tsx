import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { api, useForget, useRefresh, useSantaView } from "../api";
import { RecipientDetails } from "../components/RecipientCard";
import { Columns } from "../components/Shell";
import { Button, ButtonLink, Card, CardTitle, Confirm, ErrorMessage, Loading } from "../components/ui";
import { useEventCtx } from "./EventLayout";

const WHO = [
  ["Your Santa", "Everything in the preview on this page, after the draw."],
  ["The organizer", "Your name, city and whether your wishlist is ready. Never your wishlist, your budget or your match."],
  ["Everyone in the exchange", "Your name, city and whether your wishlist is ready."],
  ["Nobody in the app", "Your budget, who you avoid and who you want to reconnect with."],
] as const;

export default function Privacy() {
  const { event, active } = useEventCtx();
  const view = useSantaView(event.eventId, active);
  const refresh = useRefresh(event.eventId);
  const forget = useForget(event.eventId);
  const navigate = useNavigate();
  const [ask, setAsk] = useState<"leave" | "delete" | null>(null);
  const leave = useMutation({ mutationFn: () => api.withdraw(event.eventId), onSuccess: async () => { await refresh(); setAsk(null); navigate(".."); } });
  const del = useMutation({ mutationFn: () => api.deleteMyData(event.eventId), onSuccess: () => { navigate("/dashboard", { replace: true }); setTimeout(forget); } });
  const ended = event.status === "COMPLETED" || event.status === "CANCELLED";
  const drawn = event.drawVersion > 0;
  const editable = event.status === "REGISTRATION_OPEN" || event.status === "RECOVERY_PENDING";
  const organizerStuck = event.isOrganizer && drawn;
  return (
    <Columns
      main={active && (
        <Card>
          <CardTitle hint="This is exactly what your Santa sees, nothing more.">What my Santa can see</CardTitle>
          {view.isPending ? <Loading /> : view.error ? <ErrorMessage error={view.error} onRetry={() => void view.refetch()} /> : <>
            <div className="mb-7 rounded-2xl bg-night p-6 text-white"><p className="font-display text-4xl font-semibold break-words">{view.data.displayName}</p>{view.data.city && <p className="mt-1 text-[#dde1f7]">{view.data.city}</p>}</div>
            <RecipientDetails who={view.data} />
            {editable && <ButtonLink to="../onboarding" variant="soft" className="mt-7">Change what I share</ButtonLink>}
          </>}
        </Card>
      )}
      side={<>
        <Card>
          <CardTitle>Who sees what</CardTitle>
          <dl className="grid gap-4">{WHO.map(([who, what]) => <div key={who}><dt className="font-semibold">{who}</dt><dd className="text-muted">{what}</dd></div>)}</dl>
          <p className="mt-5 border-t border-line pt-4 text-muted">Private details are set to be deleted 30 days after the reveal.</p>
        </Card>
        <Card>
          <CardTitle>{active && !ended ? "Leave or delete" : "Delete my data"}</CardTitle>
          {event.isOrganizer && <p className="mb-4 text-muted">{organizerStuck ? "You organize this exchange, so you cannot leave after the draw. You can close or delete it on the Organizer page." : "You organize this exchange. To erase your data, delete the exchange on the Organizer page."}</p>}
          <div className="flex flex-wrap gap-3">
            {active && !ended && !organizerStuck && <Button variant="soft" onClick={() => setAsk("leave")}>Leave this exchange</Button>}
            {!event.isOrganizer && <Button variant="danger" onClick={() => setAsk("delete")}>Delete my data</Button>}
          </div>
        </Card>
        {ask === "leave" && <Confirm title="Leave this exchange?" action="Leave" danger busy={leave.isPending} error={leave.error} onConfirm={() => leave.mutate()} onClose={() => setAsk(null)}>{drawn ? "You will not give or receive a gift. The organizer will need to repair the draw for everyone else." : "You will not be in the draw."} You cannot undo this.</Confirm>}
        {ask === "delete" && <Confirm title="Delete my data?" action="Delete my data" danger busy={del.isPending} error={del.error} onConfirm={() => del.mutate()} onClose={() => setAsk(null)}>We erase your name, city, wishlist and answers from this exchange{active && !ended && ", and you leave it"}. This cannot be undone. Your login stays.</Confirm>}
      </>}
    />
  );
}
