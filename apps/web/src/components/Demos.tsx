import { LockKeyhole, Pause, Play, RotateCcw, Snowflake } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import sleigh from "../assets/sleigh.svg";
import { Avatar } from "./Avatar";
import { Badge } from "./ui";

// Two small things to play with on the front page. The friends are made up.
const FRIENDS = [["Asha", "Mysuru"], ["Meera", "Kochi"], ["Dev", "Delhi"], ["Sana", "Jaipur"], ["Kabir", "Pune"], ["Rohan", "Shillong"]] as const;
const START: Record<string, string> = { Asha: "Meera", Meera: "Dev", Dev: "Sana", Sana: "Kabir", Kabir: "Rohan", Rohan: "Asha" };
const spot = (i: number) => { const a = (i / FRIENDS.length) * 2 * Math.PI - Math.PI / 2; return [200 + 148 * Math.cos(a), 200 + 148 * Math.sin(a)] as const; };

/** A gentle curve between two friends, stopping short of both ornaments. */
function route(from: string, to: string) {
  const [x1, y1] = spot(FRIENDS.findIndex(([n]) => n === from)), [x2, y2] = spot(FRIENDS.findIndex(([n]) => n === to));
  const d = Math.hypot(x2 - x1, y2 - y1), cx = (x1 + x2) / 2 + (y2 - y1) * 0.1, cy = (y1 + y2) / 2 - (x2 - x1) * 0.1;
  const trim = (x: number, y: number, by: number) => { const l = Math.hypot(cx - x, cy - y); return `${(x + ((cx - x) / l) * by).toFixed(1)} ${(y + ((cy - y) / l) * by).toFixed(1)}`; };
  return { path: `M${trim(x1, y1, 42)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${trim(x2, y2, 46)}`, left: x2 < x1, d };
}
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function RescueDemo() {
  const [draw, setDraw] = useState(START);
  const [leaving, setLeaving] = useState<string | null>(null); // their ornament is falling
  const [fresh, setFresh] = useState<string | null>(null); // who just got someone new
  const [last, setLast] = useState<string | null>(null);
  const [playing, setPlaying] = useState(() => !calm());
  const [seen, setSeen] = useState(false);
  const [touched, setTouched] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const turn = useRef(0);
  const here = Object.keys(draw);
  const full = here.length === 3;

  const reset = () => { setDraw(START); setFresh(null); setLast(null); setLeaving(null); };
  const leave = (who: string) => { if (!leaving && here.includes(who) && !full) { setFresh(null); setLeaving(who); } };

  // First the ornament falls, then Santa joins up the two friends on either side.
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => {
      const giver = Object.keys(draw).find((g) => draw[g] === leaving)!;
      const { [leaving]: to, ...rest } = draw;
      setDraw({ ...rest, [giver]: to! });
      setFresh(giver); setLast(leaving); setLeaving(null);
    }, calm() ? 0 : 1900);
    return () => clearTimeout(t);
  }, [leaving, draw]);

  // Plays by itself while it is on screen, until someone taps or pauses it.
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => setSeen(e!.isIntersecting), { threshold: 0.45 });
    if (box.current) o.observe(box.current);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!playing || !seen || leaving) return;
    // One story at a time: someone leaves, Santa helps, then everyone is back for the next one.
    const t = setTimeout(() => {
      if (last) { reset(); turn.current++; }
      else { setFresh(null); setLeaving(["Rohan", "Dev", "Kabir", "Meera"][turn.current % 4]!); }
    }, last ? 6500 : 3200);
    return () => clearTimeout(t);
  }, [playing, seen, leaving, draw, last]);

  const tap = (act: () => void) => { setPlaying(false); setTouched(true); act(); };
  const flight = fresh ? route(fresh, draw[fresh]!) : null;
  return (
    <div ref={box} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
      <div>
        <h2 className="text-[clamp(2rem,3.6vw,2.9rem)]">What if someone drops out?</h2>
        <p className="mt-3 max-w-lg text-lg text-[#dde1f7]">Tap any friend to make them leave.</p>
        <ol aria-live={touched ? "polite" : "off"} className="mt-6 grid max-w-lg gap-2">
          {([
            ["Everyone has a match", "Each friend sends a gift to the next one."],
            [leaving || last ? `${leaving ?? last} leaves` : "Someone leaves", "Now there is a gap in the circle."],
            ["Santa Rescue closes the gap", fresh ? `Only ${fresh} gets someone new. Everyone else keeps their match.` : "Only one person gets someone new."],
          ] as const).map(([title, text], i) => {
            const on = i === (leaving ? 1 : last ? 2 : 0);
            return (
              <li key={i} aria-current={on ? "step" : undefined} className={`flex gap-4 rounded-2xl p-4 transition-all duration-500 ${on ? "bg-white/14" : "opacity-65"}`}>
                <span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-full font-bold transition-colors duration-500 ${on ? "bg-lamp text-ink" : "bg-white/15"}`}>{i + 1}</span>
                <span><span className="block text-lg leading-snug font-bold">{title}</span><span className="text-[#dde1f7]">{text}</span></span>
              </li>
            );
          })}
        </ol>
        <p className="mt-4 text-[#dde1f7]">{full ? "Three is the smallest group, so nobody else can leave." : "In the real app nobody sees this circle, not even the organizer."}</p>
        {touched && last && <button type="button" onClick={() => tap(reset)} className="pop-in mt-2 inline-flex min-h-11 items-center gap-2 font-bold text-lamp hover:underline"><RotateCcw className="size-5" aria-hidden />Bring everyone back</button>}
      </div>
      <div className="relative mx-auto aspect-square w-full max-w-[32rem]">
        <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause the animation" : "Play the animation"} className="absolute right-0 bottom-0 z-10 grid size-11 place-items-center rounded-full text-[#a9a6d8] transition-colors hover:bg-white/10 hover:text-white">{playing ? <Pause className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}</button>
        <svg viewBox="0 0 400 400" aria-hidden className="absolute inset-0 h-full w-full overflow-visible">
          <defs>{["#A9A6D8", "#FFD98A"].map((c, i) => <marker key={c} id={`tip${i}`} viewBox="0 0 10 10" refX="7" refY="5" markerUnits="userSpaceOnUse" markerWidth="15" markerHeight="15" orient="auto"><path d="M0 0 L10 5 L0 10Z" fill={c} /></marker>)}</defs>
          {here.map((g) => {
            const { path, d } = route(g, draw[g]!), on = g === fresh, broken = leaving !== null && (g === leaving || draw[g] === leaving);
            return (
              <g key={`${g}-${draw[g]}`} className={`transition-opacity duration-700 ${broken ? "opacity-0" : fresh && !on ? "opacity-40" : ""}`}>
                {on && <path d={path} stroke="#FFD98A" strokeWidth="12" opacity=".16" fill="none" strokeLinecap="round" className="draw-in" pathLength={1} />}
                <path d={path} pathLength={1} className={on ? "draw-in" : ""} stroke={on ? "#FFD98A" : "#A9A6D8"} strokeWidth={on ? 4 : 2.5} fill="none" markerEnd={on ? undefined : "url(#tip0)"} />
                {on && <path d={path} stroke="none" fill="none" markerEnd="url(#tip1)" className="tip-in" />}
                <g className="courier" style={{ offsetPath: `path("${path}")`, animationDuration: `${(2.2 + d / 130).toFixed(2)}s`, animationDelay: on ? "2.6s" : "0s" }}>
                  <rect x="-9" y="-5" width="18" height="14" rx="2" fill={on ? "#E4576B" : "#3FA58E"} /><rect x="-11" y="-10" width="22" height="6" rx="1.5" fill="#FFF3D6" /><rect x="-2" y="-10" width="4" height="19" fill="#FFF3D6" /><path d="M0 -10 C-9 -20 -13 -10 0 -10 C13 -10 9 -20 0 -10" fill="#FFF3D6" />
                </g>
              </g>
            );
          })}
          {flight && (
            <g key={`${fresh}-${last}`} className="rescuer" style={{ offsetPath: `path("${flight.path}")` }}>
              <image href={sleigh} x="-62" y="-30" width="124" height="38" transform={flight.left ? "scale(-1 1)" : undefined} />
            </g>
          )}
        </svg>
        {FRIENDS.map(([name, city], i) => {
          const [x, y] = spot(i), gone = !here.includes(name), off = leaving === name, happy = fresh !== null && (name === fresh || name === draw[fresh]);
          return (
            <button key={name} type="button" disabled={gone || full || leaving !== null} onClick={() => tap(() => leave(name))} aria-label={gone ? `${name} has left` : `Make ${name} leave`}
              style={{ left: `${x / 4}%`, top: `${y / 4}%` }}
              className="group absolute flex w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-2xl p-1 text-white">
              <span className={`origin-top ${off ? "falls" : "swings"}`} style={off ? undefined : { animationDelay: `${-i * 0.55}s` }}>
                <Avatar name={name} className={`h-15 w-14 transition-all duration-500 group-enabled:group-hover:scale-115 ${gone ? "opacity-20 grayscale" : happy ? "shines" : ""}`} />
              </span>
              <span className={`rounded-full bg-night px-2 leading-tight font-bold transition-opacity duration-500 ${gone || off ? "opacity-40" : ""}`}>{name}</span>
              <span className={`rounded-full bg-night px-2 text-[0.9rem] leading-tight text-[#dde1f7] transition-opacity duration-500 ${gone || off ? "opacity-60" : ""}`}>{gone ? "left" : city}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Only the choices that really hide something from a Santa. City is not here: everyone in an exchange can see it.
const SHARE = [["answers", "My answers", "What makes me happy, and what to avoid"], ["dream", "My dream gift", "Just for inspiration"]] as const;
type Shared = Record<(typeof SHARE)[number][0], boolean>;
const ALL: Shared = { answers: true, dream: true }, NONE: Shared = { answers: false, dream: false };
function thought(o: Shared) {
  if (o.answers && o.dream) return "Now I know the perfect gift!";
  if (o.dream) return "Coorg! Maybe a travel book?";
  if (o.answers) return "Coffee yes, perfume no. Got it!";
  return "Hmm, tell me a little more?";
}

const SantaFace = ({ glad }: { glad: boolean }) => (
  <svg viewBox="0 0 200 170" aria-hidden className="santa-peek absolute -top-28 left-[16%] w-40 sm:-top-34 sm:w-48">
    <path d="M42 84 Q44 22 104 18 Q150 16 172 58 Q150 48 148 66 L156 84 Z" fill="#C93A4E" />
    <circle cx="174" cy="64" r="13" fill="#fff" className="step-beat" />
    <circle cx="100" cy="112" r="52" fill="#F3C6A5" />
    <path d="M44 112 Q38 190 100 190 Q162 190 156 112 Q146 132 122 128 Q100 122 78 128 Q54 132 44 112Z" fill="#fff" />
    <rect x="36" y="72" width="128" height="24" rx="12" fill="#fff" />
    <g className="santa-blink" fill="#1B2250"><circle cx="80" cy="108" r="5.5" /><circle cx="120" cy="108" r="5.5" /></g>
    <path d={glad ? "M70 97 Q80 89 90 97 M110 97 Q120 89 130 97" : "M71 98 H89 M111 98 H129"} stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" />
    <circle cx="64" cy="120" r="8" fill="#E98B7E" opacity=".7" /><circle cx="136" cy="120" r="8" fill="#E98B7E" opacity=".7" />
    <circle cx="100" cy="120" r="8.5" fill="#E98B7E" />
    <path d="M100 130 Q84 124 72 137 Q88 145 100 135 Q112 145 128 137 Q116 124 100 130Z" fill="#E9ECF8" />
  </svg>
);
const Mitten = ({ className }: { className: string }) => (
  <svg viewBox="0 0 50 40" aria-hidden className={`absolute z-10 w-11 ${className}`}><rect x="5" y="0" width="40" height="12" rx="6" fill="#fff" /><path d="M9 9 H41 V24 Q41 38 25 38 Q9 38 9 24 Z" fill="#23694F" /><path d="M20 22 V35 M30 22 V35" stroke="#174836" strokeWidth="2" strokeLinecap="round" /></svg>
);
const WANTS = [
  ["Mystery novel", "#E3E8FB", <g key="b"><rect x="17" y="14" width="30" height="38" rx="3" fill="#34367A" /><rect x="17" y="14" width="7" height="38" rx="2" fill="#1B2250" /><circle cx="36" cy="28" r="6" fill="none" stroke="#FFD98A" strokeWidth="3" /><path d="M40 33 L44 38" stroke="#FFD98A" strokeWidth="3" strokeLinecap="round" /></g>],
  ["Ceramic mug", "#F9DCE1", <g key="m"><path d="M45 30 h4 a7 7 0 0 1 0 14 h-5" fill="none" stroke="#A23F57" strokeWidth="4" /><path d="M16 25 H46 V43 Q46 52 37 52 H25 Q16 52 16 43 Z" fill="#C4566A" /><path className="steam" d="M25 19 q-4 -5 0 -9 M36 19 q-4 -5 0 -9" fill="none" stroke="#A23F57" strokeWidth="2.6" strokeLinecap="round" /></g>],
  ["Desk plant", "#DCF1E7", <g key="p"><path d="M32 36 Q12 32 16 14 Q32 16 32 36 Q32 12 50 12 Q52 32 32 36Z" fill="#3FA58E" /><path d="M32 40 V24" stroke="#23694F" strokeWidth="3" /><path d="M19 37 H45 L41 53 H23 Z" fill="#E08A4F" /></g>],
] as const;

/** A fact on the card. Hidden facts lie under snow, which melts when they are switched on. */
function Fact({ on, label, children }: { on: boolean; label: string; children: string }) {
  return (
    <div className="relative min-h-19 overflow-hidden rounded-2xl bg-candle">
      {on && <div className="melt-in px-5 py-3"><p className="font-semibold">{label}</p><p>{children}</p></div>}
      <div aria-hidden={on} className={`absolute inset-0 flex items-center gap-3 bg-[#e6ecfb] px-5 font-semibold text-muted transition-all duration-700 ${on ? "translate-y-[105%] opacity-0" : ""}`}>
        <svg viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden className="absolute inset-x-0 top-0 h-5 w-full"><path d="M0 0 H400 V9 Q380 20 355 10 Q330 22 300 11 Q270 24 240 10 Q210 20 180 10 Q150 24 120 11 Q90 21 60 10 Q30 22 0 9Z" fill="#fff" /></svg>
        <Snowflake aria-hidden className="mt-2 size-5 shrink-0" /><span className="mt-2">{label}: hidden</span>
      </div>
    </div>
  );
}

/** The same choices people get in their own wishlist. */
export function ShareDemo() {
  const [on, setOn] = useState<Shared>(() => (calm() ? ALL : NONE));
  const [touched, setTouched] = useState(false);
  const [seen, setSeen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const all = on.answers && on.dream;

  // Plays once when it comes into view: one switch after the other, then it waits for a tap.
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e!.isIntersecting) setSeen(true); }, { threshold: 0.4 });
    if (box.current) o.observe(box.current);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!seen || touched || all) return;
    const next = SHARE.find(([k]) => !on[k])![0];
    const t = setTimeout(() => setOn((o) => ({ ...o, [next]: true })), 2300);
    return () => clearTimeout(t);
  }, [seen, touched, all, on]);

  return (
    <div ref={box} className="grid items-center gap-12 lg:grid-cols-2 lg:gap-14">
      <div className="lg:order-2">
        <h2 className="text-[clamp(2rem,3.6vw,2.9rem)]">You decide what your Santa sees</h2>
        <p className="mt-3 max-w-lg text-lg text-muted">Share enough for a gift you will love, and keep the rest under the snow. Tap to try it:</p>
        <fieldset className="mt-6 grid max-w-md gap-3">
          <legend className="sr-only">Show my Santa</legend>
          {SHARE.map(([key, label, hint]) => (
            <label key={key} className={`flex min-h-16 cursor-pointer items-center justify-between gap-4 rounded-2xl bg-white px-5 py-2.5 transition-shadow duration-500 ${on[key] ? "shadow-lg shadow-ink/10" : ""}`}>
              <span><span className="block font-semibold">{label}</span><span className="block text-base text-muted">{hint}</span></span>
              <input type="checkbox" role="switch" aria-label={label} checked={on[key]} onChange={(e) => { const v = e.target.checked; setTouched(true); setOn((o) => ({ ...o, [key]: v })); }} className="peer sr-only" />
              <span aria-hidden className="relative h-8 w-14 shrink-0 rounded-full bg-[#a9b2d6] transition-colors peer-checked:bg-pine peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-berry after:absolute after:top-1 after:left-1 after:size-6 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-6" />
            </label>
          ))}
        </fieldset>
        <p className="mt-5 flex max-w-md gap-3 text-muted"><LockKeyhole aria-hidden className="mt-0.5 size-5 shrink-0 text-berry" />What you spend and anyone you want to avoid are never shown to anyone in the app.</p>
      </div>
      <div className="relative mx-auto mt-28 w-full max-w-md sm:mt-34">
        <SantaFace glad={all} />
        <p key={thought(on)} className="pop-in absolute -top-25 right-0 z-20 w-[44%] rounded-2xl rounded-bl-sm bg-night px-4 py-3 text-base leading-snug font-bold text-white sm:-top-28 sm:text-[1.0625rem]" aria-live={touched ? "polite" : "off"}>{thought(on)}</p>
        {all && [0, 1, 2, 3].map((i) => <svg key={i} viewBox="0 0 24 24" aria-hidden className="heart-up absolute -top-10 z-20 w-6" style={{ left: `${14 + i * 12}%`, animationDelay: `${i * 0.25}s` }}><path d="M12 21 C-6 9 5 -3 12 6 C19 -3 30 9 12 21Z" fill={i % 2 ? "#E4576B" : "#A23F57"} /></svg>)}
        <Mitten className="-top-4 left-[14%]" /><Mitten className="-top-4 left-[48%]" />
        <div className="relative overflow-hidden rounded-3xl bg-white p-5 pt-8 shadow-2xl shadow-ink/20 sm:p-7 sm:pt-9">
          <div className="flex items-center gap-4"><Avatar name="Meera" className="h-15 w-14" /><div className="grow"><p className="text-muted">A letter from</p><p className="font-display text-4xl leading-none font-semibold">Meera</p></div><Badge>Kochi</Badge></div>
          <ul className="my-5 grid grid-cols-3 gap-3">
            {WANTS.map(([name, bg, art], i) => (
              <li key={name} className="rounded-2xl px-1 pt-2 pb-3 text-center text-base leading-tight font-semibold" style={{ background: bg }}>
                <svg viewBox="0 0 64 60" aria-hidden className="floats mx-auto w-18" style={{ animationDelay: `${-i * 0.9}s` }}>{art}</svg>{name}
              </li>
            ))}
          </ul>
          <div className="grid gap-3">
            <Fact on={on.answers} label="Happy with">Filter coffee, old songs and rain</Fact>
            <Fact on={on.answers} label="Please avoid">Perfume</Fact>
            <Fact on={on.dream} label="Dreams of">A weekend in Coorg</Fact>
          </div>
        </div>
      </div>
    </div>
  );
}
