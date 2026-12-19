import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { api, useMyReveal, useRefresh } from "../api";
import { Countdown } from "../components/Countdown";
import { Confetti, Gift } from "../components/Gift";
import { Button, ButtonLink, Confirm, Empty, ErrorMessage, Loading } from "../components/ui";
import { saveSantaCard } from "../lib/card";
import { day, daysUntil, todayIST } from "../lib/format";
import { useEventCtx } from "./EventLayout";

const Night = ({ children }: { children: React.ReactNode }) => <div className="on-night overflow-hidden rounded-3xl bg-night px-5 py-14 text-center text-white">{children}</div>;

export default function Reveal() {
  const { event, active } = useEventCtx();
  const revealed = event.revealStatus === "REVEALED";
  const mine = useMyReveal(event.eventId, revealed && active);
  const refresh = useRefresh(event.eventId);
  const [ask, setAsk] = useState(false);
  const [cardError, setCardError] = useState<unknown>(null);
  const [phase, setPhase] = useState<"wrapped" | "opening" | "open">("wrapped");
  const reveal = useMutation({ mutationFn: () => api.reveal(event.eventId), onSuccess: async () => { await refresh(); setAsk(false); } });

  if (event.drawVersion === 0 || event.status === "CANCELLED") return <Empty title="Nothing to reveal"><p>{event.status === "CANCELLED" ? "This exchange was closed." : "The draw has not happened yet."}</p></Empty>;
  if (!revealed) {
    const left = daysUntil(event.revealDate);
    const can = event.status === "DRAWN" && todayIST() >= event.revealDate;
    return (
      <Night>
        {left > 0 ? <><Gift className="mx-auto w-36" /><h2 className="mt-5 text-4xl">The secret is safe until then</h2><Countdown to={event.revealDate} onNight className="mx-auto mt-6" /></>
          : <><Gift className="mx-auto w-44" /><h2 className="mt-5 text-4xl">It is reveal day!</h2></>}
        <p className="mx-auto mt-3 max-w-md text-lg text-[#dde1f7]">
          {event.status === "RECOVERY_PENDING" ? "Someone left, so the draw must be repaired before the reveal."
            : can ? event.isOrganizer ? "When you are ready, everyone finds out who their Santa was." : "Your organizer will start it. Come back in a little while."
            : `On ${day(event.revealDate)} the organizer can reveal the Santas. Until then, keep your secret.`}
        </p>
        {event.isOrganizer && event.status === "RECOVERY_PENDING" && <ButtonLink to="../recovery" variant="lamp" className="mt-6">Open Santa Rescue</ButtonLink>}
        {event.isOrganizer && can && <Button variant="lamp" className="mt-6" onClick={() => setAsk(true)}>Reveal the Santas</Button>}
        {ask && <Confirm title="Reveal the Santas?" action="Reveal now" busy={reveal.isPending} error={reveal.error} onConfirm={() => reveal.mutate()} onClose={() => setAsk(false)}>Each person will see who gifted them. This happens once and ends the exchange.</Confirm>}
      </Night>
    );
  }
  if (!active) return <Empty title="The Santas are revealed"><p>You did not take part in this exchange, so there is no Santa to show you.</p></Empty>;
  if (mine.error) return <ErrorMessage error={mine.error} onRetry={() => void mine.refetch()} />;
  if (mine.data === undefined) return <Loading />;
  if (mine.data === null) return <Empty title="No Santa this time"><p>You were not part of the final draw.</p></Empty>;
  const { santa } = mine.data;
  if (phase !== "open") {
    const open = () => { setPhase("opening"); setTimeout(() => setPhase("open"), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 950); };
    return (
      <Night>
        <h2 className="text-4xl">Who was your Santa?</h2>
        <Gift open={phase === "opening"} className="mx-auto mt-7 w-56" />
        <Button variant="lamp" className="mt-7" onClick={open} disabled={phase === "opening"}>Find out</Button>
      </Night>
    );
  }
  return (
    <Night>
      <Confetti />
      <div className="pop-in" role="status">
        <Gift open className="mx-auto w-40" />
        <p className="mt-6 text-xl text-[#dde1f7]">Your Secret Santa was</p>
        <h2 className="mt-1 text-[clamp(3rem,9vw,5.5rem)] break-words text-lamp">{santa.displayName}</h2>
        {santa.city && <p className="text-xl">from {santa.city}</p>}
        <p className="mx-auto mt-6 max-w-sm text-lg text-[#dde1f7]">Go and say thank you. Merry Christmas!</p>
        <Button variant="lamp" className="mt-6" onClick={() => { setCardError(null); saveSantaCard(santa.displayName, event.name).catch(setCardError); }}><Download className="size-5" aria-hidden />Save as a picture</Button>
        <ErrorMessage error={cardError} className="mx-auto mt-4 max-w-md text-left text-ink" />
      </div>
    </Night>
  );
}
