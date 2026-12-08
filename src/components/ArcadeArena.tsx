import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ScanEye } from 'lucide-react';
import { ARENA_HEIGHT, ARENA_WIDTH, GAME_CABINETS } from '../data/games';
import type { GameCabinetConfig, InspectionResult } from '../types/arcade';
import { Tooltip } from './Tooltip';

interface ArcadeArenaProps {
  inspectedResults: Partial<Record<GameCabinetConfig['id'], InspectionResult>>;
  activeInspectingId: GameCabinetConfig['id'] | null;
  selectedCabinetId: GameCabinetConfig['id'] | null;
  avatarDataUrl: string | null;
  playerName: string;
  onInspectCabinet: (game: GameCabinetConfig) => void;
  onNearCabinetChange?: (game: GameCabinetConfig | null) => void;
  isModalOpen: boolean;
}

const PLAYER_START_X = 500;
const PLAYER_START_Y = 365;
const EDGE_MARGIN = 36;
const INTERACT_RADIUS = 112;

function getScreenStatus(result?: InspectionResult): {
  screenClass: string;
  badgeText: string;
  scoreText: string;
} {
  if (!result) {
    return {
      screenClass:
        'bg-slate-800 text-slate-300 border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:border-slate-800',
      badgeText: 'READY',
      scoreText: '--%',
    };
  }
  const pct = result.scores.sampleScorePct;
  if (pct >= 85) {
    return {
      screenClass:
        'bg-emerald-950 text-emerald-300 border-emerald-500/70 dark:bg-emerald-950/90 dark:text-emerald-300 dark:border-emerald-400/70',
      badgeText: result.dataSource === 'DEMO_FALLBACK' ? 'HIGH · DEMO' : 'HIGH',
      scoreText: `${pct.toFixed(0)}%`,
    };
  }
  if (pct >= 70) {
    return {
      screenClass:
        'bg-amber-950 text-amber-300 border-amber-500/70 dark:bg-amber-950/90 dark:text-amber-300 dark:border-amber-400/70',
      badgeText: result.dataSource === 'DEMO_FALLBACK' ? 'MIXED+ · DEMO' : 'MIXED+',
      scoreText: `${pct.toFixed(0)}%`,
    };
  }
  return {
    screenClass:
      'bg-rose-950 text-rose-300 border-rose-500/70 dark:bg-rose-950/90 dark:text-rose-300 dark:border-rose-400/70',
    badgeText: result.dataSource === 'DEMO_FALLBACK' ? 'CAUTION · DEMO' : 'CAUTION',
    scoreText: `${pct.toFixed(0)}%`,
  };
}

