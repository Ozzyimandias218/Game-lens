/**
 * GameLens AI: Lens Arcade — Main Application
 *
 * Client-Side Security Guarantees:
 *  - Zero API keys stored or entered in browser code/memory; Gemini calls run
 *    exclusively on the Express server (/api/agent/inspect).
 *  - All Steam review text, player names (including apostrophes like O'Neil),
 *    and AI summaries render via React text bindings (textContent, never innerHTML).
 *  - External Steam verification links enforce rel="noopener noreferrer".
 *  - Client-side rate-limit cooldown + in-flight idempotency prevent burst abuse
 *    and duplicate double-tap requests.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Layers,
  Moon,
  Play,
  Sun,
  UserCircle2,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { ArcadeArena } from './components/ArcadeArena';
import { CompareView } from './components/CompareView';
import { ConfirmModal } from './components/ConfirmModal';
import { InspectionDrawer } from './components/InspectionDrawer';
import { MemoryView } from './components/MemoryView';
import { ProfileModal } from './components/ProfileModal';
import { Tooltip, TooltipGroup } from './components/Tooltip';
import {
  GAME_CABINETS,
  getLevelInfo,
  MAX_RENDERED_ROWS,
  PRIORITY_OPTIONS,
} from './data/games';
import type {
  ConfirmDialogState,
  GameCabinetConfig,
  InspectionResult,
  PlayerProfile,
  PriorityKey,
  SavedVerdictRecord,
} from './types/arcade';
import { playArcadeTone } from './utils/audio';
import { buildOfflineDemoInspection } from './utils/offlineDemo';
import {
  DEFAULT_PROFILE,
  loadPlayerProfile,
  loadSavedVerdicts,
  loadThemePreference,
  savePlayerProfile,
  saveThemePreference,
  saveVerdictsList,
} from './utils/storage';

type ActiveTab = 'arcade' | 'compare' | 'memory';

const CLIENT_RATE_WINDOW_MS = 60_000;
const CLIENT_RATE_MAX = 18;

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [activeTab, setActiveTab] = useState<ActiveTab>('arcade');
  const [selectedPriority, setSelectedPriority] = useState<PriorityKey>('performance');
  const [muted, setMuted] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());
  const [savedVerdicts, setSavedVerdicts] = useState<SavedVerdictRecord[]>(() =>
    loadSavedVerdicts()
  );

  const [resultsByGame, setResultsByGame] = useState<
    Partial<Record<GameCabinetConfig['id'], InspectionResult>>
  >({});

  const [drawerCabinet, setDrawerCabinet] = useState<GameCabinetConfig | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loadingCabinetId, setLoadingCabinetId] = useState<GameCabinetConfig['id'] | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const [isComparingAll, setIsComparingAll] = useState(false);
  const [compareProgressIndex, setCompareProgressIndex] = useState(0);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [toastNotice, setToastNotice] = useState<string | null>(null);

  // Idempotency & client-side rate-limit refs
  const inFlightRequestsRef = useRef<Map<string, Promise<InspectionResult>>>(new Map());
  const clientRequestTimestampsRef = useRef<number[]>([]);
  const rateCooldownUntilRef = useRef<number>(0);

  // Instant theme synchronization with zero flicker
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveThemePreference(theme);
  }, [theme]);

  // Network connectivity listener
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Auto-dismiss transient toast notice
  useEffect(() => {
    if (!toastNotice) return;
    const t = window.setTimeout(() => setToastNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [toastNotice]);

  const awardXpForInspection = useCallback((gameId: GameCabinetConfig['id'], bonusXp = 0) => {
    setProfile((prev) => {
      const isFirstTime = !prev.inspectedGameIds.includes(gameId);
      const earned = (isFirstTime ? 50 : 15) + bonusXp;
      const updated: PlayerProfile = {
        ...prev,
        xp: prev.xp + earned,
        inspectedGameIds: isFirstTime
          ? [...prev.inspectedGameIds, gameId]
          : prev.inspectedGameIds,
      };
      savePlayerProfile(updated);
      return updated;
    });
  }, []);

  const executeInspection = useCallback(
    async (game: GameCabinetConfig, priority: PriorityKey): Promise<InspectionResult> => {
      const dedupeKey = `${game.id}:${priority}`;
      const existing = inFlightRequestsRef.current.get(dedupeKey);
      if (existing) {
        return existing;
      }

      const now = Date.now();
      if (now < rateCooldownUntilRef.current) {
        const waitSec = Math.ceil((rateCooldownUntilRef.current - now) / 1000);
        throw new Error(`Client rate limit active. Please wait ${waitSec}s before starting another scan.`);
      }

      clientRequestTimestampsRef.current = clientRequestTimestampsRef.current.filter(
        (ts) => ts > now - CLIENT_RATE_WINDOW_MS
      );
      if (clientRequestTimestampsRef.current.length >= CLIENT_RATE_MAX) {
        rateCooldownUntilRef.current = now + 10_000;
        throw new Error('Too many rapid inspections. Please wait 10s before scanning again.');
      }

      const runPromise = (async (): Promise<InspectionResult> => {
        if (!navigator.onLine) {
          const offlineResult = buildOfflineDemoInspection(
            game.id,
            priority,
            'Browser is currently offline. Showing clearly labeled DEMO DATA snapshot.'
          );
          setResultsByGame((prev) => ({ ...prev, [game.id]: offlineResult }));
          awardXpForInspection(game.id);
          return offlineResult;
        }

        clientRequestTimestampsRef.current.push(Date.now());

        try {
          const response = await fetch('/api/agent/inspect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              gameId: game.id,
              priority,
            }),
          });

          if (response.status === 429) {
            const errBody = (await response.json().catch(() => ({}))) as {
              error?: string;
              retryAfterSeconds?: number;
            };
            const retrySec = Number(errBody.retryAfterSeconds) || 15;
            rateCooldownUntilRef.current = Date.now() + retrySec * 1000;
            throw new Error(
              errBody.error || `Rate limit reached (HTTP 429). Please wait ${retrySec}s.`
            );
          }

          if (!response.ok) {
            const errBody = (await response.json().catch(() => ({}))) as { error?: string };
            throw new Error(errBody.error || `Server returned HTTP ${response.status}`);
          }

          const data = (await response.json()) as InspectionResult;
          setResultsByGame((prev) => ({ ...prev, [game.id]: data }));
          awardXpForInspection(game.id);
          return data;
        } catch (err) {
          // If network dropped completely mid-request, fall back cleanly to offline DEMO DATA
          if (!navigator.onLine || (err instanceof TypeError && err.message.toLowerCase().includes('fetch'))) {
            const offlineResult = buildOfflineDemoInspection(
              game.id,
              priority,
              'Connection dropped during inspection. Showing clearly labeled DEMO DATA snapshot.'
            );
            setResultsByGame((prev) => ({ ...prev, [game.id]: offlineResult }));
            awardXpForInspection(game.id);
            return offlineResult;
          }
          throw err;
        }
      })();

      inFlightRequestsRef.current.set(dedupeKey, runPromise);
      try {
        return await runPromise;
      } finally {
        inFlightRequestsRef.current.delete(dedupeKey);
      }
    },
    [awardXpForInspection, profile.displayName]
  );

  const handleInspectCabinet = useCallback(
    async (game: GameCabinetConfig) => {
      // Idempotent guard if already loading this cabinet
      if (loadingCabinetId === game.id && drawerOpen) return;

      playArcadeTone('lock', muted);
      setDrawerCabinet(game);
      setDrawerOpen(true);
      setDrawerError(null);
      setLoadingCabinetId(game.id);

      try {
        await executeInspection(game, selectedPriority);
        playArcadeTone('complete', muted);
      } catch (err) {
        playArcadeTone('error', muted);
        setDrawerError(err instanceof Error ? err.message : 'Unable to complete inspection.');
      } finally {
        setLoadingCabinetId((curr) => (curr === game.id ? null : curr));
      }
    },
    [drawerOpen, executeInspection, loadingCabinetId, muted, selectedPriority]
  );

  const handleRunCompareAll = useCallback(async () => {
    if (isComparingAll) return; // Idempotent guard
    setIsComparingAll(true);
    setActiveTab('compare');
    setCompareProgressIndex(0);

    let completedAll = true;
    for (let i = 0; i < GAME_CABINETS.length; i += 1) {
      const cab = GAME_CABINETS[i];
      setCompareProgressIndex(i);
      setLoadingCabinetId(cab.id);
      try {
        await executeInspection(cab, selectedPriority);
        playArcadeTone('lock', muted);
        if (i < GAME_CABINETS.length - 1) {
          await new Promise((r) => setTimeout(r, 280));
        }
      } catch (err) {
        completedAll = false;
        playArcadeTone('error', muted);
        setToastNotice(err instanceof Error ? err.message : 'Compare run paused due to error.');
        break;
      }
    }

    setLoadingCabinetId(null);
    setIsComparingAll(false);
    if (completedAll) {
      playArcadeTone('complete', muted);
      setProfile((prev) => {
        const updated = { ...prev, xp: prev.xp + 100 };
        savePlayerProfile(updated);
        return updated;
      });
      setToastNotice('Compared all 5 cabinets (+100 bonus XP awarded).');
    }
  }, [executeInspection, isComparingAll, muted, selectedPriority]);

  const handleRequestSaveVerdict = useCallback(
    (result: InspectionResult) => {
      const existing = savedVerdicts.find(
        (v) => v.gameId === result.game.id && v.priority === result.priority
      );
      setConfirmDialog({
        isOpen: true,
        title: existing ? 'Update Saved Verdict?' : 'Save Verdict to Memory?',
        message: existing
          ? `Overwrite your saved ${result.priority} verdict for ${result.game.name} in Arcade Memory?`
          : `Persist this ${result.priority} verdict for ${result.game.name} across browser sessions?`,
        confirmLabel: existing ? 'Overwrite Saved Verdict' : 'Confirm Save',
        destructive: false,
        onConfirm: () => {
          const newRecord: SavedVerdictRecord = {
            id: `${result.game.id}-${result.priority}`,
            gameId: result.game.id,
            appId: result.game.appId,
            gameName: result.game.name,
            priority: result.priority,
            dataSource: result.dataSource,
            sampleScorePct: result.scores.sampleScorePct,
            steamAllTimePct: result.scores.steamAllTimePct,
            sampleTotal: result.scores.sampleTotal,
            verdictLabel: result.verdict?.verdictLabel ?? 'Sample Only',
            fitScore: result.verdict?.fitScore ?? Math.round(result.scores.sampleScorePct),
            fitExplanation:
              result.verdict?.fitExplanation ??
              result.geminiError ??
              `Sampled ${result.scores.sampleScorePct}% positive across ${result.scores.sampleTotal} reviews.`,
            likes: result.verdict?.likes ?? [],
            dislikes: result.verdict?.dislikes ?? [],
            retrievedAtIso: result.retrievedAtIso,
            savedAtIso: new Date().toISOString(),
            storeUrl: result.game.storeUrl,
          };

          setSavedVerdicts((prev) => {
            const filtered = prev.filter((item) => item.id !== newRecord.id);
            return saveVerdictsList([newRecord, ...filtered].slice(0, MAX_RENDERED_ROWS));
          });
          playArcadeTone('save', muted);
          setToastNotice(`Saved ${result.game.name} verdict to Arcade Memory.`);
        },
      });
    },
    [muted, savedVerdicts]
  );

  const handleRequestDeleteOne = useCallback(
    (record: SavedVerdictRecord) => {
      setConfirmDialog({
        isOpen: true,
        title: 'Delete Saved Verdict?',
        message: `Permanently delete your saved verdict for ${record.gameName} (${record.priority})? This cannot be undone.`,
        confirmLabel: 'Delete Verdict',
        destructive: true,
        onConfirm: () => {
          setSavedVerdicts((prev) =>
            saveVerdictsList(prev.filter((item) => item.id !== record.id))
          );
          setToastNotice(`Removed ${record.gameName} from memory.`);
        },
      });
    },
    []
  );

  const handleRequestClearAll = useCallback(() => {
    setConfirmDialog({
      isOpen: true,
      title: 'Clear All Saved Verdicts?',
      message: `Permanently erase all ${savedVerdicts.length} saved verdicts from Arcade Memory?`,
      confirmLabel: 'Clear All Memory',
      destructive: true,
      onConfirm: () => {
        setSavedVerdicts(saveVerdictsList([]));
        setToastNotice('All saved verdicts cleared.');
      },
    });
  }, [savedVerdicts.length]);

  const handleRequestResetProfile = useCallback(() => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete Profile, Avatar & XP?',
      message:
        'This will permanently reset your pilot name, email, uploaded photo, XP, and level progress back to defaults.',
      confirmLabel: 'Delete Profile Data',
      destructive: true,
      onConfirm: () => {
        setProfile(DEFAULT_PROFILE);
        savePlayerProfile(DEFAULT_PROFILE);
        setProfileModalOpen(false);
        setToastNotice('Player profile and XP reset.');
      },
    });
  }, []);

  const levelInfo = getLevelInfo(profile.xp);

  return (
    <TooltipGroup>
      <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {/* Top Bar Contract: 3 Zones (Wordmark — Nav Links — Primary Action) */}
        <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
            {/* Zone 1: Brand Wordmark */}
            <a
              href="#arcade"
              onClick={(e) => {
                e.preventDefault();
                setActiveTab('arcade');
              }}
              className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
            >
              GameLens AI
            </a>

            {/* Zone 2: Concise Single-Line Navigation Links */}
            <nav className="flex items-center gap-5 sm:gap-7 text-sm font-medium" aria-label="Primary sections">
              <button
                type="button"
                onClick={() => setActiveTab('arcade')}
                className={`border-b-2 py-1 transition-transform duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 ${
                  activeTab === 'arcade'
                    ? 'border-slate-900 text-slate-900 dark:border-sky-400 dark:text-sky-400'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Lens Arcade
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('compare')}
                className={`border-b-2 py-1 transition-transform duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 ${
                  activeTab === 'compare'
                    ? 'border-slate-900 text-slate-900 dark:border-sky-400 dark:text-sky-400'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Compare 5
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('memory')}
                className={`border-b-2 py-1 transition-transform duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 ${
                  activeTab === 'memory'
                    ? 'border-slate-900 text-slate-900 dark:border-sky-400 dark:text-sky-400'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Saved ({savedVerdicts.length})
              </button>
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-transform duration-150 hover:bg-slate-800 active:scale-[0.97] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
              >
                <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                <span className="max-w-[110px] truncate">{profile.displayName}</span>
                <span className="hidden sm:inline font-mono opacity-80">Lv.{levelInfo.level}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Container */}
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 space-y-5">
          {/* Offline Signal Banner */}
          {!isOnline && (
            <div
              role="status"
              className="flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-200 animate-enter-scale"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Offline signal detected. Cabinet inspections will display clearly labeled DEMO DATA snapshots until your connection returns.
              </span>
            </div>
          )}

          {/* Toast Feedback */}
          {toastNotice && (
            <div
              role="status"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 animate-enter-scale"
            >
              {toastNotice}
            </div>
          )}

          {/* Workspace Toolbar: Priority Focus, Compare All 5, Theme & Sound */}
          <section
            aria-label="Arcade Inspection Preferences"
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                What you care about:
              </span>
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-950">
                {PRIORITY_OPTIONS.map((opt) => {
                  const active = selectedPriority === opt.key;
                  return (
                    <Tooltip key={opt.key} label={opt.hint} placement="bottom">
                      <button
                        type="button"
                        onClick={() => setSelectedPriority(opt.key)}
                        className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium transition-transform duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    </Tooltip>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Tooltip label="Run agent sequentially across all 5 cabinets" placement="bottom">
                <button
                  type="button"
                  disabled={isComparingAll}
                  onClick={handleRunCompareAll}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-transform duration-150 hover:bg-slate-50 active:scale-[0.97] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  {isComparingAll ? `Comparing ${compareProgressIndex + 1}/5...` : 'Compare All 5'}
                </button>
              </Tooltip>

              <Tooltip label={muted ? 'Unmute arcade sound effects' : 'Mute arcade sound effects'} placement="bottom">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Unmute arcade sound effects' : 'Mute arcade sound effects'}
                  className="flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-transform duration-150 hover:bg-slate-50 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  {muted ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </Tooltip>

              <Tooltip
                label={theme === 'dark' ? 'Switch to light arcade theme' : 'Switch to dark arcade theme'}
                placement="bottom"
              >
                <button
                  type="button"
                  onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  aria-label="Toggle light or dark theme"
                  className="no-theme-flicker inline-flex h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
                >
                  {theme === 'dark' ? (
                    <>
                      <Sun className="h-4 w-4" aria-hidden="true" />
                      <span>Light</span>
                    </>
                  ) : (
                    <>
                      <Moon className="h-4 w-4" aria-hidden="true" />
                      <span>Dark</span>
                    </>
                  )}
                </button>
              </Tooltip>
            </div>
          </section>

          {/* Active Workspace View */}
          {activeTab === 'arcade' && (
            <section className="space-y-4 animate-enter-scale" aria-label="Playable Virtual Arcade">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    Lens Arcade Hub
                  </h1>
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                    Select any game below or walk your lens to a cabinet to analyze live Steam estimates, 10+ real ratings, and time saved.
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    {Object.keys(resultsByGame).length}/5 cabinets scanned
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Level {levelInfo.level} ({levelInfo.currentLevelXp} XP)
                  </span>
                </div>
              </div>

              {/* Direct Interactive Game Selector Strip */}
              <div
                aria-label="Quick-select a game to inspect"
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Select Game:
                </span>
                {GAME_CABINETS.map((cab) => {
                  const res = resultsByGame[cab.id];
                  const isActive = drawerOpen && drawerCabinet?.id === cab.id;
                  return (
                    <button
                      key={`quick-${cab.id}`}
                      type="button"
                      onClick={() => void handleInspectCabinet(cab)}
                      className={`inline-flex min-h-[34px] items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-transform duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-500 dark:bg-sky-600'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      <span>{cab.name}</span>
                      {res && (
                        <span className="font-mono text-[11px] opacity-80 tabular-nums">
                          {res.scores.sampleScorePct.toFixed(0)}%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <ArcadeArena
                inspectedResults={resultsByGame}
                activeInspectingId={loadingCabinetId}
                selectedCabinetId={drawerOpen ? drawerCabinet?.id ?? null : null}
                avatarDataUrl={profile.avatarDataUrl}
                playerName={profile.displayName}
                onInspectCabinet={handleInspectCabinet}
                isModalOpen={drawerOpen || profileModalOpen || Boolean(confirmDialog?.isOpen)}
              />
            </section>
          )}

          {activeTab === 'compare' && (
            <CompareView
              results={resultsByGame}
              isComparingAll={isComparingAll}
              compareProgressIndex={compareProgressIndex}
              selectedPriority={selectedPriority}
              onRunCompareAll={handleRunCompareAll}
              onOpenCabinetResult={(cab) => {
                if (resultsByGame[cab.id]) {
                  setDrawerCabinet(cab);
                  setDrawerError(null);
                  setDrawerOpen(true);
                } else {
                  void handleInspectCabinet(cab);
                }
              }}
              onRequestSave={handleRequestSaveVerdict}
            />
          )}

          {activeTab === 'memory' && (
            <MemoryView
              savedVerdicts={savedVerdicts}
              onRequestDeleteOne={handleRequestDeleteOne}
              onRequestClearAll={handleRequestClearAll}
            />
          )}
        </main>

        {/* Cabinet Verdict Slide-In Drawer */}
        <InspectionDrawer
          cabinet={drawerCabinet}
          result={drawerCabinet ? resultsByGame[drawerCabinet.id] ?? null : null}
          loading={Boolean(drawerCabinet && loadingCabinetId === drawerCabinet.id)}
          errorMsg={drawerError}
          selectedPriority={selectedPriority}
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          onReinspect={(cab) => void handleInspectCabinet(cab)}
          onRequestSave={handleRequestSaveVerdict}
        />

        {/* Pilot Profile & Avatar Modal */}
        <ProfileModal
          isOpen={profileModalOpen}
          profile={profile}
          onClose={() => setProfileModalOpen(false)}
          onSaveProfile={(updated) => {
            setProfile((prev) => {
              const next = { ...prev, ...updated };
              savePlayerProfile(next);
              return next;
            });
            setToastNotice('Pilot profile updated.');
          }}
          onRequestResetAllData={handleRequestResetProfile}
        />

        {/* Irreversible Action Confirmation Modal */}
        <ConfirmModal
          dialog={confirmDialog}
          onClose={() => setConfirmDialog(null)}
        />
      </div>
    </TooltipGroup>
  );
}
