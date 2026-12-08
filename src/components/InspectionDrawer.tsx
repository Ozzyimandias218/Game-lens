import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { MAX_RENDERED_ROWS, PRIORITY_OPTIONS } from '../data/games';
import type { GameCabinetConfig, InspectionResult, PriorityKey } from '../types/arcade';
import { formatLocalDateTime } from '../utils/formatting';
import { Tooltip } from './Tooltip';

interface InspectionDrawerProps {
  cabinet: GameCabinetConfig | null;
  result: InspectionResult | null;
  loading: boolean;
  errorMsg: string | null;
  selectedPriority: PriorityKey;
  isOpen: boolean;
  onClose: () => void;
  onReinspect: (game: GameCabinetConfig) => void;
  onRequestSave: (result: InspectionResult) => void;
}

export function InspectionDrawer({
  cabinet,
  result,
  loading,
  errorMsg,
  selectedPriority,
  isOpen,
  onClose,
  onReinspect,
  onRequestSave,
}: InspectionDrawerProps) {
  const [qaOpen, setQaOpen] = useState(true);
  const [reviewsOpen, setReviewsOpen] = useState(true);
  const [traceOpen, setTraceOpen] = useState(false);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const id = window.requestAnimationFrame(() => setEntered(true));
      return () => window.cancelAnimationFrame(id);
    }
    setEntered(false);
  }, [isOpen, cabinet?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !cabinet) return null;

  const side = cabinet.position.side;
  const isLeft = side === 'left';
  const isCenter = side === 'center';

  const slideClosedTransform = isLeft
    ? 'translate3d(-32px, 0, 0) scale(0.97)'
    : isCenter
      ? 'translate3d(0, 24px, 0) scale(0.97)'
      : 'translate3d(32px, 0, 0) scale(0.97)';

  const panelPositionClass = isLeft
    ? 'justify-start'
    : isCenter
      ? 'justify-center'
      : 'justify-end';

  const priorityLabel =
    PRIORITY_OPTIONS.find((p) => p.key === (result?.priority ?? selectedPriority))?.label ??
    selectedPriority;

  const renderedReviews = (result?.reviews ?? []).slice(0, MAX_RENDERED_ROWS);
  const allQaPassed = result ? result.qaChecks.every((c) => c.passed) : false;
  const passedQaCount = result ? result.qaChecks.filter((c) => c.passed).length : 0;

  return (
    <div
      className={`fixed inset-0 z-40 flex items-stretch bg-slate-950/45 p-3 sm:p-5 backdrop-blur-[2px] ${panelPositionClass}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspection-drawer-title"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: entered ? 'translate3d(0, 0, 0) scale(1)' : slideClosedTransform,
          opacity: entered ? 1 : 0,
          transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease-out',
        }}
        className="flex w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{cabinet.genre}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">App ID {cabinet.appId}</span>
              <span aria-hidden="true">·</span>
              <span>Priority: {priorityLabel}</span>
            </div>
            <h2
              id="inspection-drawer-title"
              className="mt-1 truncate font-display text-2xl font-bold text-slate-900 dark:text-slate-100"
            >
              {cabinet.name}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Tooltip label="Re-run agent inspection" placement="bottom">
              <button
                type="button"
                disabled={loading}
                onClick={() => onReinspect(cabinet)}
                aria-label="Re-run inspection"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-transform duration-150 hover:bg-slate-50 active:scale-[0.97] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Re-scan
              </button>
            </Tooltip>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspection panel"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition-transform duration-150 hover:bg-slate-100 hover:text-slate-900 active:scale-95 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {loading && (
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-950/60">
              <Loader2 className="h-7 w-7 animate-spin text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <p className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Analyzing Steam Estimates & 10+ Real Ratings
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Fetching Steamworks GetAppReviews data, running 5 correctness checks, and summarizing pros/cons for {priorityLabel}...
              </p>
            </div>
          )}

          {!loading && errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200 animate-error-shake"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <div className="font-semibold">Inspection could not complete</div>
                  <p className="mt-1">{errorMsg}</p>
                </div>
              </div>
            </div>
          )}

          {!loading && result && (
            <>
              {/* Live Steam vs Demo Fallback Banner */}
              {result.dataSource === 'DEMO_FALLBACK' ? (
                <div
                  role="status"
                  className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200"
                >
                  <div className="font-semibold">DEMO DATA FALLBACK ACTIVE</div>
                  <p className="mt-0.5 leading-relaxed">
                    {result.demoReason ||
                      'Live Steam GetAppReviews API was unreachable or rate-limited. Displaying clearly labeled snapshot demo data.'}
                  </p>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <span className="font-semibold">
                    LIVE STEAMWORKS GETREVIEWS API · {result.scores.sampleTotal} REAL RATINGS
                  </span>
                  <span className="font-mono">Retrieved {formatLocalDateTime(result.retrievedAtIso)}</span>
                </div>
              )}

              {/* Time Discovery & Research Speedup Estimate */}
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-900/60 dark:bg-sky-950/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-900 dark:text-sky-200">
                    <Clock className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    Estimated Time to Find This Information
                  </div>
                  <span className="font-mono text-xs font-bold text-sky-800 dark:text-sky-300 tabular-nums">
                    ~{result.timeEstimate.timeSavedMinutes.toFixed(1)} min saved
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                  <div className="text-slate-700 dark:text-slate-300">
                    Manual Steam browsing (100 scattered reviews):{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      ~{result.timeEstimate.estimatedManualMinutes.toFixed(1)} min
                    </span>
                  </div>
                  <div className="text-slate-700 dark:text-slate-300">
                    GameLens AI Agent runtime:{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {(result.timeEstimate.agentDurationMs / 1000).toFixed(1)}s
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                  Basis: {result.timeEstimate.basisFormula}
                </p>
              </div>

              {/* Steam Actual Estimates & Sampled Score Row */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Sampled Ratings ({result.scores.sampleTotal})
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {result.scores.sampleScorePct.toFixed(1)}%
                  </div>
                  <div className="mt-1 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    {result.scores.samplePositive} pos · {result.scores.sampleNegative} neg
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Steam Official Estimate
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {result.scores.steamAllTimePct.toFixed(1)}%
                  </div>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {result.scores.steamScoreDesc} ({result.scores.steamTotal.toLocaleString()} total)
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {priorityLabel} Fit Verdict
                  </div>
                  <div className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                    {result.verdict ? result.verdict.verdictLabel : 'Unavailable'}
                  </div>
                  <div className="mt-1 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                    {result.verdict ? `Fit Index: ${result.verdict.fitScore}/100` : 'AI summary unavailable'}
                  </div>
                </div>
              </div>

              {/* AI Verdict, Pros & Cons with Sources */}
              {result.verdict ? (
                <section className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      AI Verdict for {priorityLabel}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {result.verdict.fitExplanation}
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      Evidence: {result.verdict.priorityEvidence}
                    </p>
                    <p className="mt-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                      Comparison vs. {result.scores.sampleTotal} Real Ratings: {result.verdict.ratingsAlignmentSummary}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                      <h4 className="font-display text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                        Pros Summarized (with Sources)
                      </h4>
                      <ul className="mt-2.5 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                        {result.verdict.likes.map((item, idx) => (
                          <li key={`like-${idx}`} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                      <h4 className="font-display text-sm font-semibold text-rose-700 dark:text-rose-400">
                        Cons Summarized (with Sources)
                      </h4>
                      <ul className="mt-2.5 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                        {result.verdict.dislikes.map((item, idx) => (
                          <li key={`dislike-${idx}`} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" aria-hidden="true" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </section>
              ) : (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200 animate-error-shake"
                >
                  <div className="font-semibold">AI Synthesis Notice</div>
                  <p className="mt-1">
                    {result.geminiError ||
                      'Gemini summary could not be generated. Verified Steam estimates and 10 real ratings remain displayed below.'}
                  </p>
                </div>
              )}

              {/* Sources Cited */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs dark:border-slate-800 dark:bg-slate-950/40">
                <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Sources Used for This Analysis
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-600 dark:text-slate-400">
                  <a
                    href={result.sourceApiUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline dark:text-sky-400"
                  >
                    Steamworks GetAppReviews JSON
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <a
                    href={result.game.storeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline dark:text-sky-400"
                  >
                    Steam Store Page (#{result.game.appId})
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                  <a
                    href={result.steamDocsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-sky-700 hover:underline dark:text-sky-400"
                  >
                    Steamworks GetReviews Docs
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* 5 Data Correctness Checks */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setQaOpen((v) => !v)}
                  aria-expanded={qaOpen}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck
                      className={`h-4 w-4 ${allQaPassed ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}`}
                      aria-hidden="true"
                    />
                    5 Data Correctness Checks ({passedQaCount}/{result.qaChecks.length} Passed)
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${qaOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <div className="accordion-grid" data-open={qaOpen}>
                  <div className="accordion-inner">
                    <div className="border-t border-slate-200 px-4 py-3 space-y-2 dark:border-slate-800">
                      {result.qaChecks.map((check) => (
                        <div
                          key={check.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                            {check.passed ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                            ) : (
                              <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" aria-hidden="true" />
                            )}
                            <span>{check.label}</span>
                          </div>
                          <span className="font-mono text-slate-500 dark:text-slate-400">
                            {check.passed ? 'PASS' : 'FAIL'} · {check.detail}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Compare Agent Summary vs. 10 Real Steam Ratings */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setReviewsOpen((v) => !v)}
                  aria-expanded={reviewsOpen}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60"
                >
                  <span>
                    Compare Agent Summary vs. {renderedReviews.length} Real Steam Ratings
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${reviewsOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <div className="accordion-grid" data-open={reviewsOpen}>
                  <div className="accordion-inner">
                    <div className="divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                      {renderedReviews.map((rev, idx) => (
                        <article key={rev.recommendationId} className="px-4 py-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                            <span
                              className={`inline-flex items-center gap-1.5 font-semibold ${
                                rev.votedUp
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-700 dark:text-rose-400'
                              }`}
                            >
                              {rev.votedUp ? (
                                <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              Review #{idx + 1} · {rev.votedUp ? 'Recommended' : 'Not Recommended'}
                            </span>
                            <span className="font-mono tabular-nums">
                              {rev.authorPlaytimeHours}h played · {rev.votesUp} helpful ·{' '}
                              {rev.steamPurchase ? 'Steam Purchase' : 'External Key'} ·{' '}
                              {formatLocalDateTime(rev.timestampCreated)}
                            </span>
                          </div>
                          <p className="mt-1.5 leading-relaxed text-slate-700 dark:text-slate-300">
                            {rev.text}
                          </p>
                        </article>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Agent Tool Trace */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setTraceOpen((v) => !v)}
                  aria-expanded={traceOpen}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-800/60"
                >
                  <span>Agent Tool Execution Trace ({result.toolTrace.length} Steps)</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${traceOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                <div className="accordion-grid" data-open={traceOpen}>
                  <div className="accordion-inner">
                    <div className="border-t border-slate-200 px-4 py-3 space-y-2.5 dark:border-slate-800">
                      {result.toolTrace.map((step, i) => (
                        <div key={`${step.toolName}-${i}`} className="text-xs">
                          <div className="flex items-center justify-between font-mono font-semibold text-slate-800 dark:text-slate-200">
                            <span>
                              {i + 1}. {step.toolName}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                              {step.status.toUpperCase()} · {step.durationMs}ms
                            </span>
                          </div>
                          <p className="mt-0.5 text-slate-600 dark:text-slate-400">{step.summary}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        {!loading && result && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Saving persists this verdict to your local Arcade Memory.
            </span>
            <button
              type="button"
              onClick={() => onRequestSave(result)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-transform duration-150 hover:bg-slate-800 active:scale-[0.97] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
              Save to Memory
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
