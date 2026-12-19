import type { Member } from "@santashift/contracts";
import { useMutation } from "@tanstack/react-query";
import { Check as Tick, Copy, MessageCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { api, useForget, useInvitations, useMembers, useRefresh, useSummary } from "../api";
import { useAuth } from "../auth/AuthContext";
import { Avatar } from "../components/Avatar";
import { Columns } from "../components/Shell";
import { Badge, Button, ButtonLink, Card, CardTitle, Confirm, ErrorMessage, Loading, TextArea } from "../components/ui";
import { day, DRAW_REASON, PERSON_STATUS } from "../lib/format";
import { useExchangeMode } from "../lib/mode";
import { useEventCtx } from "./EventLayout";

// The API shows each invite code only once, so keep the links for this browser tab.
function useLinks(eventId: string) {
  const key = `santashift.links.${eventId}`;
  const [codes, setCodes] = useState<Record<string, string>>(() => { try { return JSON.parse(sessionStorage.getItem(key) ?? "{}"); } catch { return {}; } });
  const add = (id: string, code: string) => setCodes((old) => {
    const now = { ...old, [id]: code };
    sessionStorage.setItem(key, JSON.stringify(now));
    return now;
  });
  const link = (id: string) => (codes[id] ? `${location.origin}/join/${eventId}/${codes[id]}` : null);
  return { add, link };
}

export default function Organizer() {
  const { event } = useEventCtx();
  const canInvite = event.status === "REGISTRATION_OPEN" || event.status === "RECOVERY_PENDING";
  return (
    <Columns
      main={<>
        {(event.status === "REGISTRATION_OPEN" || event.status === "REGISTRATION_CLOSED") && <DrawCard />}
        {event.status === "RECOVERY_PENDING" && (
          <Card className="bg-candle"><h2 className="text-3xl">Someone left the exchange</h2><p className="mt-2 text-lg">The current draw is still in place. Preview a repaired one whenever you are ready.</p><ButtonLink to="../recovery" className="mt-5">Open Santa Rescue</ButtonLink></Card>
        )}
        {canInvite && <Invites />}
        <People />
      </>}
      side={<><Progress /><EndCard /></>}
    />
  );
}

function DrawCard() {
  const { event } = useEventCtx();
  const refresh = useRefresh(event.eventId);
  const [ask, setAsk] = useState<"close" | "draw" | null>(null);
  const preview = useMutation({ mutationFn: () => api.drawPreview(event.eventId) });
  const done = async () => { await refresh(); setAsk(null); };
  const close = useMutation({ mutationFn: () => api.closeRegistration(event.eventId), onSuccess: async () => { preview.reset(); await done(); } });
  const draw = useMutation({ mutationFn: () => api.draw(event.eventId), onSuccess: done });
  const open = event.status === "REGISTRATION_OPEN";
  const p = preview.data;
  return (
    <Card className="bg-candle">
      <h2 className="text-3xl">{open ? "Check if a draw would work" : "Publish the draw"}</h2>
      <p className="mt-2 text-lg">{open ? "Test it any time. When everyone is ready, close registration and publish." : "Wishlists are locked. Check once more, then let everyone open their present."}</p>
      <div aria-live="polite">
        {p && (
          <div className="mt-4 rounded-xl bg-white p-4">
            <p className="text-lg font-bold">{p.feasible ? "Yes, a full draw is possible." : "Not yet."}</p>
            {p.reason && <p className="mt-1">{DRAW_REASON[p.reason]}</p>}
            <p className="mt-1 text-muted">{p.readyCount} ready{p.notReadyCount > 0 && `, and ${p.notReadyCount} who joined but have not finished. They would be left out.`}</p>
          </div>
        )}
      </div>
      <ErrorMessage error={preview.error} className="mt-4" />
      <div className="mt-5 flex flex-wrap gap-3">
        <Button variant="outline" busy={preview.isPending} onClick={() => preview.mutate()}>Check the draw</Button>
        {open ? <Button onClick={() => setAsk("close")}>Close registration</Button> : <Button onClick={() => setAsk("draw")}>Publish the draw</Button>}
      </div>
      {ask === "close" && <Confirm title="Close registration?" action="Close registration" busy={close.isPending} error={close.error} onConfirm={() => close.mutate()} onClose={() => setAsk(null)}>Nobody can join or change their wishlist after this, and unused invite links stop working. You cannot open it again.</Confirm>}
      {ask === "draw" && <Confirm title="Publish the draw?" action="Publish now" busy={draw.isPending} error={draw.error} onConfirm={() => draw.mutate()} onClose={() => setAsk(null)}>Everyone with a finished wishlist will get a match straight away. This cannot be undone.</Confirm>}
    </Card>
  );
}

function Invites() {
  const { event } = useEventCtx();
  const invites = useInvitations(event.eventId);
  const refresh = useRefresh(event.eventId);
  const { add, link } = useLinks(event.eventId);
  const [names, setNames] = useState("");
  const list = names.split(/[\n,]+/).map((n) => n.trim().slice(0, 60)).filter(Boolean);
  const create = useMutation({
    mutationFn: async () => {
      const left = [...list];
      try {
        while (left.length) { const r = await api.createInvitation(event.eventId, left[0]!); add(r.inviteId, r.inviteCode); left.shift(); }
      } finally { setNames(left.join("\n")); await refresh(); } // names that failed stay in the box
    },
  });
  const renew = useMutation({ mutationFn: (id: string) => api.resendInvitation(event.eventId, id), onSuccess: (r, id) => add(id, r.inviteCode) });
  const submit = (e: FormEvent) => { e.preventDefault(); if (list.length) create.mutate(); };
  return (
    <Card>
      <CardTitle hint="Every person gets their own link, and each link works once. We do not send emails, so share the links yourself.">Invites</CardTitle>
      <form onSubmit={submit} className="mb-6">
          <TextArea label="Who do you want to invite?" hint="Add one name per line. Only you see these names." placeholder={"Asha\nKabir\nMeera"} value={names} onChange={(e) => setNames(e.target.value)} />
          <ErrorMessage error={create.error} className="mt-3" />
          <Button type="submit" className="mt-4" busy={create.isPending} disabled={!list.length}>{list.length > 1 ? `Create ${list.length} links` : "Create link"}</Button>
      </form>
      {invites.isPending ? <Loading /> : invites.error ? <ErrorMessage error={invites.error} onRetry={() => void invites.refetch()} />
        : invites.data.length === 0 ? <p className="text-muted">No invites yet.</p> : (
        <ul className="divide-y divide-line border-t border-line">
          {[...invites.data].sort((a, b) => Number(b.status === "INVITED") - Number(a.status === "INVITED") || a.label.localeCompare(b.label)).map((i) => {
            const url = link(i.inviteId);
            return (
              <li key={i.inviteId} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><strong className="min-w-0 break-words">{i.label}</strong><Badge tone={PERSON_STATUS[i.status].tone}>{PERSON_STATUS[i.status].label}</Badge></div>
                {i.status === "INVITED" && (url
                  ? <Share url={url} label={i.label} event={event.name} />
                  : <div className="mt-2 flex flex-wrap items-center gap-3"><Button variant="soft" className="min-h-11" busy={renew.isPending && renew.variables === i.inviteId} onClick={() => renew.mutate(i.inviteId)}>Get a new link</Button><span className="text-muted">The old link will stop working.</span></div>)}
              </li>
            );
          })}
        </ul>
      )}
      <ErrorMessage error={renew.error} className="mt-3" />
    </Card>
  );
}
function Share({ url, label, event }: { url: string; label: string; event: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt("Copy this link", url); }
  };
  const text = `Hi ${label}! You are invited to our Secret Santa, "${event}". This link is only for you: ${url}`;
  return (
    <div className="mt-3 flex flex-wrap gap-3">
      <Button variant="soft" className="min-h-11" onClick={() => void copy()}>{copied ? <Tick className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />}<span aria-live="polite">{copied ? "Copied" : "Copy link"}</span></Button>
      <a className="inline-flex min-h-11 items-center gap-2 rounded-full bg-mint px-5 font-bold text-[#17503b] no-underline" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><MessageCircle className="size-5" aria-hidden />Share on WhatsApp</a>
    </div>
  );
}

