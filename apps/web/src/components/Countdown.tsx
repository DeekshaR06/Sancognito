import { useEffect, useState } from "react";

/** Counts down to the start of a day in India. Shows nothing once that moment has passed. */
export function Countdown({ to, onNight, className = "" }: { to: string; onNight?: boolean; className?: string }) {
  const end = Date.parse(`${to}T00:00:00+05:30`);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.floor((end - now) / 1000);
  if (s <= 0) return null;
  const parts = [[Math.floor(s / 86400), "days"], [Math.floor(s / 3600) % 24, "hours"], [Math.floor(s / 60) % 60, "minutes"], [s % 60, "seconds"]] as const;
  return (
    <div role="timer" aria-label={`${parts[0][0]} days and ${parts[1][0]} hours left`} className={`grid max-w-sm grid-cols-4 gap-2 sm:gap-3 ${className}`}>
      {parts.map(([n, label]) => (
        <div key={label} aria-hidden className={`rounded-xl px-1 py-2.5 text-center ${onNight ? "bg-white/10" : "bg-white"}`}>
          <span className={`block font-display text-3xl leading-none font-semibold tabular-nums sm:text-4xl ${onNight ? "text-lamp" : "text-berry"}`}>{String(n).padStart(2, "0")}</span>
          <span className="mt-1.5 block text-[0.875rem] leading-none">{label}</span>
        </div>
      ))}
    </div>
  );
}
