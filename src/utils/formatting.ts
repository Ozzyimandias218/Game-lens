import { MAX_EMAIL_LENGTH, MAX_NAME_LENGTH } from '../data/games';

export function formatLocalDateTime(isoOrUnix: string | number): string {
  try {
    const date = typeof isoOrUnix === 'number' ? new Date(isoOrUnix * 1000) : new Date(isoOrUnix);
    if (Number.isNaN(date.getTime())) return 'Unknown time';
    return new Intl.DateTimeFormat(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(date);
  } catch {
    return 'Unknown time';
  }
}

export function normalizeDisplayName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase().slice(0, MAX_EMAIL_LENGTH);
}

export function isValidEmail(email: string): boolean {
  if (!email) return true; // Optional field
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export async function downscaleImageToAvatarDataUrl(file: File): Promise<string> {
  const maxFileBytes = 25 * 1024 * 1024; // 25 MB max source file
  if (file.size > maxFileBytes) {
    throw new Error('Image is larger than 25 MB. Please choose a smaller photo.');
  }

  const lowerName = file.name.toLowerCase();
  const isDeclaredImage =
    file.type.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp|gif|heic|heif|avif)$/.test(lowerName);
  if (!isDeclaredImage) {
    throw new Error('Unsupported file type. Please choose a photo (JPEG, PNG, WebP, or GIF).');
  }

  let bitmap: ImageBitmap | null = null;
  let objectUrl: string | null = null;

  try {
    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file);
      } catch {
        bitmap = null;
      }
    }

    const canvas = document.createElement('canvas');
    const targetSize = 128;
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to initialize canvas for image resizing.');
    }

    if (bitmap) {
      const side = Math.min(bitmap.width, bitmap.height);
      const sx = Math.max(0, Math.floor((bitmap.width - side) / 2));
      const sy = Math.max(0, Math.floor((bitmap.height - side) / 2));
      ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, targetSize, targetSize);
      bitmap.close();
      return canvas.toDataURL('image/jpeg', 0.84);
    }

    objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(
          new Error(
            'This photo format (such as HEIC/RAW) could not be decoded by your browser. Please export as JPEG or PNG and try again.'
          )
        );
      el.src = objectUrl!;
    });

    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    if (!side) {
      throw new Error('Selected image has zero dimensions.');
    }
    const sx = Math.max(0, Math.floor(((img.naturalWidth || img.width) - side) / 2));
    const sy = Math.max(0, Math.floor(((img.naturalHeight || img.height) - side) / 2));
    ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);
    return canvas.toDataURL('image/jpeg', 0.84);
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
