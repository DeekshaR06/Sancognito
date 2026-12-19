import type { ExchangeMode } from "@santashift/contracts";
import { Handshake, Truck } from "lucide-react";
import { MODE_INFO } from "../lib/mode";

const OPTIONS: { value: ExchangeMode; icon: typeof Handshake }[] = [
  { value: "NEARBY", icon: Handshake },
  { value: "LONG_DISTANCE", icon: Truck },
];

/** Two-card mode picker for creating a new exchange. */
export function ModeCards({ value, onChange }: { value: ExchangeMode; onChange: (m: ExchangeMode) => void }) {
  return (
    <div role="radiogroup" aria-label="Exchange mode" className="grid gap-3 sm:grid-cols-2">
      {OPTIONS.map(({ value: mode, icon: Icon }) => {
        const active = value === mode;
        const info = MODE_INFO[mode];
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(mode)}
            className={`flex items-start gap-4 rounded-2xl border-2 p-4 text-left transition-colors ${
              active
                ? "border-berry bg-candle/45 text-ink"
                : "border-line bg-snow text-ink hover:border-muted/50 hover:bg-white"
            }`}
          >
            <span className={`grid size-11 shrink-0 place-items-center rounded-full ${active ? "bg-berry text-white" : "bg-night text-lamp"}`}>
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-lg font-bold">{info.title}</span>
              <span className="mt-0.5 block text-sm text-muted">{info.description}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Compact segmented toggle to switch between In person and Long distance on an existing exchange. */
export function ModeToggle({ value, onChange }: { value: ExchangeMode; onChange: (m: ExchangeMode) => void }) {
  return (
    <div role="radiogroup" aria-label="Exchange mode" className="inline-flex rounded-full bg-frost p-1">
      {OPTIONS.map(({ value: mode, icon: Icon }) => {
        const active = value === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(mode)}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap transition-colors ${
              active ? "bg-night text-white shadow-sm" : "text-muted hover:text-ink"
            }`}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            {MODE_INFO[mode].short}
          </button>
        );
      })}
    </div>
  );
}
