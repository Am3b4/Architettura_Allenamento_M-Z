// Lightweight topic/card metadata helpers for UI pages (zero .md imports).

import { CARDS, topic } from '../../content/topics';
import type { TopicId } from '../engine/grading';
import { href } from './router';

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
