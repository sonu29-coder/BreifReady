import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import type { ContradictionAlert } from '../../types/brief.ts';

interface ContradictionAlertsProps {
  contradictions: ContradictionAlert[];
  onToggleResolved: (id: string) => void;
}

export function ContradictionAlerts({
  contradictions,
  onToggleResolved,
}: ContradictionAlertsProps) {
  if (contradictions.length === 0) return null;

  const openCount = contradictions.filter((c) => !c.resolved).length;

  return (
    <section
      aria-label="Mixed messages to check"
      className="animate-rise-in rounded-2xl border border-[#f0d7aa] bg-[#fff5e5] p-4 shadow-soft"
    >
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ffe8bb] text-[#9b6a13]">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-sm font-bold text-[#704e18]">
            {openCount} mixed message{openCount === 1 ? '' : 's'} to review
          </h3>
          <p className="text-[11px] text-[#8a6a37]">
            Both statements stay visible — BriefReady never guesses which one is right.
          </p>
        </div>
      </div>

      <ul className="space-y-3">
        {contradictions.map((alert) => (
          <li
            key={alert.id}
            className={`rounded-xl border bg-white/90 p-3.5 text-xs transition-all ${
              alert.resolved
                ? 'border-[#cbe9d8] opacity-75'
                : 'border-[#f0d7aa] shadow-sm'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    alert.resolved
                      ? 'bg-[#e5f7ee] text-[#216449]'
                      : alert.severity === 'HIGH'
                        ? 'bg-[#fff0eb] text-[#99473e]'
                        : 'bg-[#fff5e3] text-[#8b5c13]'
                  }`}
                >
                  {alert.resolved
                    ? 'Sorted out'
                    : alert.severity === 'HIGH'
                      ? 'Important'
                      : 'Check this'}
                </span>
                <span className="text-sm font-bold text-ink">{alert.title}</span>
              </div>

              <button
                type="button"
                onClick={() => onToggleResolved(alert.id)}
                className={`btn-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                  alert.resolved
                    ? 'border-[#d2e1e5] bg-white text-[#46616e] hover:bg-[#f1f8fa]'
                    : 'border-[#cbe9d8] bg-[#e5f7ee] text-[#216449] hover:bg-[#216449] hover:text-white'
                }`}
              >
                {alert.resolved ? (
                  <>
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Reopen
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Sorted out
                  </>
                )}
              </button>
            </div>

            <p className="mt-1.5 leading-relaxed text-[#5c4a26]">{alert.explanation}</p>

            <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
              <div className="br-evidence-quote rounded-lg p-2.5">
                <span className="block text-[10px] font-extrabold uppercase text-[#25627b]">
                  {alert.sourceA}
                </span>
                <p className="mt-0.5 italic text-ink">&ldquo;{alert.quoteA}&rdquo;</p>
              </div>
              <div className="br-evidence-quote rounded-lg p-2.5">
                <span className="block text-[10px] font-extrabold uppercase text-[#25627b]">
                  {alert.sourceB}
                </span>
                <p className="mt-0.5 italic text-ink">&ldquo;{alert.quoteB}&rdquo;</p>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
