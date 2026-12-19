import type { Event, ExchangeMode } from "@santashift/contracts";
import { ArrowRight, CalendarHeart, Gift as GiftIcon, Plus, Send } from "lucide-react";
import { Link } from "react-router";
import { useEvents } from "../api";
import strip from "../assets/strip.svg";
import { Countdown } from "../components/Countdown";
import { Gift } from "../components/Gift";
import { stageOf } from "../components/Journey";
import { Shell } from "../components/Shell";
import { Badge, ButtonLink, ErrorMessage, Loading } from "../components/ui";
import { day, EVENT_STATUS, inDays, range, todayIST } from "../lib/format";
import { MODE_INFO, useExchangeMode } from "../lib/mode";

function nextDate(e: Event, mode: ExchangeMode): string {
  switch (e.status) {
    case "REGISTRATION_OPEN": return `Registration closes ${inDays(e.registrationClosesOn)}, ${day(e.registrationClosesOn)}`;
    case "REGISTRATION_CLOSED": return `Draw planned for ${day(e.drawDate)}`;
    case "DRAWN": return mode === "NEARBY"
      ? `Gift swap ${inDays(e.deliveryDeadline)}, ${day(e.deliveryDeadline)}`
      : `Gifts due ${inDays(e.deliveryDeadline)}, ${day(e.deliveryDeadline)}`;
    case "RECOVERY_PENDING": return e.isOrganizer ? "Someone left. Open Santa Rescue." : "Someone left. The organizer is fixing the draw.";
    case "COMPLETED": return "See who your Santa was";
    case "CANCELLED": return "This exchange was closed";
  }
}

function EventCard({ e }: { e: Event }) {
  const mode = useExchangeMode(e);
  return (
    <li>
      <Link to={`/events/${e.eventId}`} className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-white text-ink no-underline transition-shadow hover:shadow-xl hover:shadow-ink/15">
        <span className={`relative block h-32 overflow-hidden bg-night ${e.status === "CANCELLED" ? "grayscale" : ""}`}>
          <img src={strip} alt="" className="absolute inset-0 h-full w-full object-cover object-right-bottom transition-transform duration-700 group-hover:scale-105" />
          <span className="absolute top-4 left-4 flex flex-wrap gap-2">
            <Badge tone={EVENT_STATUS[e.status].tone}>{EVENT_STATUS[e.status].label}</Badge>
            <Badge tone="frost">{MODE_INFO[mode].badge}</Badge>
            {e.isOrganizer && <Badge>You organize</Badge>}
          </span>
        </span>
        <span className="flex grow flex-col p-6">
          <span className="font-display text-2xl leading-tight font-semibold break-words">{e.name}</span>
          <span className="mt-2 text-muted">{nextDate(e, mode)}</span>
          {stageOf(e.status) >= 0 && <span aria-hidden className="mt-5 flex gap-1.5">{[0, 1, 2, 3].map((i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < stageOf(e.status) ? "bg-pine" : i === stageOf(e.status) ? "bg-berry" : "bg-line"}`} />)}</span>}
          <span className="mt-auto flex items-center justify-between pt-5 font-semibold">{range(e.minBudget, e.maxBudget)}<ArrowRight aria-hidden className="text-berry transition-transform group-hover:translate-x-1" /></span>
        </span>
      </Link>
    </li>
  );
}

function christmas() {
  const today = todayIST(), year = Number(today.slice(0, 4));
  return today < `${year}-12-25` ? `${year}-12-25` : `${year + 1}-12-25`;
}
const START = [
  [CalendarHeart, "Pick your dates", "Name the exchange and set a budget range."],
  [Send, "Share private links", "One for each friend, ready to send on WhatsApp."],
  [GiftIcon, "Open presents", "Meet your match, send a gift, then find out who your Santa was."],
] as const;

export default function Dashboard() {
  const { data, isPending, error, refetch } = useEvents();
  const events = [...(data ?? [])].sort((a, b) => Number(a.status === "CANCELLED") - Number(b.status === "CANCELLED") || a.revealDate.localeCompare(b.revealDate));
  const isToday = todayIST().endsWith("-12-25");
  return (
    <Shell back={{ to: "/", label: "Front page" }} title="Your exchanges" subtitle={isToday ? "Merry Christmas!" : undefined}>
      {isPending ? <Loading /> : error ? <ErrorMessage error={error} onRetry={() => void refetch()} /> : events.length === 0 ? (
        <div className="overflow-hidden rounded-3xl border border-line bg-white">
          <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_1.3fr]">
            <Gift className="mx-auto w-48 lg:w-64" />
            <div>
              <h2 className="text-4xl">Nothing here yet</h2>
              <p className="mt-2 text-lg text-muted">Start an exchange for your friends. If someone invited you, open the private link they sent.</p>
              <ButtonLink to="/events/new" className="mt-6"><Plus className="size-5" aria-hidden />Create an exchange</ButtonLink>
            </div>
          </div>
          <ol className="grid gap-7 bg-frost p-6 sm:p-10 md:grid-cols-3">
            {START.map(([Icon, title, text]) => <li key={title}><span className="grid size-12 place-items-center rounded-full bg-night text-lamp"><Icon aria-hidden /></span><h3 className="mt-3 text-xl">{title}</h3><p className="mt-1 text-muted">{text}</p></li>)}
          </ol>
        </div>
      ) : (
        <ul className="grid gap-6 md:grid-cols-2">
          {events.map((e) => <EventCard key={e.eventId} e={e} />)}
          <li>
            <Link to="/events/new" className="flex h-full min-h-44 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-muted/40 p-6 text-xl font-bold text-ink no-underline hover:border-berry hover:bg-white">
              <span className="grid size-14 place-items-center rounded-full bg-berry text-white"><Plus aria-hidden /></span>Create an exchange
            </Link>
          </li>
        </ul>
      )}
      {!isToday && (
        <section className="on-night relative mt-7 flex flex-wrap items-center justify-between gap-6 overflow-hidden rounded-3xl bg-night p-7 text-white sm:px-10">
          <h2 className="text-3xl">Christmas is coming</h2>
          <Countdown to={christmas()} onNight className="w-full sm:w-96" />
        </section>
      )}
    </Shell>
  );
}
