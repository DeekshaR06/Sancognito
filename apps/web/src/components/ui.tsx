import { LoaderCircle, TriangleAlert, X } from "lucide-react";
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router";
import { ApiError } from "../api/client";
import type { Tone } from "../lib/format";

type Variant = "primary" | "lamp" | "soft" | "outline" | "danger" | "night";
const VARIANT: Record<Variant, string> = {
  primary: "bg-berry text-white hover:bg-berry-dark",
  lamp: "bg-lamp text-ink hover:bg-candle",
  soft: "bg-frost text-ink hover:bg-line",
  outline: "border border-muted/50 bg-white text-ink hover:bg-frost",
  danger: "border border-berry bg-white text-berry hover:bg-berry hover:text-white",
  night: "border border-[#a9a6d8] bg-night/70 text-white hover:bg-night",
};
export const buttonClass = (variant: Variant = "primary", extra = "") =>
  `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-2 text-center font-bold no-underline transition-colors disabled:opacity-55 ${VARIANT[variant]} ${extra}`;

export function Button({ variant, busy, className, children, disabled, type = "button", ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={buttonClass(variant, className)} {...rest}>
      {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
export const ButtonLink = ({ variant, className, ...rest }: LinkProps & { variant?: Variant; className?: string }) => (
  <Link className={buttonClass(variant, className)} {...rest} />
);

export const Card = ({ className = "", children }: { className?: string; children: ReactNode }) => (
  <section className={`rounded-2xl border p-5 sm:p-7 ${/\bbg-/.test(className) ? "border-transparent" : "border-line bg-white"} ${className}`}>{children}</section>
);
export const CardTitle = ({ children, hint }: { children: ReactNode; hint?: ReactNode }) => (
  <div className="mb-4">
    <h2 className="text-2xl">{children}</h2>
    {hint && <p className="mt-1 text-muted">{hint}</p>}
  </div>
);

const TONE: Record<Tone, string> = { berry: "bg-berry text-white", lamp: "bg-candle text-ink", pine: "bg-mint text-[#17503b]", frost: "bg-frost text-ink" };
export const Badge = ({ tone = "frost", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={`inline-block rounded-full px-3 py-0.5 text-[0.9375rem] font-semibold whitespace-nowrap ${TONE[tone]}`}>{children}</span>
);

const control = "w-full rounded-xl border border-muted/60 bg-snow px-4 py-2.5 text-ink placeholder:text-muted/80 aria-invalid:border-berry aria-invalid:border-2";
interface FieldProps { label: string; hint?: ReactNode; error?: string; optional?: boolean; className?: string }
function Field({ id, label, hint, error, optional, className = "", children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}{optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children}
      {error ? <p id={`${id}-note`} className="mt-1.5 font-semibold text-berry">{error}</p>
        : hint && <p id={`${id}-note`} className="mt-1.5 text-base text-muted">{hint}</p>}
    </div>
  );
}
export function Input({ label, hint, error, optional, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & FieldProps) {
  const id = useId();
  return (
    <Field {...{ id, label, hint, error, optional, className }}>
      <input id={id} className={`${control} min-h-12`} aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${id}-note` : undefined} {...rest} />
    </Field>
  );
}
export function TextArea({ label, hint, error, optional, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldProps) {
  const id = useId();
  return (
    <Field {...{ id, label, hint, error, optional, className }}>
      <textarea id={id} rows={3} className={control} aria-invalid={Boolean(error)} aria-describedby={error || hint ? `${id}-note` : undefined} {...rest} />
    </Field>
  );
}
export function Check({ label, hint, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3.5 py-1">
      <input type="checkbox" className="mt-0.5 size-6 shrink-0 accent-berry" {...rest} />
      <span><span className="font-semibold">{label}</span>{hint && <span className="block text-muted">{hint}</span>}</span>
    </label>
  );
}

export function ErrorMessage({ error, onRetry, className = "" }: { error: unknown; onRetry?: () => void; className?: string }) {
  if (!error) return null;
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div role="alert" className={`flex gap-3 rounded-xl border border-berry/40 bg-[#fdeef1] p-4 ${className}`}>
      <TriangleAlert className="mt-0.5 size-5 shrink-0 text-berry" aria-hidden />
      <div className="min-w-0">
        <p className="font-semibold">{message}</p>
        {error instanceof ApiError && (
          <details className="mt-1 text-base text-muted">
            <summary>Details for the team</summary>
            <code className="break-all">{error.endpoint} · {error.status || "no response"} · {error.code}</code>
          </details>
        )}
        {onRetry && <button type="button" onClick={onRetry} className="mt-1 min-h-11 font-bold text-berry underline">Try again</button>}
      </div>
    </div>
  );
}
export const Loading = ({ label = "Loading" }: { label?: string }) => (
  <div role="status" className="flex items-center justify-center gap-3 py-20 text-muted">
    <LoaderCircle className="size-6 animate-spin" aria-hidden /> {label}…
  </div>
);
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="rounded-2xl border border-dashed border-muted/40 px-6 py-12 text-center">
    <h2 className="text-2xl">{title}</h2>
    <div className="mx-auto mt-2 max-w-md text-muted">{children}</div>
  </div>
);

/** A real <dialog>, so Escape, focus and screen readers work. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl bg-white p-6 text-ink sm:p-7">
      <div className="mb-3 flex items-start justify-between gap-4">
        <h2 id={id} className="text-2xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-frost"><X aria-hidden /></button>
      </div>
      {children}
    </dialog>
  );
}
export function Confirm({ title, children, action, danger, busy, error, onConfirm, onClose }: {
  title: string; children: ReactNode; action: string; danger?: boolean; busy?: boolean; error?: unknown; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="text-muted">{children}</div>
      <ErrorMessage error={error} className="mt-4" />
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant={danger ? "danger" : "primary"} busy={busy} onClick={onConfirm}>{action}</Button>
        <Button variant="soft" onClick={onClose}>Not now</Button>
      </div>
    </Modal>
  );
}
