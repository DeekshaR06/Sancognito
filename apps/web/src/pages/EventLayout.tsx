import type { Event, ProfileView } from "@santashift/contracts";
import { Gift, House, LifeBuoy, Lock, PartyPopper, ScrollText, Settings2 } from "lucide-react";
import { Navigate, Outlet, useLocation, useOutletContext, useParams } from "react-router";
import { useEvent, useProfile } from "../api";
import { Shell, type Tab } from "../components/Shell";
import { ButtonLink, Empty, ErrorMessage, Loading } from "../components/ui";
import { EVENT_STATUS, range } from "../lib/format";

export interface EventCtx { event: Event; me: ProfileView | null; active: boolean }
export const useEventCtx = () => useOutletContext<EventCtx>();

export default function EventLayout() {
  const { eventId = "" } = useParams();
  const { pathname } = useLocation();
  const info = useEvent(eventId);
  const profile = useProfile(eventId);
  const error = info.error ?? profile.error;
  if (error) {
    const gone = "status" in error && error.status === 404;
    return (
      <Shell back={{ to: "/dashboard", label: "All exchanges" }} title={gone ? "Exchange not found" : "Something went wrong"}>
        {gone ? <Empty title="You are not part of this exchange"><p>It may have been deleted, or you may be logged in with a different email.</p><ButtonLink to="/dashboard" className="mt-5">My exchanges</ButtonLink></Empty>
          : <ErrorMessage error={error} onRetry={() => { void info.refetch(); void profile.refetch(); }} />}
      </Shell>
    );
  }
  if (!info.data || profile.data === undefined) return <Shell title="Opening your exchange"><Loading /></Shell>;

  const event = info.data;
  const me = profile.data;
  const active = me !== null && me.status !== "WITHDRAWN";
  const base = `/events/${eventId}`;
  const onOverview = pathname.replace(/\/$/, "") === base;
  const drawn = event.drawVersion > 0;
  const tabs: Tab[] = [{ to: base, label: "Overview", icon: House, end: true }];
  if (active) tabs.push({ to: `${base}/onboarding`, label: "My wishlist", icon: ScrollText });
  if (active && drawn) tabs.push({ to: `${base}/assignment`, label: "My match", icon: Gift });
  if (event.isOrganizer) tabs.push({ to: `${base}/organizer`, label: "Organizer", icon: Settings2 });
  if (event.isOrganizer && event.status === "RECOVERY_PENDING") tabs.push({ to: `${base}/recovery`, label: "Santa Rescue", icon: LifeBuoy });
  if (drawn && event.status !== "CANCELLED") tabs.push({ to: `${base}/reveal`, label: "Reveal", icon: PartyPopper });
  if (me) tabs.push({ to: `${base}/privacy`, label: "Privacy", icon: Lock });
  return (
    <Shell title={event.name} subtitle={`${EVENT_STATUS[event.status].label}. Gifts between ${range(event.minBudget, event.maxBudget).replace(" to ", " and ")}.`} tabs={tabs} back={onOverview ? { to: "/dashboard", label: "All exchanges" } : { to: base, label: "Back to overview" }}>
      <Outlet context={{ event, me, active } satisfies EventCtx} />
    </Shell>
  );
}
export function MembersOnly() {
  const ctx = useEventCtx();
  return ctx.me ? <Outlet context={ctx} /> : <Navigate to={`/events/${ctx.event.eventId}`} replace />;
}
export function OrganizerOnly() {
  const ctx = useEventCtx();
  return ctx.event.isOrganizer ? <Outlet context={ctx} /> : <Navigate to={`/events/${ctx.event.eventId}`} replace />;
}
