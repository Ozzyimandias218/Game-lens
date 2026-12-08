import React, { useEffect, useState } from 'react';
import { AlertCircle, Trash2, Upload, X } from 'lucide-react';
import { getLevelInfo, MAX_EMAIL_LENGTH, MAX_NAME_LENGTH } from '../data/games';
import type { PlayerProfile } from '../types/arcade';
import {
  downscaleImageToAvatarDataUrl,
  isValidEmail,
  normalizeDisplayName,
  normalizeEmail,
} from '../utils/formatting';

interface ProfileModalProps {
  isOpen: boolean;
  profile: PlayerProfile;
  onClose: () => void;
  onSaveProfile: (updated: Partial<PlayerProfile>) => void;
  onRequestResetAllData: () => void;
}

export function ProfileModal({
  isOpen,
  profile,
  onClose,
  onSaveProfile,
  onRequestResetAllData,
}: ProfileModalProps) {
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [emailInput, setEmailInput] = useState(profile.email);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(profile.avatarDataUrl);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNameInput(profile.displayName);
      setEmailInput(profile.email);
      setAvatarPreview(profile.avatarDataUrl);
      setErrorText(null);
    }
  }, [isOpen, profile]);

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

  if (!isOpen) return null;

  const levelInfo = getLevelInfo(profile.xp);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorText(null);
    setIsProcessingPhoto(true);
    try {
      const dataUrl = await downscaleImageToAvatarDataUrl(file);
      setAvatarPreview(dataUrl);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Unable to process selected photo.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = normalizeDisplayName(nameInput);
    const cleanedEmail = normalizeEmail(emailInput);

    if (!cleanedName) {
      setErrorText('Please enter a display name (supports apostrophes like O\'Neil).');
      return;
    }
    if (!isValidEmail(cleanedEmail)) {
      setErrorText('Please enter a valid email address or leave it blank.');
      return;
    }

    onSaveProfile({
      displayName: cleanedName,
      email: cleanedEmail,
      avatarDataUrl: avatarPreview,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 animate-enter-scale"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="profile-modal-title"
              className="font-display text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              Lens Pilot Profile
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Level {levelInfo.level} · {levelInfo.title} · {levelInfo.currentLevelXp} XP
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* XP Bar */}
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
            <span>Arcade Progression</span>
            <span className="font-mono tabular-nums">
              {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full bg-sky-600 dark:bg-sky-400 transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${levelInfo.progressPct / 100})` }}
            />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Avatar Upload (iPhone photos + canvas downscale) */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800 shrink-0">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Player avatar preview"
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="font-display text-lg font-bold text-slate-500 dark:text-slate-400">
                  {normalizeDisplayName(nameInput).slice(0, 2).toUpperCase() || 'GL'}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.97] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {isProcessingPhoto ? 'Resizing...' : 'Upload Lens Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                </label>

                {avatarPreview && (
                  <button
                    type="button"
                    onClick={() => setAvatarPreview(null)}
                    className="min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
                  >
                    Remove Photo
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Supports iPhone/desktop photos (auto-downscaled to 128×128 on canvas).
              </p>
            </div>
          </div>

          {/* Display Name */}
          <div>
            <label
              htmlFor="profile-name-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Pilot Name
            </label>
            <input
              id="profile-name-input"
              type="text"
              maxLength={MAX_NAME_LENGTH}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="e.g. Alex O'Neil"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="profile-email-input"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Email (optional, auto-trimmed & lowercased)
            </label>
            <input
              id="profile-email-input"
              type="email"
              maxLength={MAX_EMAIL_LENGTH}
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="pilot@example.com"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {errorText && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200 animate-error-shake"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{errorText}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onRequestResetAllData}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete Profile & XP
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 active:scale-[0.97] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.97] dark:bg-sky-600 dark:hover:bg-sky-500"
              >
                Save Profile
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
