const COLORS = ["#A23F57", "#23694F", "#34367A", "#8A4B12", "#2F6B7A", "#6B3A85", "#B5452F"];
/** A Christmas ornament with someone's initial. The same name always gets the same colour. */
export function Avatar({ name, className = "size-12" }: { name: string; className?: string }) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <svg viewBox="0 0 48 54" aria-hidden className={`shrink-0 ${className}`}>
      <path d="M24 6 V2" stroke="#B98A35" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="18" y="4" width="12" height="7" rx="2" fill="#E9BE72" />
      <circle cx="24" cy="31" r="21" fill={COLORS[h % COLORS.length]} />
      <ellipse cx="16" cy="21" rx="5" ry="2.6" transform="rotate(-40 16 21)" fill="#fff" opacity=".5" />
      <text x="24" y="38" textAnchor="middle" fontSize="20" fontWeight="700" fill="#fff" fontFamily="Figtree, sans-serif">{(name.trim()[0] ?? "?").toUpperCase()}</text>
    </svg>
  );
}
