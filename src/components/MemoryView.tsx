import { ExternalLink, Trash2 } from 'lucide-react';
import { MAX_RENDERED_ROWS, PRIORITY_OPTIONS } from '../data/games';
import type { SavedVerdictRecord } from '../types/arcade';
import { formatLocalDateTime } from '../utils/formatting';

interface MemoryViewProps {
  savedVerdicts: SavedVerdictRecord[];
  onRequestDeleteOne: (record: SavedVerdictRecord) => void;
  onRequestClearAll: () => void;
}

export function MemoryView({
  savedVerdicts,
  onRequestDeleteOne,
  onRequestClearAll,
}: MemoryViewProps) {
  const visibleRows = savedVerdicts.slice(0, MAX_RENDERED_ROWS);

  return (
    <section className="space-y-5 animate-enter-scale" aria-label="Saved Arcade Memory">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Saved Verdict Memory
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Verdicts persisted across sessions ({visibleRows.length}/{MAX_RENDERED_ROWS} max slots). Every save or deletion requires confirmation.
          </p>
        </div>

        {visibleRows.length > 0 && (
          <button
            type="button"
            onClick={onRequestClearAll}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition-transform duration-150 hover:bg-rose-100 active:scale-[0.97] dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear All Saved Verdicts
          </button>
        )}
      </div>

      {visibleRows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <p className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            No saved verdicts yet
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Walk up to any arcade cabinet, inspect its Steam reviews, and click Save to Memory.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleRows.map((record) => {
            const priorityLabel =
              PRIORITY_OPTIONS.find((p) => p.key === record.priority)?.label ?? record.priority;

            return (
              <article
                key={record.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>Priority: {priorityLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">App ID {record.appId}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {record.dataSource === 'STEAM_LIVE' ? 'Live Steam API' : 'DEMO DATA'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Saved {formatLocalDateTime(record.savedAtIso)}</span>
                    </div>

                    <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                      {record.gameName} — {record.verdictLabel}
                    </h3>

                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {record.fitExplanation}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">
                        Fit {record.fitScore}/100 · Sample {record.sampleScorePct.toFixed(1)}% ({record.sampleTotal} reviews) · All-Time {record.steamAllTimePct.toFixed(1)}%
                      </span>
                      <a
                        href={record.storeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline dark:text-sky-400"
                      >
                        Verify on Steam
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRequestDeleteOne(record)}
                    aria-label={`Delete saved verdict for ${record.gameName}`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 transition-transform duration-150 hover:bg-rose-50 active:scale-[0.97] dark:border-slate-700 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/50 whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
