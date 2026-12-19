import { ArrowLeft, LogOut, type LucideIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import logoMark from "../assets/sancognito-mark.png";
import strip from "../assets/strip.svg";
import { useAuth } from "../auth/AuthContext";
import { Confirm } from "./ui";

export const Logo = ({ size = "md" }: { size?: "sm" | "md" }) => (
  <Link to="/" className="group inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap font-display font-semibold text-white no-underline">
    <img
      src={logoMark}
      alt=""
      className={`${size === "sm" ? "size-8" : "size-10"} shrink-0 object-contain drop-shadow-[0_2px_8px_rgba(255,217,138,0.35)] transition-transform duration-300 group-hover:scale-105`}
    />
    <span className={size === "sm" ? "text-[1.25rem]" : "text-[1.6rem]"}>Sancognito</span>
  </Link>
);
export interface Back { to: string; label: string }
/** A clear way back on every page, for people who do not use the browser's own button. */
export const BackLink = ({ to, label, className = "" }: Back & { className?: string }) => (
  <Link to={to} className={`-ml-2 inline-flex min-h-11 items-center gap-2 rounded-full px-2 font-bold no-underline hover:underline ${className}`}><ArrowLeft className="size-5" aria-hidden />{label}</Link>
);
export interface Tab { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Every signed-in page: the moonlit header, then the page content. */
export function Shell({ title, subtitle, tabs, back, children, narrow }: {
  title: ReactNode; subtitle?: ReactNode; tabs?: Tab[]; back?: Back; children: ReactNode; narrow?: boolean;
}) {
  const { user, signOut } = useAuth();
  const { pathname } = useLocation();
  const bar = useRef<HTMLDivElement>(null);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const handleLogout = async () => {
    setLoggingOut(true);
    try { await signOut(); } finally { setLoggingOut(false); setConfirmingLogout(false); }
  };
  useEffect(() => { // on a phone, keep the current tab visible
    const tab = bar.current?.querySelector<HTMLElement>("[aria-current]");
    if (bar.current && tab) bar.current.scrollLeft = tab.offsetLeft - 80;
  }, [pathname]);
  const menu = tabs && tabs.length > 1;
  const wide = tabs ? "max-w-7xl" : "max-w-6xl"; // room for the side menu
  const page = <main className={menu ? "min-w-0 px-4 pt-7 sm:px-5 lg:p-0" : `mx-auto ${narrow ? "max-w-3xl" : wide} px-4 pt-7 sm:px-5`}>{children}</main>;
  return (
    <div className="min-h-dvh pb-16">
      <div className="on-night relative flex flex-col overflow-hidden bg-night text-white lg:min-h-64">
        <header className="relative z-10 flex w-full items-center justify-between gap-4 px-4 pt-4 sm:px-6">
          <Logo />
          {user && (
            <nav aria-label="Main" className="flex shrink-0 items-center gap-2 sm:gap-4">
              <Link to="/dashboard" className="whitespace-nowrap px-2 py-2.5 font-semibold text-white no-underline hover:underline">My exchanges</Link>
              <button type="button" onClick={() => setConfirmingLogout(true)} className="flex min-h-11 items-center gap-2 whitespace-nowrap px-2 font-semibold hover:underline" aria-label="Log out">
                <LogOut className="size-5 shrink-0" aria-hidden /><span className="hidden sm:inline">Log out</span>
              </button>
            </nav>
          )}
        </header>
        <div className={`relative z-10 mx-auto w-full ${wide} px-5 pt-2 pb-3 lg:pb-14`}>
          {back && <BackLink {...back} className="mb-1 text-lamp" />}
          <h1 className="max-w-2xl text-[clamp(2rem,3.6vw,2.8rem)] lg:max-w-[33rem] break-words">{title}</h1>
          {subtitle && <p className="mt-2 max-w-lg text-lg text-[#dde1f7] lg:max-w-[30rem]">{subtitle}</p>}
        </div>
        <img src={strip} alt="" className="h-28 w-full object-cover object-right-bottom lg:absolute lg:inset-0 lg:h-full" />
      </div>
      {menu ? (
        // A menu down the left side on a laptop; a strip you can swipe on a phone.
        <div className="mx-auto max-w-7xl lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:items-start lg:gap-8 lg:px-5 lg:pt-8">
          <nav aria-label="This exchange" className="sticky top-0 z-20 border-b border-line bg-snow/95 backdrop-blur lg:top-6 lg:rounded-3xl lg:border lg:bg-white lg:p-3">
            <div ref={bar} className="relative flex gap-1 overflow-x-auto px-3 py-2 sm:px-5 lg:flex-col lg:p-0">
              {tabs.map(({ to, label, end, icon: Icon }) => (
                <NavLink key={to} to={to} end={end} className={({ isActive }) =>
                  `flex min-h-11 items-center gap-2.5 rounded-full px-4 font-semibold whitespace-nowrap no-underline transition-colors lg:min-h-12 lg:rounded-2xl ${isActive ? "bg-berry text-white" : "text-muted hover:bg-frost hover:text-ink"}`}>
                  <Icon className="size-5 shrink-0" aria-hidden />{label}
                </NavLink>
              ))}
            </div>
          </nav>
          {page}
        </div>
      ) : page}
      {confirmingLogout && (
        <Confirm
          title="Log out?"
          action="Log out"
          danger
          busy={loggingOut}
          onConfirm={() => void handleLogout()}
          onClose={() => { if (!loggingOut) setConfirmingLogout(false); }}
        >
          <p>Are you sure you want to log out of Sancognito?</p>
        </Confirm>
      )}
    </div>
  );
}
/** Two columns on a laptop, one on a phone. */
export const Columns = ({ main, side }: { main: ReactNode; side: ReactNode }) => (
  <div className="grid items-start gap-6 xl:grid-cols-[1.55fr_1fr]">
    <div className="grid min-w-0 gap-6">{main}</div>
    <div className="grid min-w-0 gap-6">{side}</div>
  </div>
);
