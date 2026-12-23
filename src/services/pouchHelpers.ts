import LZString from 'lz-string';
import { DB_NAME } from '../constants/db';

export function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function safeSetItemOk(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    // Ignore storage quota / privacy mode errors
    return false;
  }
}

export function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function parseMagicLinkFromLocation(): string | null {
  try {
    const rawHash = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim();
    const rawQuery = (new URLSearchParams(window.location.search).get('db') || '').trim();
    const candidate = rawHash || rawQuery;
    if (!candidate) return null;

    const tries = [candidate];
    try {
      const decoded = decodeURIComponent(candidate);
      if (decoded !== candidate) tries.push(decoded);
    } catch {
      // Ignore malformed URI sequences
    }

    for (const token of tries) {
      const decompressed = LZString.decompressFromEncodedURIComponent(token);
      if (decompressed) {
        const clean = decompressed.trim();
        if (clean.startsWith('http://') || clean.startsWith('https://')) {
          return clean;
        }
      }
    }
  } catch {
    // Ignore location parsing errors
  }
  return null;
}

export function getLocalDbName(remoteUrl: string | null): string {
  const clean = (remoteUrl || '').trim();
  if (!clean) return DB_NAME;
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${DB_NAME}_${(hash >>> 0).toString(36)}`;
}
