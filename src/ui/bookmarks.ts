import type { Exercise } from '../engine/exercise';
import { getStore } from './store';

export interface Bookmark {
  id: string;
  title: string;
  rubricId: string;
  examType: string | null;
  savedAt: string;
}

const META_KEY = 'bookmarks';
export const BOOKMARKS_EVENT = 'mz:bookmarks';

function sanitize(raw: unknown): Bookmark[] {
  if (!Array.isArray(raw)) return [];
  const out: Bookmark[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    if (
      typeof o['id'] !== 'string' ||
      !o['id'] ||
      typeof o['title'] !== 'string' ||
      typeof o['rubricId'] !== 'string'
    ) {
      continue;
    }
    if (seen.has(o['id'])) continue;
    seen.add(o['id']);
    out.push({
      id: o['id'],
      title: o['title'],
      rubricId: o['rubricId'],
      examType: typeof o['examType'] === 'string' ? o['examType'] : null,
      savedAt: typeof o['savedAt'] === 'string' ? o['savedAt'] : new Date().toISOString(),
    });
  }
  return out;
}

export async function listBookmarks(): Promise<Bookmark[]> {
  try {
    const s = await getStore();
    return sanitize(await s.getMeta(META_KEY));
  } catch {
    return [];
  }
}

export async function isBookmarked(id: string): Promise<boolean> {
  const list = await listBookmarks();
  return list.some((b) => b.id === id);
}

export async function toggleBookmark(ex: Exercise): Promise<boolean> {
  const s = await getStore();
  const list = sanitize(await s.getMeta(META_KEY));
  const idx = list.findIndex((b) => b.id === ex.id);
  let saved: boolean;
  let next: Bookmark[];
  if (idx >= 0) {
    next = [...list.slice(0, idx), ...list.slice(idx + 1)];
    saved = false;
  } else {
    next = [
      {
        id: ex.id,
        title: ex.title,
        rubricId: ex.rubricId,
        examType: ex.examType ?? null,
        savedAt: new Date().toISOString(),
      },
      ...list,
    ];
    saved = true;
  }
  await s.setMeta(META_KEY, next);
  window.dispatchEvent(new CustomEvent(BOOKMARKS_EVENT, { detail: next }));
  return saved;
}

export async function removeBookmark(id: string): Promise<Bookmark[]> {
  const s = await getStore();
  const list = sanitize(await s.getMeta(META_KEY));
  const next = list.filter((b) => b.id !== id);
  await s.setMeta(META_KEY, next);
  window.dispatchEvent(new CustomEvent(BOOKMARKS_EVENT, { detail: next }));
  return next;
}

export async function clearBookmarks(): Promise<void> {
  const s = await getStore();
  await s.setMeta(META_KEY, []);
  window.dispatchEvent(new CustomEvent(BOOKMARKS_EVENT, { detail: [] }));
}
