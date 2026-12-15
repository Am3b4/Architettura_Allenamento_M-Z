// Theory cards and guides the student marked as studied (stored with the other local data).

import { getStore } from './store';

const META_KEY = 'theoryRead';
export const THEORY_READ_EVENT = 'mz:theory-read';

function sanitize(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter((x): x is string => typeof x === 'string' && x.length > 0))];
}

export async function listStudied(): Promise<string[]> {
  try {
    const s = await getStore();
    return sanitize(await s.getMeta(META_KEY));
  } catch {
    return [];
  }
}

/** Marks (or unmarks) a card as studied; returns the updated list. */
export async function setStudied(card: string, studied: boolean): Promise<string[]> {
  const s = await getStore();
  const list = sanitize(await s.getMeta(META_KEY)).filter((c) => c !== card);
  const next = studied ? [...list, card] : list;
  await s.setMeta(META_KEY, next);
  window.dispatchEvent(new CustomEvent(THEORY_READ_EVENT));
  return next;
}