export function ArcadeArena({
  inspectedResults,
  activeInspectingId,
  selectedCabinetId,
  avatarDataUrl,
  playerName,
  onInspectCabinet,
  onNearCabinetChange,
  isModalOpen,
}: ArcadeArenaProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<HTMLDivElement | null>(null);

  const [scaleFactor, setScaleFactor] = useState(1);
  const [nearestCabinet, setNearestCabinet] = useState<GameCabinetConfig | null>(null);
  const [waypoint, setWaypoint] = useState<{ x: number; y: number } | null>(null);

  // Physics state stored in refs for 60fps requestAnimationFrame without React re-render overhead
  const posRef = useRef({ x: PLAYER_START_X, y: PLAYER_START_Y });
  const velRef = useRef({ vx: 0, vy: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const dpadRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const waypointRef = useRef<{ x: number; y: number; inspectOnArrival?: GameCabinetConfig } | null>(null);
  const nearestIdRef = useRef<GameCabinetConfig['id'] | null>(null);

  // Keep latest callbacks in refs for animation loop & key handlers
  const onInspectRef = useRef(onInspectCabinet);
  onInspectRef.current = onInspectCabinet;
  const onNearChangeRef = useRef(onNearCabinetChange);
  onNearChangeRef.current = onNearCabinetChange;

  // Responsive arena scaling via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateScale = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScaleFactor(width / ARENA_WIDTH);
      }
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Walk automatically to cabinet being inspected during "Compare All 5"
  useEffect(() => {
    if (!activeInspectingId) return;
    const target = GAME_CABINETS.find((g) => g.id === activeInspectingId);
    if (!target) return;
    const standOffsetY = target.position.y > 300 ? -74 : 78;
    const tx = target.position.x;
    const ty = Math.min(ARENA_HEIGHT - EDGE_MARGIN, Math.max(EDGE_MARGIN, target.position.y + standOffsetY));
    waypointRef.current = { x: tx, y: ty };
    setWaypoint({ x: tx, y: ty });
  }, [activeInspectingId]);

  // Keyboard bindings (WASD / Arrow Keys / E)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isModalOpen) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

      const lower = e.key.toLowerCase();
      if (
        lower === 'w' ||
        lower === 'a' ||
        lower === 's' ||
        lower === 'd' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight'
      ) {
        e.preventDefault();
        keysRef.current.add(lower);
        waypointRef.current = null;
        setWaypoint(null);
      } else if ((lower === 'e' || e.key === 'Enter') && nearestIdRef.current) {
        const cab = GAME_CABINETS.find((g) => g.id === nearestIdRef.current);
        if (cab) {
          e.preventDefault();
          onInspectRef.current(cab);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    const handleBlur = () => {
      keysRef.current.clear();
      dpadRef.current = { dx: 0, dy: 0 };
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [isModalOpen]);

  // 60fps Velocity-Spring Physics Loop with World-Edge Rubber Banding
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let ix = dpadRef.current.dx;
      let iy = dpadRef.current.dy;
      const keys = keysRef.current;

      if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
      if (keys.has('d') || keys.has('arrowright')) ix += 1;
      if (keys.has('w') || keys.has('arrowup')) iy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) iy += 1;

      if (ix !== 0 || iy !== 0) {
        const mag = Math.hypot(ix, iy);
        ix /= mag;
        iy /= mag;
      } else if (waypointRef.current) {
        const dx = waypointRef.current.x - posRef.current.x;
        const dy = waypointRef.current.y - posRef.current.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 14) {
          const arrivalCab = waypointRef.current.inspectOnArrival;
          waypointRef.current = null;
          setWaypoint(null);
          if (arrivalCab) {
            onInspectRef.current(arrivalCab);
          }
        } else {
          const speedScale = Math.min(1, dist / 60);
          ix = (dx / dist) * speedScale;
          iy = (dy / dist) * speedScale;
        }
      }

      const maxSpeed = 320;
      const targetVx = ix * maxSpeed;
      const targetVy = iy * maxSpeed;

      // Spring towards target velocity
      const springStiffness = 14;
      velRef.current.vx += (targetVx - velRef.current.vx) * Math.min(1, springStiffness * dt);
      velRef.current.vy += (targetVy - velRef.current.vy) * Math.min(1, springStiffness * dt);

      // Apply velocity
      posRef.current.x += velRef.current.vx * dt;
      posRef.current.y += velRef.current.vy * dt;

      // World-edge rubber-banding
      const minX = EDGE_MARGIN;
      const maxX = ARENA_WIDTH - EDGE_MARGIN;
      const minY = EDGE_MARGIN;
      const maxY = ARENA_HEIGHT - EDGE_MARGIN;

      let squeezeX = 1;
      let squeezeY = 1;
      const edgePull = 22;

      if (posRef.current.x < minX) {
        const over = minX - posRef.current.x;
        posRef.current.x += over * Math.min(1, edgePull * dt);
        velRef.current.vx *= 0.7;
        squeezeX = Math.max(0.86, 1 - over * 0.006);
        squeezeY = Math.min(1.12, 1 + over * 0.004);
      } else if (posRef.current.x > maxX) {
        const over = posRef.current.x - maxX;
        posRef.current.x -= over * Math.min(1, edgePull * dt);
        velRef.current.vx *= 0.7;
        squeezeX = Math.max(0.86, 1 - over * 0.006);
        squeezeY = Math.min(1.12, 1 + over * 0.004);
      }

      if (posRef.current.y < minY) {
        const over = minY - posRef.current.y;
        posRef.current.y += over * Math.min(1, edgePull * dt);
        velRef.current.vy *= 0.7;
        squeezeY = Math.max(0.86, 1 - over * 0.006);
        squeezeX = Math.min(1.12, 1 + over * 0.004);
      } else if (posRef.current.y > maxY) {
        const over = posRef.current.y - maxY;
        posRef.current.y -= over * Math.min(1, edgePull * dt);
        velRef.current.vy *= 0.7;
        squeezeY = Math.max(0.86, 1 - over * 0.006);
        squeezeX = Math.min(1.12, 1 + over * 0.004);
      }

      // Subtle velocity tilt
      const tiltDeg = Math.max(-9, Math.min(9, velRef.current.vx * 0.025));

      if (playerRef.current) {
        playerRef.current.style.transform = `translate3d(${posRef.current.x - 28}px, ${posRef.current.y - 28}px, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(${squeezeX.toFixed(3)}, ${squeezeY.toFixed(3)})`;
      }

      // Check proximity to cabinets
      let found: GameCabinetConfig | null = null;
      let bestDist = INTERACT_RADIUS;
      for (const cab of GAME_CABINETS) {
        const d = Math.hypot(posRef.current.x - cab.position.x, posRef.current.y - cab.position.y);
        if (d < bestDist) {
          bestDist = d;
          found = cab;
        }
      }

      const foundId = found?.id ?? null;
      if (foundId !== nearestIdRef.current) {
        nearestIdRef.current = foundId;
        setNearestCabinet(found);
        onNearChangeRef.current?.(found);
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleFloorPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('[data-cabinet-btn="true"]')) return;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const logicalX = Math.max(
        EDGE_MARGIN,
        Math.min(ARENA_WIDTH - EDGE_MARGIN, (e.clientX - rect.left) / scaleFactor)
      );
      const logicalY = Math.max(
        EDGE_MARGIN,
        Math.min(ARENA_HEIGHT - EDGE_MARGIN, (e.clientY - rect.top) / scaleFactor)
      );
      waypointRef.current = { x: logicalX, y: logicalY };
      setWaypoint({ x: logicalX, y: logicalY });
    },
    [scaleFactor]
  );

  const handleCabinetClick = (cab: GameCabinetConfig) => {
    const dist = Math.hypot(posRef.current.x - cab.position.x, posRef.current.y - cab.position.y);
    if (dist <= INTERACT_RADIUS + 20) {
      onInspectCabinet(cab);
    } else {
      const standOffsetY = cab.position.y > 300 ? -74 : 78;
      const tx = cab.position.x;
      const ty = Math.min(ARENA_HEIGHT - EDGE_MARGIN, Math.max(EDGE_MARGIN, cab.position.y + standOffsetY));
      waypointRef.current = { x: tx, y: ty, inspectOnArrival: cab };
      setWaypoint({ x: tx, y: ty });
    }
  };

  const setDpadDirection = (dx: number, dy: number) => {
    waypointRef.current = null;
    setWaypoint(null);
    dpadRef.current = { dx, dy };
  };

  return (
    <div className="w-full select-none">
      {/* Responsive 1000x560 Arcade Floor */}
      <div
        ref={containerRef}
        onPointerDown={handleFloorPointerDown}
        role="region"
        aria-label="Virtual 2D Lens Arcade Floor"
        className="relative w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-sm dark:border-slate-800 dark:bg-slate-950 aspect-[1000/560] cursor-crosshair touch-none"
      >
        <div
          style={{
            width: `${ARENA_WIDTH}px`,
            height: `${ARENA_HEIGHT}px`,
            transform: `scale(${scaleFactor})`,
            transformOrigin: 'top left',
          }}
          className="relative"
        >
          {/* Architectural Tile Floor Pattern */}
          <svg
            width={ARENA_WIDTH}
            height={ARENA_HEIGHT}
            className="pointer-events-none absolute inset-0 text-slate-300/60 dark:text-slate-800/70"
            aria-hidden="true"
          >
            <defs>
              <pattern id="arcade-floor-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#arcade-floor-grid)" />
            {/* Subtle Hub Ring */}
            <circle
              cx={PLAYER_START_X}
              cy={PLAYER_START_Y}
              r="78"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
            {/* Walkway Sightlines from Hub to Cabinets */}
            {GAME_CABINETS.map((cab) => (
              <line
                key={`path-${cab.id}`}
                x1={PLAYER_START_X}
                y1={PLAYER_START_Y}
                x2={cab.position.x}
                y2={cab.position.y}
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="3 5"
              />
            ))}
          </svg>

          {/* World Boundary Frame */}
          <div className="pointer-events-none absolute inset-3 rounded-lg border border-dashed border-slate-300/80 dark:border-slate-800/90" />

          {/* Floor Waypoint Reticle */}
          {waypoint && (
            <div
              style={{
                transform: `translate3d(${waypoint.x - 14}px, ${waypoint.y - 14}px, 0)`,
              }}
              className="pointer-events-none absolute top-0 left-0 h-7 w-7 rounded-full border-2 border-sky-500/80 dark:border-sky-400/80"
            >
              <span className="absolute inset-2 rounded-full bg-sky-500/40" />
            </div>
          )}

          {/* 5 Game Arcade Cabinets */}
          {GAME_CABINETS.map((cab) => {
            const result = inspectedResults[cab.id];
            const screen = getScreenStatus(result);
            const isNear = nearestCabinet?.id === cab.id;
            const isRunning = activeInspectingId === cab.id;
            const isSelected = selectedCabinetId === cab.id;

            return (
              <div
                key={cab.id}
                style={{
                  transform: `translate3d(${cab.position.x - 94}px, ${cab.position.y - 68}px, 0)`,
                }}
                className="absolute top-0 left-0 w-[188px]"
              >
                <button
                  type="button"
                  data-cabinet-btn="true"
                  onClick={() => handleCabinetClick(cab)}
                  aria-label={`Inspect ${cab.name} arcade cabinet`}
                  className={`group relative flex w-full flex-col rounded-xl border bg-white p-2.5 text-left shadow-sm transition-transform duration-150 active:scale-[0.97] dark:bg-slate-900 ${
                    isRunning
                      ? 'border-sky-500 ring-2 ring-sky-500/30 dark:border-sky-400'
                      : isNear || isSelected
                        ? 'border-slate-900 ring-2 ring-slate-900/15 dark:border-sky-400 dark:ring-sky-400/25'
                        : 'border-slate-300 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-600'
                  }`}
                >
                  {/* Cabinet Marquee Header */}
                  <div className="flex items-center justify-between gap-2 pb-1.5">
                    <span className="truncate font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      {cab.name}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      #{cab.appId}
                    </span>
                  </div>

                  {/* CRT Cabinet Monitor Screen (Color changes by score + non-hue text status) */}
                  <div
                    className={`crt-scanlines relative flex h-[64px] items-center justify-between rounded-lg border px-3 py-2 ${screen.screenClass}`}
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-semibold tracking-wide">
                        {isRunning ? 'SCANNING...' : screen.badgeText}
                      </div>
                      <div className="truncate text-[11px] opacity-80">{cab.genre}</div>
                    </div>
                    <div className="font-mono text-xl font-bold tracking-tight tabular-nums shrink-0">
                      {isRunning ? '...' : screen.scoreText}
                    </div>
                  </div>

                  {/* Control Deck Footer */}
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>{cab.releaseYear}</span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        isNear
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-slate-500 group-hover:text-slate-900 dark:text-slate-400 dark:group-hover:text-slate-100'
                      }`}
                    >
                      <ScanEye className="h-3.5 w-3.5" aria-hidden="true" />
                      {isNear ? 'Press E / Inspect' : 'Walk & Inspect'}
                    </span>
                  </div>
                </button>
              </div>
            );
          })}

          {/* Playable Lens Avatar */}
          <div
            ref={playerRef}
            style={{
              transform: `translate3d(${PLAYER_START_X - 28}px, ${PLAYER_START_Y - 28}px, 0)`,
            }}
            className="pointer-events-none absolute top-0 left-0 z-20 flex h-14 w-14 items-center justify-center will-change-transform"
          >
            {/* Outer Optical Housing */}
            <div className="relative flex h-14 w-14 items-center justify-center rounded-full border-2 border-slate-900 bg-white/95 shadow-lg dark:border-sky-400 dark:bg-slate-900/95">
              {/* Aperture Ring */}
              <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-sky-500/70 bg-sky-50 dark:border-sky-400/70 dark:bg-sky-950">
                {avatarDataUrl ? (
                  <img
                    src={avatarDataUrl}
                    alt={`${playerName} lens avatar`}
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <svg viewBox="0 0 36 36" className="h-7 w-7 text-sky-600 dark:text-sky-400" aria-hidden="true">
                    <circle cx="18" cy="18" r="11" fill="none" stroke="currentColor" strokeWidth="2" />
                    <circle cx="18" cy="18" r="5" fill="currentColor" opacity="0.25" />
                    <circle cx="18" cy="18" r="2.2" fill="currentColor" />
                    <line x1="18" y1="3" x2="18" y2="7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    <line x1="18" y1="29" x2="18" y2="33" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    <line x1="3" y1="18" x2="7" y2="18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    <line x1="29" y1="18" x2="33" y2="18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                )}
              </div>
              {/* Player Name Plate */}
              <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900/90 px-1.5 py-0.5 text-[10px] font-semibold text-white dark:bg-slate-100/95 dark:text-slate-900">
                {playerName}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Controls Strip & Touch D-Pad Bar below Arena */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          <span>Move: WASD / Arrows or Tap Floor</span>
          <span aria-hidden="true">·</span>
          <span>Interact: Press E or Tap Cabinet</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Touch D-Pad for Mobile / Pointer Convenience */}
          <div className="flex items-center gap-1" aria-label="Directional movement controls">
            <Tooltip label="Move Left (A / Left Arrow)">
              <button
                type="button"
                onPointerDown={() => setDpadDirection(-1, 0)}
                onPointerUp={() => setDpadDirection(0, 0)}
                onPointerLeave={() => setDpadDirection(0, 0)}
                onPointerCancel={() => setDpadDirection(0, 0)}
                aria-label="Move Left"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
            <Tooltip label="Move Up (W / Up Arrow)">
              <button
                type="button"
                onPointerDown={() => setDpadDirection(0, -1)}
                onPointerUp={() => setDpadDirection(0, 0)}
                onPointerLeave={() => setDpadDirection(0, 0)}
                onPointerCancel={() => setDpadDirection(0, 0)}
                aria-label="Move Up"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
            <Tooltip label="Move Down (S / Down Arrow)">
              <button
                type="button"
                onPointerDown={() => setDpadDirection(0, 1)}
                onPointerUp={() => setDpadDirection(0, 0)}
                onPointerLeave={() => setDpadDirection(0, 0)}
                onPointerCancel={() => setDpadDirection(0, 0)}
                aria-label="Move Down"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
            <Tooltip label="Move Right (D / Right Arrow)">
              <button
                type="button"
                onPointerDown={() => setDpadDirection(1, 0)}
                onPointerUp={() => setDpadDirection(0, 0)}
                onPointerLeave={() => setDpadDirection(0, 0)}
                onPointerCancel={() => setDpadDirection(0, 0)}
                aria-label="Move Right"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 active:scale-95 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </Tooltip>
          </div>

          {nearestCabinet && (
            <button
              type="button"
              onClick={() => onInspectCabinet(nearestCabinet)}
              className="ml-1 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-transform duration-150 hover:bg-slate-800 active:scale-[0.97] dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0 animate-enter-scale"
            >
              <ScanEye className="h-3.5 w-3.5" aria-hidden="true" />
              Inspect {nearestCabinet.name} (E)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