function People() {
  const { event } = useEventCtx();
  const { user } = useAuth();
  const members = useMembers(event.eventId);
  const refresh = useRefresh(event.eventId);
  const navigate = useNavigate();
  const [target, setTarget] = useState<Member | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => api.removeParticipant(event.eventId, id),
    onSuccess: async (r) => { await refresh(); setTarget(null); if (r.status === "RECOVERY_PENDING") navigate("../recovery"); },
  });
  const ended = event.status === "COMPLETED" || event.status === "CANCELLED";
  return (
    <Card>
      <CardTitle hint="You see names and progress only. Budgets, wishlists and matches stay private.">People</CardTitle>
      {members.isPending ? <Loading /> : members.error ? <ErrorMessage error={members.error} onRetry={() => void members.refetch()} />
        : members.data.length === 0 ? <p className="text-muted">Nobody has joined yet.</p> : (
        <ul className="divide-y divide-line">
          {members.data.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
              <Avatar name={m.displayName} />
              <span className="min-w-32 flex-1"><strong className="break-words">{m.displayName}</strong>{m.userId === user?.id && " (you)"}{m.city && <span className="block text-muted">{m.city}</span>}</span>
              <Badge tone={PERSON_STATUS[m.status].tone}>{PERSON_STATUS[m.status].label}</Badge>
              {!ended && m.status !== "WITHDRAWN" && m.userId !== user?.id && <button type="button" onClick={() => { remove.reset(); setTarget(m); }} aria-label={`Remove ${m.displayName}`} className="min-h-11 px-2 font-bold text-berry hover:underline">Remove</button>}
            </li>
          ))}
        </ul>
      )}
      {target && (
        <Confirm title={`Remove ${target.displayName}?`} action="Remove" danger busy={remove.isPending} error={remove.error} onConfirm={() => remove.mutate(target.userId)} onClose={() => setTarget(null)}>
          {event.drawVersion > 0 ? "They leave the exchange and Santa Rescue opens, so you can preview a repaired draw." : "They leave the exchange and will not be in the draw."} This cannot be undone.
        </Confirm>
      )}
    </Card>
  );
}

