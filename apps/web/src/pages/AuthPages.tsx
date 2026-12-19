import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import tall from "../assets/village-phone.svg";
import village from "../assets/village.svg";
import { forgetNext, peekNext, useAuth } from "../auth/AuthContext";
import * as auth from "../auth/cognito";
import { BackLink, Logo, type Back } from "../components/Shell";
import { Button, ErrorMessage, Input } from "../components/ui";

function AuthPage({ title, intro, children, footer, back = { to: "/", label: "Front page" } }: { title: string; intro?: ReactNode; children: ReactNode; footer?: ReactNode; back?: Back }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <div className="on-night relative isolate min-h-44 overflow-hidden bg-night p-5 text-white lg:p-9">
        <picture>
          <source media="(min-width: 1024px)" srcSet={tall} />
          <img src={village} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover object-bottom" />
        </picture>
        <Logo />
      </div>
      <main className="mx-auto w-full max-w-md px-5 py-9 lg:self-center">
        <BackLink {...back} className="mb-3 text-berry" />
        <h1 className="text-4xl">{title}</h1>
        {intro && <p className="mt-2 text-muted">{intro}</p>}
        {peekNext()?.startsWith("/join/") && <p className="mt-4 rounded-xl bg-candle px-4 py-3 font-semibold">Your invite is saved. You will go back to it as soon as you are logged in.</p>}
        <div className="mt-6">{children}</div>
        {footer && <div className="mt-6 text-muted [&_a]:inline-block [&_a]:py-2 [&_a]:font-bold [&_a]:text-berry">{footer}</div>}
      </main>
    </div>
  );
}

function PasswordInput({ label = "Password", value, onChange, isNew }: { label?: string; value: string; onChange: (v: string) => void; isNew?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input label={label} type={show ? "text" : "password"} required value={value} onChange={(e) => onChange(e.target.value)}
        autoComplete={isNew ? "new-password" : "current-password"} minLength={isNew ? 8 : undefined}
        hint={isNew ? "At least 8 characters, with a lowercase letter and a number." : undefined} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}
        className="absolute top-8 right-1 grid size-11 place-items-center rounded-lg bg-snow text-muted">{show ? <EyeOff aria-hidden /> : <Eye aria-hidden />}</button>
    </div>
  );
}

function useSubmit(action: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true); setError("");
    try { await action(); } catch (err) { setError(auth.authMessage(err)); } finally { setBusy(false); }
  };
  return { busy, error, submit };
}
const useEmailState = () => {
  const given = (useLocation().state as { email?: string } | null)?.email ?? "";
  return useState(given);
};
const clean = (email: string) => email.trim().toLowerCase();

/** Back to the invite or page they wanted before logging in, or to their exchanges. */
function GoOn() {
  const [to] = useState(() => peekNext() ?? "/dashboard");
  useEffect(forgetNext, []);
  return <Navigate to={to} replace />;
}

export function Login() {
  const { user, refresh } = useAuth();
  const [email, setEmail] = useEmailState();
  const [password, setPassword] = useState("");
  const navigate = useNavigate();
  const notice = (useLocation().state as { notice?: string } | null)?.notice;
  const { busy, error, submit } = useSubmit(async () => {
    if ((await auth.login(clean(email), password)) === "confirm") { navigate("/confirm", { state: { email: clean(email) } }); return; }
    await refresh(); // signed in now, so the line below sends them on
  });
  if (user) return <GoOn />;
  return (
    <AuthPage title="Welcome back" footer={<><Link to="/forgot-password" state={{ email }}>Forgot your password?</Link><br />New here? <Link to="/register">Create an account</Link></>}>
      <form onSubmit={submit} className="grid gap-5">
        {notice && <p role="status" className="rounded-xl bg-mint px-4 py-3 font-semibold">{notice}</p>}
        <Input label="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordInput value={password} onChange={setPassword} />
        <ErrorMessage error={error} />
        <Button type="submit" busy={busy}>Log in</Button>
      </form>
    </AuthPage>
  );
}

export function Register() {
  const { user } = useAuth();
  const [email, setEmail] = useEmailState();
  const [password, setPassword] = useState("");
  const navigate = useNavigate();
  const { busy, error, submit } = useSubmit(async () => {
    await auth.register(clean(email), password);
    navigate("/confirm", { state: { email: clean(email) } });
  });
  if (user) return <GoOn />;
  return (
    <AuthPage title="Create your account" intro="We use your email only for logging in. Your Secret Santa never sees it." footer={<>Already have an account? <Link to="/login">Log in</Link></>}>
      <form onSubmit={submit} className="grid gap-5">
        <Input label="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordInput isNew value={password} onChange={setPassword} />
        <ErrorMessage error={error} />
        <Button type="submit" busy={busy}>Create account</Button>
      </form>
    </AuthPage>
  );
}

const CodeInput = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <Input label="6-digit code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={value}
    onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} hint="Not there? Look in your spam folder." />
);

export function Confirm() {
  const [email, setEmail] = useEmailState();
  const [known] = useState(Boolean(email));
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const navigate = useNavigate();
  const main = useSubmit(async () => {
    await auth.confirm(clean(email), code);
    navigate("/login", { state: { email: clean(email), notice: "Your email is confirmed. Log in to continue." }, replace: true });
  });
  const again = useSubmit(async () => { await auth.resendCode(clean(email)); setSent(true); });
  return (
    <AuthPage back={{ to: "/register", label: "Use a different email" }} title="Check your email" intro={known ? <>We sent a code to <strong className="break-all text-ink">{email}</strong>.</> : "Enter your email and the code we sent you."}>
      <form onSubmit={main.submit} className="grid gap-5">
        {!known && <Input label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />}
        <CodeInput value={code} onChange={setCode} />
        <ErrorMessage error={main.error || again.error} />
        {sent && !again.error && <p role="status" className="rounded-xl bg-mint px-4 py-3 font-semibold">We sent a new code. Only the newest one works.</p>}
        <Button type="submit" busy={main.busy}>Confirm email</Button>
        <Button variant="soft" busy={again.busy} disabled={!email} onClick={() => void again.submit()}>Send a new code</Button>
      </form>
    </AuthPage>
  );
}

export function Forgot() {
  const [email, setEmail] = useEmailState();
  const [step, setStep] = useState<"email" | "code">("email");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();
  const { busy, error, submit } = useSubmit(async () => {
    if (step === "email") { await auth.forgotPassword(clean(email)); setStep("code"); return; }
    await auth.setNewPassword(clean(email), code, password);
    navigate("/login", { state: { email: clean(email), notice: "Your new password is saved. Log in with it now." }, replace: true });
  });
  return (
    <AuthPage back={{ to: "/login", label: "Back to log in" }} title="Reset your password" intro={step === "email" ? "We will email you a code." : "If this email has an account, a code is on its way."}>
      <form onSubmit={submit} className="grid gap-5">
        {step === "email"
          ? <Input label="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          : <><CodeInput value={code} onChange={setCode} /><PasswordInput label="New password" isNew value={password} onChange={setPassword} /></>}
        <ErrorMessage error={error} />
        <Button type="submit" busy={busy}>{step === "email" ? "Email me a code" : "Save new password"}</Button>
      </form>
    </AuthPage>
  );
}
