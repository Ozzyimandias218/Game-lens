import type { GameCabinetConfig, PriorityKey } from '../types/arcade';

export const ARENA_WIDTH = 1000;
export const ARENA_HEIGHT = 560;
export const MAX_RENDERED_ROWS = 50;
export const MAX_NAME_LENGTH = 60;
export const MAX_EMAIL_LENGTH = 120;

export const GAME_CABINETS: readonly GameCabinetConfig[] = [
  {
    id: 'elden-ring',
    appId: 1245620,
    name: 'Elden Ring',
    genre: 'Action RPG',
    releaseYear: 2022,
    storeUrl: 'https://store.steampowered.com/app/1245620/',
    accentHex: '#D97706',
    position: { x: 185, y: 155, side: 'left' },
  },
  {
    id: 'hades',
    appId: 1145360,
    name: 'Hades',
    genre: 'Action Roguelike',
    releaseYear: 2020,
    storeUrl: 'https://store.steampowered.com/app/1145360/',
    accentHex: '#DC2626',
    position: { x: 185, y: 390, side: 'left' },
  },
  {
    id: 'stardew-valley',
    appId: 413150,
    name: 'Stardew Valley',
    genre: 'Farming Sim RPG',
    releaseYear: 2016,
    storeUrl: 'https://store.steampowered.com/app/413150/',
    accentHex: '#059669',
    position: { x: 500, y: 135, side: 'center' },
  },
  {
    id: 'baldurs-gate-3',
    appId: 1086940,
    name: "Baldur's Gate 3",
    genre: 'Party CRPG',
    releaseYear: 2023,
    storeUrl: 'https://store.steampowered.com/app/1086940/',
    accentHex: '#B45309',
    position: { x: 815, y: 155, side: 'right' },
  },
  {
    id: 'cyberpunk-2077',
    appId: 1091500,
    name: 'Cyberpunk 2077',
    genre: 'Open-World RPG',
    releaseYear: 2020,
    storeUrl: 'https://store.steampowered.com/app/1091500/',
    accentHex: '#0284C7',
    position: { x: 815, y: 390, side: 'right' },
  },
] as const;

export const PRIORITY_OPTIONS: readonly {
  key: PriorityKey;
  label: string;
  hint: string;
}[] = [
  { key: 'performance', label: 'Performance', hint: 'Frame rate, stuttering, GPU/CPU optimization' },
  { key: 'bugs', label: 'Bugs & Polish', hint: 'Crashes, softlocks, quest scripting stability' },
  { key: 'story', label: 'Story & World', hint: 'Writing quality, characters, narrative depth' },
  { key: 'difficulty', label: 'Difficulty', hint: 'Challenge curve, accessibility, learning friction' },
  { key: 'price', label: 'Price & Value', hint: 'Hours per dollar, DLC value, replayability' },
] as const;

export function getLevelInfo(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const thresholds = [
    { level: 1, min: 0, max: 100, title: 'Arcade Scout' },
    { level: 2, min: 100, max: 250, title: 'Signal Reader' },
    { level: 3, min: 250, max: 450, title: 'Lens Analyst' },
    { level: 4, min: 450, max: 700, title: 'Curator' },
    { level: 5, min: 700, max: 1000, title: 'Master Lens' },
  ];
  const tier = thresholds.find((t) => safeXp < t.max) ?? {
    level: Math.floor(safeXp / 300) + 2,
    min: Math.floor(safeXp / 300) * 300,
    max: (Math.floor(safeXp / 300) + 1) * 300,
    title: 'Grand Archivist',
  };
  const span = Math.max(1, tier.max - tier.min);
  const progressPct = Math.min(100, Math.round(((safeXp - tier.min) / span) * 100));
  return {
    level: tier.level,
    title: tier.title,
    currentLevelXp: safeXp,
    nextLevelXp: tier.max,
    progressPct,
  };
}