function Progress() {
  const { event } = useEventCtx();
  const mode = useExchangeMode(event);
  const nearby = mode === "NEARBY";
  const s = useSummary(event.eventId);
  if (s.error) return <ErrorMessage error={s.error} onRetry={() => void s.refetch()} />;
  if (!s.data) return <Card><Loading /></Card>;
  const { gifts: g } = s.data;
  const drawn = event.drawVersion > 0;
  const rows = drawn
    ? nearby
      ? [["Choosing a gift", g.assigned], ["Ready to hand over", g.purchased + g.shipped + g.delivered]] as const
      : [["Choosing a gift", g.assigned], ["Purchased", g.purchased], ["Shipped", g.shipped], ["Delivered", g.delivered]] as const
    : [["Ready for the draw", s.data.ready], ["Wishlist unfinished", s.data.profileIncomplete + s.data.accepted], ["Invite not opened yet", s.data.invited], ["Declined", s.data.declined]] as const;
  const total = rows.reduce((n, [, v]) => n + v, 0);
  return (
    <Card>
      <CardTitle hint={drawn ? "Totals only. You never see whose gift it is." : undefined}>{drawn ? "How the gifts are going" : "How close are we?"}</CardTitle>
      <dl className="grid gap-4">
        {rows.map(([label, v], i) => (
          <div key={label}>
            <div className="flex justify-between gap-4"><dt>{label}</dt><dd className="font-bold">{v}</dd></div>
            <div aria-hidden className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-frost"><div className="h-full rounded-full transition-[width] duration-700" style={{ width: total ? `${(v / total) * 100}%` : 0, background: (drawn ? (nearby ? ["#A9A6D8", "#23694F"] : ["#A9A6D8", "#F2B84B", "#3E7C8C", "#23694F"]) : ["#23694F", "#F2B84B", "#A9A6D8", "#A23F57"])[i] }} /></div>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function EndCard() {
  const { event } = useEventCtx();
  const refresh = useRefresh(event.eventId);
  const navigate = useNavigate();
  const forget = useForget(event.eventId);
  const [ask, setAsk] = useState<"close" | "delete" | null>(null);
  const close = useMutation({ mutationFn: () => api.closeEvent(event.eventId), onSuccess: async () => { await refresh(); setAsk(null); } });
  const del = useMutation({ mutationFn: () => api.deleteEvent(event.eventId), onSuccess: () => { navigate("/dashboard", { replace: true }); setTimeout(forget); } });
  const ended = event.status === "COMPLETED" || event.status === "CANCELLED";
  return (
    <Card>
      <CardTitle hint={event.status === "DRAWN" ? `The reveal unlocks on ${day(event.revealDate)}.` : undefined}>End this exchange</CardTitle>
      <div className="flex flex-wrap gap-3">
        {!ended && <Button variant="soft" onClick={() => setAsk("close")}>Close it early</Button>}
        <Button variant="danger" onClick={() => setAsk("delete")}>Delete everything</Button>
      </div>
      {ask === "close" && <Confirm title="Close this exchange early?" action="Close exchange" danger busy={close.isPending} error={close.error} onConfirm={() => close.mutate()} onClose={() => setAsk(null)}>It ends for everyone, and there will be no reveal. This cannot be undone.</Confirm>}
      {ask === "delete" && <Confirm title="Delete everything?" action="Delete forever" danger busy={del.isPending} error={del.error} onConfirm={() => del.mutate()} onClose={() => setAsk(null)}>This erases the exchange, all wishlists and all matches, for everyone. It cannot be undone.</Confirm>}
    </Card>
  );
}
