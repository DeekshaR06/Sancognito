import { HeartHandshake, Lightbulb, PartyPopper, ShieldOff } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import ground from "../assets/hero-ground.svg";
import sky from "../assets/hero-sky.svg";
import strip from "../assets/strip.svg";
import snow from "../assets/hero-snow.svg";
import phone from "../assets/village-phone.svg";
import { useAuth } from "../auth/AuthContext";
import { RescueDemo, ShareDemo } from "../components/Demos";
import { Logo } from "../components/Shell";
import { Button, ButtonLink, Input, Modal } from "../components/ui";

const STEPS = [
  ["Invite your group", "Set the dates and a spending range, then send each friend their own link."],
  ["Share your wishes", "Tell your Santa what you love, what you need and what to avoid."],
  ["Meet your match", "Open your present to see who you are gifting. Only you can see it."],
] as const;
const FEATURES = [
  [HeartHandshake, "Reconnect quietly", "Tell us who you would love to get closer to. It only counts when they choose you too, and nobody else finds out."],
  [ShieldOff, "Avoid without drama", "Skip a pairing in private. You never give a reason, and it works in both directions."],
  [Lightbulb, "See when everyone is ready", "Each friend is a bulb on your string of lights. It glows when their wishlist is finished."],
  [PartyPopper, "A proper reveal", "Open a present to meet your match, and another one at the end to find out who your Santa was."],
] as const;

/**
 * Laptop: the moon and Santa hang from the top and the village stands on the bottom, so nothing is cut off
 * on a wide or short screen. Phone: one tall picture made for that shape.
 */
function NightScene() {
  return (
    <div role="img" aria-label="Santa flies past the moon above two snowy cabins joined by a string of lights" className="absolute inset-0 -z-10">
      <img src={phone} alt="" className="h-full w-full object-cover object-bottom md:hidden" />
      <div className="absolute inset-0 hidden bg-[linear-gradient(#141a44,#34367a_45%,#8c6aa3_66%,#f5ae97_80%)] md:block">
        <img src={sky} alt="" className="absolute top-0 left-0 w-full" />
        <img src={ground} alt="" className="absolute bottom-0 left-0 w-full" />
        <img src={snow} alt="" className="absolute inset-0 h-full w-full object-cover" />
      </div>
    </div>
  );
}

/** A small moving picture for each step: an invite, a wishlist, a present. */
const StepPicture = ({ n }: { n: number }) => (
  <svg viewBox="0 0 320 180" aria-hidden className={`block w-full ${["bg-dusk", "bg-candle", "bg-[#f6d5dc]"][n]}`}>
    {n === 0 && <>
      <path d="M56 116 Q160 40 264 116" fill="none" stroke="#FFD98A" strokeWidth="2.5" strokeDasharray="3 9" strokeLinecap="round" />
      {[[56, "#C4566A"], [264, "#3FA58E"]].map(([x, c]) => <g key={x} transform={`translate(${x} 118)`}><circle cy="0" r="17" fill="#F3C6A5" /><path d="M-28 50 Q-28 18 0 18 Q28 18 28 50 Z" fill={c as string} /><path d="M-18 -4 Q-14 -24 2 -21 Q19 -19 18 -3 Q6 -13 -18 -4 Z" fill="#3C2148" /></g>)}
      <g className="step-letter"><rect x="125" y="54" width="70" height="48" rx="6" fill="#fff" /><path d="M127 58 L160 84 L193 58" fill="none" stroke="#A23F57" strokeWidth="4" strokeLinejoin="round" /><circle cx="160" cy="84" r="8" fill="#A23F57" /></g>
    </>}
    {n === 1 && <>
      <rect x="104" y="20" width="112" height="146" rx="9" fill="#fff" /><rect x="136" y="11" width="48" height="18" rx="6" fill="#A23F57" />
      {["#E4576B", "#3FA58E", "#F2B84B"].map((c, i) => <g key={c} transform={`translate(122 ${54 + i * 34})`}><circle cx="9" cy="9" r="11" fill={c} /><path d="M4 9 L8 13 L15 5" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="step-tick" style={{ animationDelay: `${i * 0.5}s` }} /><rect x="30" y="1" width={[50, 40, 54][i]} height="6" rx="3" fill="#1B2250" /><rect x="30" y="12" width={[34, 48, 30][i]} height="5" rx="2.5" fill="#C3CAE6" /></g>)}
      <path d="M62 84 c-14 -20 -32 -3 0 20 c32 -23 14 -40 0 -20" fill="#E4576B" className="step-beat" /><path d="M260 120 c-10 -14 -23 -2 0 14 c23 -16 10 -28 0 -14" fill="#A23F57" className="step-beat" style={{ animationDelay: "-0.6s" }} />
    </>}
    {n === 2 && <>
      <circle cx="160" cy="94" r="62" fill="#FFF3D6" />
      <rect x="112" y="92" width="96" height="66" rx="5" fill="#A23F57" /><rect x="151" y="92" width="18" height="66" fill="#FFD98A" />
      <g className="step-lid"><rect x="104" y="74" width="112" height="22" rx="5" fill="#B94B65" /><rect x="151" y="74" width="18" height="22" fill="#FFD98A" /><path d="M160 74 C124 36 102 64 160 74 C218 64 196 36 160 74" fill="#FFD98A" /></g>
      {[[70, 60, "#3FA58E"], [252, 54, "#7C6BD0"], [52, 118, "#F2B84B"], [270, 112, "#3FA58E"], [90, 26, "#E4576B"], [232, 22, "#F2B84B"]].map(([x, y, c], i) => <circle key={i} cx={x} cy={y} r={5 + (i % 3)} fill={c as string} className="step-beat" style={{ animationDelay: `${-i * 0.3}s` }} />)}
    </>}
  </svg>
);

