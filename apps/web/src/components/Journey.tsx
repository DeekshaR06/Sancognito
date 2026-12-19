import type { EventStatus } from "@santashift/contracts";
import { Check, Gift, PartyPopper, ScrollText, Shuffle } from "lucide-react";

const STAGES = [["Wishlists", ScrollText], ["Draw", Shuffle], ["Gifts", Gift], ["Reveal", PartyPopper]] as const;
export const stageOf = (s: EventStatus) =>
  ({ REGISTRATION_OPEN: 0, REGISTRATION_CLOSED: 1, DRAWN: 2, RECOVERY_PENDING: 2, COMPLETED: 4, CANCELLED: -1 })[s];

/** Where this exchange is, as a path through the snow. */
export function Journey({ status }: { status: EventStatus }) {
  const at = stageOf(status);
  if (at < 0) return null;
  return (
    <ol aria-label="Progress" className="mx-auto mb-7 grid max-w-3xl grid-cols-4">
      {STAGES.map(([label, Icon], i) => {
        const done = i < at, now = i === at;
        return (
          <li key={label} aria-current={now ? "step" : undefined} className="relative flex flex-col items-center gap-2">
            {i > 0 && <span aria-hidden className={`absolute top-6 right-1/2 h-0 w-full border-t-[3px] ${i <= at ? "border-pine" : "border-dashed border-[#b9c2e4]"}`} />}
            <span aria-hidden className={`relative z-10 grid size-12 place-items-center rounded-full ring-8 ring-snow ${done ? "bg-pine text-white" : now ? "bg-berry text-white" : "bg-line text-muted"}`}>{done ? <Check /> : <Icon />}</span>
            <span className={now ? "font-bold" : "text-muted"}>{label}{done && <span className="sr-only"> done</span>}</span>
          </li>
        );
      })}
    </ol>
  );
}
