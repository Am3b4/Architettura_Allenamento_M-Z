// Theory cards (content/theory/*.md): loading, links to sections, text search (UAC-THE-4/5).

import { CARDS, topic } from '../../content/topics';
import type { TopicId } from '../engine/grading';
import { href } from './router';

const FILES = import.meta.glob('../../content/theory/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const MD = new Map(
  Object.entries(FILES).map(([path, md]) => [path.replace(/^.*\//, '').replace(/\.md$/, ''), md]),
);

export function cardMarkdown(id: string): string | undefined {
  return MD.get(id);
}

export function cardTitle(id: string): string {
  return CARDS.find((c) => c.id === id)?.title ?? id;
}

/** Hash link to the theory section of a topic (falls back to the card). */
export function topicHref(id: TopicId): string {
  const t = topic(id);
  if (!t) return href('teoria');
  return href('teoria', t.card, t.anchor);
}

export function topicLabel(id: TopicId): string {
  return topic(id)?.label ?? id;
}

// ---------------------------------------------------------------- search

export interface Section {
  card: string;
  anchor: string | null;
  title: string;
  text: string;
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[`*_>|#]/g, ' ');

let SECTIONS: (Section & { norm: string })[] | null = null;

function sections() {
  if (SECTIONS) return SECTIONS;
  SECTIONS = [];
  for (const [card, md] of MD) {
    let cur: Section = { card, anchor: null, title: cardTitle(card), text: '' };
    const flush = () => {
      if (cur.text.trim() || cur.anchor)
        SECTIONS!.push({ ...cur, norm: normalize(`${cur.title} ${cur.text}`) });
    };
    for (const line of md.split('\n')) {
      const h = /^#{2,4} (.*?)(?:\s*\{#([a-z0-9-]+)\})?\s*$/.exec(line);
      if (h) {
        flush();
        cur = { card, anchor: h[2] ?? null, title: h[1]!, text: '' };
      } else if (!line.startsWith('# ')) {
        cur.text += `${line}\n`;
      }
    }
    flush();
  }
  return SECTIONS;
}

/** Sections containing all the words of the query (accent- and case-insensitive). */
export type SearchHit = Section & { snippet: string; score: number };

export function searchTheory(query: string, limit = 20): SearchHit[] {
  const words = normalize(query)
    .split(/\s+/)
    .filter((w) => w.length > 1);
  if (!words.length) return [];
  const hits: SearchHit[] = [];
  for (const s of sections()) {
    if (!words.every((w) => s.norm.includes(w))) continue;
    const score = words.reduce((n, w) => n + (normalize(s.title).includes(w) ? 10 : 1), 0);
    const plain = s.text
      .replace(/`b:/g, '')
      .replace(/[`*_>|#]/g, '')
      .replace(/\s+/g, ' ');
    const at = Math.max(0, normalize(plain).indexOf(words[0]!));
    const start = Math.max(0, at - 60);
    const snippet = (start > 0 ? '…' : '') + plain.slice(start, start + 160).trim() + '…';
    hits.push({ card: s.card, anchor: s.anchor, title: s.title, text: s.text, snippet, score });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