export default function Landing() {
  const { user } = useAuth();
  const [joining, setJoining] = useState(false);
  return (
    <div className="bg-snow">
      <div className="on-night relative isolate flex min-h-[860px] flex-col overflow-hidden bg-night text-white md:min-h-[max(720px,min(100dvh,62.5vw))]">
        <NightScene />
        <header className="relative z-10 flex w-full items-center justify-between gap-4 px-4 py-4 sm:px-6 sm:py-5">
          <Logo />
          <ButtonLink to={user ? "/dashboard" : "/login"} variant="night" className="shrink-0 whitespace-nowrap px-5">{user ? "My exchanges" : "Log in"}</ButtonLink>
        </header>
        <section className="mx-auto flex w-full max-w-3xl flex-col items-center gap-5 px-5 pt-6 text-center md:pt-8">
          <h1 className="text-[clamp(2.6rem,5.8vw,4.6rem)] leading-[1.04] tracking-tight">One Christmas, <br />many cities</h1>
          <p className="max-w-md text-lg text-balance md:text-xl">A Secret Santa for friends who live far apart, with gifts they will truly love.</p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <ButtonLink to={user ? "/events/new" : "/register"} variant="lamp">Create an exchange</ButtonLink>
            <Button variant="night" onClick={() => setJoining(true)}>I have an invite</Button>
          </div>
        </section>
      </div>

      <section className="relative mx-auto -mt-px max-w-6xl px-5 pt-12 pb-20">
        <h2 className="text-center text-[clamp(2rem,3.6vw,2.9rem)]">Three steps to a happy Christmas</h2>
        <ol className="mt-10 grid gap-7 md:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="step-card overflow-hidden rounded-3xl border border-line bg-white shadow-lg shadow-ink/5">
              <StepPicture n={i} />
              <div className="p-6"><h3 className="text-2xl">{i + 1}. {title}</h3><p className="mt-2 text-muted">{text}</p></div>
            </li>
          ))}
        </ol>
      </section>

      <section className="on-night relative overflow-hidden bg-night text-white"><img src={snow} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45" /><div className="relative mx-auto max-w-6xl px-5 py-18"><RescueDemo /></div></section>
      <section className="bg-frost"><div className="mx-auto max-w-6xl px-5 py-18"><ShareDemo /></div></section>

      <section className="mx-auto max-w-6xl px-5 pt-18">
        <h2 className="max-w-xl text-[clamp(2rem,3.6vw,2.9rem)]">Kind to everyone in the group</h2>
        <ul className="mt-9 grid gap-x-12 gap-y-9 md:grid-cols-2">
          {FEATURES.map(([Icon, title, text]) => (
            <li key={title} className="flex gap-5">
              <span className="grid size-13 shrink-0 place-items-center rounded-full bg-night text-lamp"><Icon aria-hidden /></span>
              <div><h3 className="text-[1.4rem]">{title}</h3><p className="mt-1 text-muted">{text}</p></div>
            </li>
          ))}
        </ul>
      </section>

      <section className="px-5 py-18">
        <div className="on-night relative isolate mx-auto flex min-h-72 max-w-6xl flex-col justify-center overflow-hidden rounded-3xl bg-night p-7 pb-32 text-white sm:p-12 lg:pb-12">
          <img src={strip} alt="" className="absolute inset-x-0 bottom-0 -z-10 h-full w-full object-cover object-right-bottom" />
          <h2 className="max-w-md text-[clamp(2.2rem,4vw,3.2rem)]">Bring your friends together</h2>
          <p className="mt-2 text-lg">You need at least three people.</p>
          <ButtonLink to={user ? "/events/new" : "/register"} variant="lamp" className="mt-6 self-start">Create an exchange</ButtonLink>
        </div>
      </section>
      <footer className="bg-night text-[#dde1f7]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-7"><Logo size="sm" /><span>Built for Winter Hacks 2026</span></div>
      </footer>
      {joining && <InviteModal onClose={() => setJoining(false)} />}
    </div>
  );
}

function InviteModal({ onClose }: { onClose: () => void }) {
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  return (
    <Modal title="Open your invite" onClose={onClose}>
      <form onSubmit={(e) => {
        e.preventDefault();
        const m = /\/join\/([\w-]+)\/([\w-]+)/.exec(link);
        if (m) navigate(`/join/${m[1]}/${m[2]}`);
        else setError("That does not look like a Sancognito invite. Copy the whole link from your organizer.");
      }}>
        <Input label="Your invite link" value={link} onChange={(e) => setLink(e.target.value)} error={error}
          hint="Your organizer sends you a private link. It works for one person only." autoFocus />
        <Button type="submit" className="mt-5">Open invite</Button>
      </form>
    </Modal>
  );
}
