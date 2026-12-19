/** The wrapped present. Add the "open" flag to lift the lid. */
export const Gift = ({ open, className = "" }: { open?: boolean; className?: string }) => (
  <svg viewBox="0 0 240 240" aria-hidden className={`overflow-visible ${open ? "gift-open" : "gift-wait"} ${className}`}>
    <g className="gift-glow">
      <circle cx="120" cy="110" r="84" fill="#FFF3D6" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <path key={a} d="M120 24 V2" stroke="#FFD98A" strokeWidth="7" strokeLinecap="round" transform={`rotate(${a} 120 110)`} />
      ))}
    </g>
    <rect x="46" y="112" width="148" height="106" rx="8" fill="#A23F57" />
    <rect x="46" y="112" width="148" height="16" fill="#84304A" />
    <rect x="107" y="112" width="26" height="106" fill="#FFD98A" />
    <g className="gift-lid">
      <rect x="34" y="82" width="172" height="34" rx="8" fill="#B94B65" />
      <rect x="107" y="82" width="26" height="34" fill="#FFD98A" />
      <path d="M120 82 C66 24 30 66 120 82 C210 66 174 24 120 82" fill="#FFD98A" />
      <circle cx="120" cy="79" r="10" fill="#F2B84B" />
    </g>
  </svg>
);
export function Confetti() {
  const colors = ["#FFD98A", "#E4576B", "#8FE0C0", "#FFFFFF", "#A9A6D8"];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {Array.from({ length: 46 }, (_, i) => (
        <span key={i} className="flake" style={{
          left: `${(i * 37) % 100}%`, width: 7 + (i % 4) * 3, height: 7 + (i % 4) * 3, background: colors[i % 5],
          animationDuration: `${3 + (i % 5) * 0.6}s`, animationDelay: `${(i % 9) * 0.17}s`, ["--drift" as string]: `${((i * 29) % 160) - 80}px`,
        }} />
      ))}
    </div>
  );
}
