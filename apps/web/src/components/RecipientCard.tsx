import type { RecipientView } from "@santashift/contracts";
import { range } from "../lib/format";
import { Badge } from "./ui";

/** Shows exactly what a Santa may see. Used on My match and in the "what my Santa can see" preview. */
export function RecipientDetails({ who, myRange }: { who: RecipientView; myRange?: [number, number] }) {
  const q = who.questionnaire;
  const answers = q ? ([["Happy with", q.happy], ["Has been wanting", q.wanted], ["Appreciates", q.appreciate], ["Please avoid", q.avoid]] as const).filter(([, v]) => v?.trim()) : [];
  return (
    <div className="grid gap-7">
      <div>
        <h3 className="text-xl">Gift ideas</h3>
        <p className="text-muted">Prices are estimates.</p>
        {who.surpriseMe && <p className="mt-3 rounded-xl bg-candle px-4 py-3 font-semibold">{who.displayName} loves surprises, so you can also choose something yourself.</p>}
        {who.practical.length > 0 ? (
          <ul className="mt-2 divide-y divide-line">
            {who.practical.map((p, i) => (
              <li key={i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <span className="min-w-40 flex-1 font-semibold break-words">{p.name}</span>
                <span className="text-muted">{range(p.priceMin, p.priceMax)}</span>
                {myRange && (Math.max(p.priceMin, myRange[0]) <= Math.min(p.priceMax, myRange[1])
                  ? <Badge tone="pine">Fits your budget</Badge>
                  : <Badge>{p.priceMin > myRange[1] ? "Above your budget" : "Below your budget"}</Badge>)}
              </li>
            ))}
          </ul>
        ) : !who.surpriseMe && <p className="mt-3 text-muted">No gift ideas yet.</p>}
      </div>
      {answers.length > 0 && (
        <dl className="grid gap-4 border-t border-line pt-6 sm:grid-cols-2">
          {answers.map(([label, value]) => <div key={label} className="min-w-0"><dt className="font-semibold">{label}</dt><dd className="break-words text-muted">{value}</dd></div>)}
        </dl>
      )}
      {who.dream && who.dream.length > 0 && (
        <div className="border-t border-line pt-6">
          <h3 className="text-xl">Dream gifts</h3>
          <p className="text-muted">Inspiration only. Nobody expects you to buy these.</p>
          <ul className="mt-2 list-disc pl-5">{who.dream.map((d, i) => <li key={i} className="break-words">{d}</li>)}</ul>
        </div>
      )}
    </div>
  );
}
