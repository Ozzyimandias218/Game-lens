import { MAX_RENDERED_ROWS } from '../data/games';
import type { PlayerProfile, SavedVerdictRecord } from '../types/arcade';
import { normalizeDisplayName, normalizeEmail } from './formatting';

const PROFILE_STORAGE_KEY = 'gamelens_arcade_profile_v1';
const VERDICTS_STORAGE_KEY = 'gamelens_arcade_verdicts_v1';
const THEME_STORAGE_KEY = 'gamelens_arcade_theme_v1';

export const DEFAULT_PROFILE: PlayerProfile = {
  displayName: 'Arcade Lens',
  email: '',
  avatarDataUrl: null,
  xp: 0,
  inspectedGameIds: [],
};

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light') return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage access errors
  }
}

export function loadPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const displayName =
      typeof parsed.displayName === 'string' && parsed.displayName.trim()
        ? normalizeDisplayName(parsed.displayName)
        : DEFAULT_PROFILE.displayName;
    const email = typeof parsed.email === 'string' ? normalizeEmail(parsed.email) : '';
    const avatarDataUrl =
      typeof parsed.avatarDataUrl === 'string' && parsed.avatarDataUrl.startsWith('data:image/')
        ? parsed.avatarDataUrl
        : null;
    const xp = typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : 0;
    const inspectedGameIds = Array.isArray(parsed.inspectedGameIds)
      ? parsed.inspectedGameIds.filter((id): id is string => typeof id === 'string').slice(0, 20)
      : [];
    return { displayName, email, avatarDataUrl, xp, inspectedGameIds };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota errors
  }
}

export function loadSavedVerdicts(): SavedVerdictRecord[] {
  try {
    const raw = localStorage.getItem(VERDICTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedVerdictRecord =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.gameName === 'string' &&
          typeof item.appId === 'number' &&
          typeof item.storeUrl === 'string' &&
          item.storeUrl.startsWith('https://store.steampowered.com/app/')
      )
      .slice(0, MAX_RENDERED_ROWS);
  } catch {
    return [];
  }
}

export function saveVerdictsList(records: SavedVerdictRecord[]): SavedVerdictRecord[] {
  const capped = records.slice(0, MAX_RENDERED_ROWS);
  try {
    localStorage.setItem(VERDICTS_STORAGE_KEY, JSON.stringify(capped));
  } catch {
    // Ignore quota errors
  }
  return capped;
}
