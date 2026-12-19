import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api, useRefresh } from "../api";
import { forgetNext, rememberNext, useAuth } from "../auth/AuthContext";
import { Gift } from "../components/Gift";
import { Shell } from "../components/Shell";
import { Button, ButtonLink, Card, Confirm, Empty, ErrorMessage, Input, Loading } from "../components/ui";

export default function Join() {
  const { eventId = "", code = "" } = useParams();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const refresh = useRefresh(eventId);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [declining, setDeclining] = useState(false);
  const join = useMutation({
    mutationFn: () => api.join(eventId, { inviteCode: code, displayName: name.trim(), city: city.trim() || undefined }),
    onSuccess: async () => { forgetNext(); await refresh(); navigate(`/events/${eventId}/onboarding`, { replace: true }); },
  });
  const decline = useMutation({ mutationFn: () => api.decline(eventId, code), onSuccess: () => { forgetNext(); setDeclining(false); } });

  if (loading) return <Loading />;
  if (decline.isSuccess) return <Shell back={{ to: "/dashboard", label: "All exchanges" }} title="You declined the invite" narrow><Empty title="That is completely fine"><p>The organizer will see that this invite was declined. If you change your mind, ask them for a new link.</p></Empty></Shell>;
  return (
    <Shell back={{ to: user ? "/dashboard" : "/", label: user ? "All exchanges" : "Front page" }} title="You are invited!" subtitle="Someone wants you in their Secret Santa." narrow>
      <Card>
        <div className="flex flex-col gap-7 sm:flex-row sm:items-start">
          <Gift className="mx-auto w-36 shrink-0" />
          {user ? (
            <form className="grid grow gap-5" onSubmit={(e) => { e.preventDefault(); join.mutate(); }}>
              <Input label="Your name" required maxLength={50} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" hint="Use the name your friends know." />
              <Input label="Your city" optional maxLength={60} value={city} onChange={(e) => setCity(e.target.value)} hint="Everyone in this exchange can see your name and city." />
              <ErrorMessage error={join.error} />
              <div className="flex flex-wrap gap-3">
                <Button type="submit" busy={join.isPending} disabled={!name.trim()}>Join the exchange</Button>
                <Button variant="soft" onClick={() => setDeclining(true)}>No thanks</Button>
              </div>
              {join.error && <p className="text-muted">Already joined? <Link className="font-bold text-berry" to={`/events/${eventId}`}>Open the exchange</Link></p>}
            </form>
          ) : (
            <div>
              <h2 className="text-2xl">First, tell us it is you</h2>
              <p className="mt-2 text-muted">Create an account or log in, and we will bring you straight back to this invite.</p>
              <div className="mt-5 flex flex-wrap gap-3" onClickCapture={() => rememberNext(`/join/${eventId}/${code}`)}>
                <ButtonLink to="/register">Create an account</ButtonLink>
                <ButtonLink to="/login" variant="soft">Log in</ButtonLink>
              </div>
            </div>
          )}
        </div>
      </Card>
      {declining && (
        <Confirm title="Decline this invite?" action="Decline invite" danger busy={decline.isPending} error={decline.error} onConfirm={() => decline.mutate()} onClose={() => setDeclining(false)}>
          This link will stop working. The organizer can send you a new one if you change your mind.
        </Confirm>
      )}
    </Shell>
  );
}
