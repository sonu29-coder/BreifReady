import type { BriefProject } from '../types/brief.ts';
import { parseSavedBriefs } from './schemaValidator.ts';

const STORAGE_KEY = 'briefready.saved_briefs.v1';

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSavedBriefs(): BriefProject[] {
  const storage = getStorage();
  if (!storage) return [];

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return parseSavedBriefs(parsed);
  } catch {
    return [];
  }
}

export function persistSavedBriefs(briefs: BriefProject[]): boolean {
  const storage = getStorage();
  if (!storage) return false;

  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(briefs));
    return true;
  } catch {
    return false;
  }
}

export function upsertSavedBriefWithStatus(brief: BriefProject): {
  briefs: BriefProject[];
  ok: boolean;
} {
  const existing = loadSavedBriefs();
  const filtered = existing.filter((item) => item.id !== brief.id);
  const next = [brief, ...filtered];
  const ok = persistSavedBriefs(next);
  return { briefs: next, ok };
}

export function upsertSavedBrief(brief: BriefProject): BriefProject[] {
  return upsertSavedBriefWithStatus(brief).briefs;
}

export function deleteSavedBrief(id: string): BriefProject[] {
  const next = loadSavedBriefs().filter((item) => item.id !== id);
  persistSavedBriefs(next);
  return next;
}

export function clearAllSavedBriefs(): boolean {
  const storage = getStorage();
  if (!storage) return false;

  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
