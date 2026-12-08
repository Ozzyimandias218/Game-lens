import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Loader2,
  Play,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { GAME_CABINETS, MAX_RENDERED_ROWS, PRIORITY_OPTIONS } from '../data/games';
import type { GameCabinetConfig, InspectionResult, PriorityKey } from '../types/arcade';
import { formatLocalDateTime } from '../utils/formatting';

interface CompareViewProps {
  results: Partial<Record<GameCabinetConfig['id'], InspectionResult>>;
  isComparingAll: boolean;
  compareProgressIndex: number;
  selectedPriority: PriorityKey;
  onRunCompareAll: () => void;
  onOpenCabinetResult: (game: GameCabinetConfig) => void;
  onRequestSave: (result: InspectionResult) => void;
}

export function CompareView({
  results,
  isComparingAll,
  compareProgressIndex,
  selectedPriority,
  onRunCompareAll,
  onOpenCabinetResult,
  onRequestSave,
}: CompareViewProps) {
  const [expandedRatingsByGame, setExpandedRatingsByGame] = useState<Record<string, boolean>>({});

  const priorityLabel =
    PRIORITY_OPTIONS.find((p) => p.key === selectedPriority)?.label ?? selectedPriority;

  const ranked = GAME_CABINETS.map((cab) => ({
    cab,
    result: results[cab.id],
  }))
    .sort((a, b) => {
      const aFit = a.result?.verdict?.fitScore ?? a.result?.scores.sampleScorePct ?? -1;
      const bFit = b.result?.verdict?.fitScore ?? b.result?.scores.sampleScorePct ?? -1;
      if (bFit !== aFit) return bFit - aFit;
      return (b.result?.scores.steamAllTimePct ?? 0) - (a.result?.scores.steamAllTimePct ?? 0);
    })
    .slice(0, MAX_RENDERED_ROWS);

  const completedResults = ranked.map((r) => r.result).filter((r): r is InspectionResult => Boolean(r));
  const completedCount = completedResults.length;

  const totalManualMinutes = completedResults.reduce(
    (sum, r) => sum + r.timeEstimate.estimatedManualMinutes,
    0
  );
  const totalAgentSeconds =
    completedResults.reduce((sum, r) => sum + r.timeEstimate.agentDurationMs, 0) / 1000;
  const totalSavedMinutes = Math.max(0, totalManualMinutes - totalAgentSeconds / 60);

  return (
    <section className="space-y-5 animate-enter-scale" aria-label="Compare All 5 Games Ranking">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Compare Agent Summaries vs. 10+ Real Ratings
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Runs the agent sequentially across all 5 Steam titles, checks 5 data correctness rules each, and ranks them for{' '}
            <span className="font-semibold text-slate-900 dark:text-slate-100">{priorityLabel}</span>.
          </p>
        </div>

        <button
          type="button"
          disabled={isComparingAll}
          onClick={onRunCompareAll}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-transform duration-150 hover:bg-slate-800 active:scale-[0.97] disabled:opacity-60 dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
        >
          {isComparingAll ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Inspecting {Math.min(5, compareProgressIndex + 1)} of 5...
            </>
          ) : (
            <>
              <Play className="h-4 w-4" aria-hidden="true" />
              {completedCount === 5 ? 'Re-run All 5 Sequentially' : 'Run Sequential Compare All 5'}
            </>
          )}
        </button>
      </div>

      {/* Aggregate Time-Discovery Estimate Banner */}
      {completedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/70 px-5 py-3.5 text-xs dark:border-sky-900/60 dark:bg-sky-950/30">
          <div className="flex items-center gap-2 font-semibold text-sky-900 dark:text-sky-200">
            <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>
              Discovery Time Estimate ({completedCount} {completedCount === 1 ? 'game' : 'games'} analyzed):
            </span>
          </div>
          <div className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
            Manual Steam research ~{totalManualMinutes.toFixed(1)} min vs. Agent {totalAgentSeconds.toFixed(1)}s ·{' '}
            <span className="font-bold text-sky-700 dark:text-sky-300">
              ~{totalSavedMinutes.toFixed(1)} min saved
            </span>
          </div>
        </div>
      )}

      {/* Ranking & Agent-vs-Ratings Comparison Cards */}
      <div className="space-y-3">
        {ranked.map(({ cab, result }, index) => {
          const qaPassedCount = result ? result.qaChecks.filter((c) => c.passed).length : 0;
          const allQaPass = result ? qaPassedCount === result.qaChecks.length : false;
          const isExpanded = Boolean(expandedRatingsByGame[cab.id]);

          return (
            <article
              key={cab.id}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      #{index + 1}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{cab.genre}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">App ID {cab.appId}</span>
                    {result && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {result.dataSource === 'STEAM_LIVE' ? 'Live GetAppReviews API' : 'DEMO DATA Fallback'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Est. {result.timeEstimate.estimatedManualMinutes.toFixed(1)}m manual vs{' '}
                          {(result.timeEstimate.agentDurationMs / 1000).toFixed(1)}s
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                    {cab.name}
                  </h3>

                  {result ? (
                    <div className="mt-2 space-y-2">
                      <p className="text-sm text-slate-700 dark:text-slate-300">
                        {result.verdict
                          ? result.verdict.fitExplanation
                          : result.geminiError || 'Sample metrics computed; AI summary unavailable.'}
                      </p>
                      {result.verdict && (
                        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                          Rating comparison: {result.verdict.ratingsAlignmentSummary}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1 font-medium">
                          {allQaPass ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          ) : (
                            <ShieldAlert className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                          )}
                          Data Correctness {qaPassedCount}/{result.qaChecks.length}
                        </span>
                        <span className="font-mono">
                          Retrieved {formatLocalDateTime(result.retrievedAtIso)}
                        </span>
                        <a
                          href={cab.storeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline dark:text-sky-400"
                        >
                          Steam Store
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                        <a
                          href={result.sourceApiUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline dark:text-sky-400"
                        >
                          GetAppReviews Source
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                      Not inspected yet. Click "Run Sequential Compare All 5" or inspect this cabinet directly.
                    </p>
                  )}
                </div>

                {/* Right Score & Actions */}
                <div className="flex flex-col items-end gap-2 shrink-0">
                  {result ? (
                    <>
                      <div className="text-right">
                        <div className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                          {result.verdict ? `${result.verdict.fitScore}/100` : `${result.scores.sampleScorePct.toFixed(0)}%`}
                        </div>
                        <div className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          Sample {result.scores.sampleScorePct.toFixed(1)}% ({result.scores.samplePositive}/{result.scores.sampleTotal}) · Steam {result.scores.steamAllTimePct.toFixed(1)}%
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRatingsByGame((prev) => ({
                              ...prev,
                              [cab.id]: !prev[cab.id],
                            }))
                          }
                          aria-expanded={isExpanded}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-transform duration-150 hover:bg-slate-50 active:scale-[0.97] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                        >
                          <span>Compare {result.reviews.length} Ratings</span>
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform duration-150 ${
                              isExpanded ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenCabinetResult(cab)}
                          className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-transform duration-150 hover:bg-slate-50 active:scale-[0.97] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                        >
                          Full Report
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestSave(result)}
                          className="min-h-[36px] rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-transform duration-150 hover:bg-slate-800 active:scale-[0.97] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap"
                        >
                          Save
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={isComparingAll}
                      onClick={() => onOpenCabinetResult(cab)}
                      className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-transform duration-150 hover:bg-slate-50 active:scale-[0.97] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
                    >
                      Inspect Game
                    </button>
                  )}
                </div>
              </div>

              {/* Expandable Side-by-Side Comparison: Agent Pros/Cons vs. 10 Real Ratings */}
              {result && (
                <div className="accordion-grid mt-3" data-open={isExpanded}>
                  <div className="accordion-inner">
                    <div className="border-t border-slate-200 pt-4 dark:border-slate-800 grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {/* Left: Agent Pros/Cons Summary */}
                      <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          Agent Summary ({result.scores.steamScoreDesc})
                        </div>
                        {result.verdict ? (
                          <div className="space-y-2 text-xs">
                            <div>
                              <div className="font-semibold text-emerald-700 dark:text-emerald-400">Pros</div>
                              <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                                {result.verdict.likes.map((like, i) => (
                                  <li key={`c-like-${i}`}>• {like}</li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <div className="font-semibold text-rose-700 dark:text-rose-400">Cons</div>
                              <ul className="mt-1 space-y-1 text-slate-700 dark:text-slate-300">
                                {result.verdict.dislikes.map((dislike, i) => (
                                  <li key={`c-dislike-${i}`}>• {dislike}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">AI summary unavailable.</p>
                        )}
                      </div>

                      {/* Right: 10 Real Steam Ratings */}
                      <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
                        <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {result.reviews.length} Real Steam Ratings Verified
                        </div>
                        <div className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
                          {result.reviews.slice(0, MAX_RENDERED_ROWS).map((rev, idx) => (
                            <div key={rev.recommendationId} className="py-2 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 font-semibold ${
                                    rev.votedUp
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-rose-700 dark:text-rose-400'
                                  }`}
                                >
                                  {rev.votedUp ? (
                                    <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                                  ) : (
                                    <ThumbsDown className="h-3 w-3" aria-hidden="true" />
                                  )}
                                  #{idx + 1} · {rev.votedUp ? 'Positive' : 'Negative'}
                                </span>
                                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                  {rev.authorPlaytimeHours}h · {rev.votesUp} helpful
                                </span>
                              </div>
                              <p className="mt-1 text-slate-700 dark:text-slate-300 line-clamp-2">
                                {rev.text}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
