// One bulb per person. It lights up when their wishlist is ready, so a group can see how close the draw is.
const COLORS = ["#E4576B", "#F2B84B", "#3FA58E", "#7C6BD0"];
export interface Bulb { id: string; name: string; on: boolean; note: string }

export function LightString({ bulbs }: { bulbs: Bulb[] }) {
  return (
    <ul className="flex flex-wrap gap-y-4">
      {bulbs.map((b, i) => (
        <li key={b.id} className="relative w-20 grow pt-1 text-center sm:max-w-28">
          <svg viewBox="0 0 80 64" aria-hidden className="block h-16 w-full" preserveAspectRatio="none">
            <path d="M0 4 Q40 22 80 4" fill="none" stroke="#2A2145" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
          </svg>
          <svg viewBox="0 0 30 48" aria-hidden className={`absolute top-[13px] left-1/2 h-12 -translate-x-1/2 ${b.on ? "bulb-on" : ""}`} style={{ animationDelay: `${-(i % 5) * 0.6}s` }}>
            <rect x="10" y="0" width="10" height="11" rx="2" fill="#2A2145" />
            <path d="M15 46 C4 37 3 27 5 19 Q8 10 15 10 Q22 10 25 19 C27 27 26 37 15 46Z" fill={b.on ? COLORS[i % 4] : "#C3CAE6"} />
            {b.on && <path d="M10 18 Q8 24 10 31" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity=".8" />}
          </svg>
          <p className="truncate px-1 font-semibold" title={b.name}>{b.name}</p>
          <p className="px-1 text-[0.9375rem] leading-tight text-muted">{b.note}</p>
        </li>
      ))}
    </ul>
  );
}
