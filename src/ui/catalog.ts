// What can be trained: generators + curated bank, filters for the Training page and the
// choice of N exercises without repetitions (UAC-TRN-1/3).

import { BANK_ENTRIES, getBankExercise } from '../../content/bank/lazy';
import { RUBRICS } from '../../content/rubric';
import { topic } from '../../content/topics';
import type { Difficulty, Exercise } from '../engine/exercise';
import type { TopicId } from '../engine/grading';
import { generatedId, GENERATORS, newSeed, parseGeneratedId, regenerate, rng } from '../generators';

type Rng = ReturnType<typeof rng>;

/** Training "types": the exam types (E6 split into Boole / Ca2) plus non-exam drills. */
export const KINDS: { rubricId: string; label: string; exam: string | null }[] = [
  { rubricId: 'E1', label: 'Sintesi sequenziale', exam: 'E1' },
  { rubricId: 'E2', label: 'Sintesi combinatoria da specifica', exam: 'E2' },
  { rubricId: 'E3', label: 'Analisi sequenziale', exam: 'E3' },
  { rubricId: 'E4', label: 'Analisi combinatoria', exam: 'E4' },
  { rubricId: 'E5', label: 'IEEE 754 half-precision', exam: 'E5' },
  { rubricId: 'E6', label: 'Algebra di Boole', exam: 'E6' },
  { rubricId: 'E6-ca2', label: 'Complemento a 2', exam: 'E6' },
  { rubricId: 'CONV', label: 'Conversioni tra basi', exam: null },
  { rubricId: 'FSMMIN', label: 'Minimizzazione di automi', exam: null },
  { rubricId: 'COD', label: 'Codici: parità, ASCII, Hamming', exam: null },
  { rubricId: 'ARIT', label: 'Sommatori e comparatori', exam: null },
  { rubricId: 'REG', label: 'Registri a scorrimento e universale', exam: null },
  { rubricId: 'CNT', label: 'Contatori', exam: null },
  { rubricId: 'BUS', label: 'Interconnessione tra registri', exam: null },
];

interface Source {
  /** Generator id or bank exercise id. */
  key: string;
  rubricId: string;
  topics: TopicId[];
  /** Difficulties available (bank: its own). */
  difficulties: Difficulty[];
  make: (difficulty: Difficulty, used: Set<string>, r: Rng) => Exercise | null;
}

const SOURCES: Source[] = [
  ...GENERATORS.map<Source>((g) => ({
    key: g.id,
    rubricId: g.rubricId,
    topics: g.topics,
    difficulties: [1, 2, 3],
    make: (d, used, r) => {
      for (let i = 0; i < 20; i++) {
        const ex = g.generate(r.int(0, 0xffffffff), d);
        if (!used.has(ex.id)) return ex;
      }
      return null;
    },
  })),
  ...BANK_ENTRIES.map<Source>((b) => ({
    key: b.id,
    rubricId: b.rubricId,
    topics: b.topics,
    difficulties: [b.difficulty],
    make: (_d, used) => (used.has(b.id) ? null : b.get()),
  })),
];

/** Topics that have at least one source, grouped for the selection form. */
export function trainableTopics(): TopicId[] {
  const set = new Set(SOURCES.flatMap((s) => s.topics));
  return [...set].filter((t) => topic(t)).sort((a, b) => a.localeCompare(b));
}

/**
 * Topics to train for a topic (e.g. a weak topic or the theory of an error): the topic
 * itself if it has exercises, otherwise its closest ancestor's trainable sub-topics
 * ('num.ieee754.hex' → 'num.ieee754.*').
 */
export function trainingTopics(id: TopicId): TopicId[] {
  const all = trainableTopics();
  if (all.includes(id)) return [id];
  for (let p = id; p.includes('.');) {
    p = p.slice(0, p.lastIndexOf('.'));
    const found = all.filter((t) => t === p || t.startsWith(`${p}.`));
    if (found.length) return found;
  }
  return [];
}

export interface Selection {
  /** By training type (rubric ids) … */
  kinds?: string[];
  /** … or by topics. */
  topics?: TopicId[];
  difficulty: Difficulty;
  count: number;
}

function matching(sel: Selection): Source[] {
  return SOURCES.filter((s) => {
    if (sel.kinds?.length) return sel.kinds.includes(s.rubricId);
    if (sel.topics?.length) return s.topics.some((t) => sel.topics!.includes(t));
    return true;
  });
}

/** Picks `count` distinct exercises (round-robin over the matching sources). */
export function pickExercises(sel: Selection, seed = newSeed()): Exercise[] {
  const r = rng(seed);
  const sources = r.shuffle(matching(sel));
  const used = new Set<string>();
  const out: Exercise[] = [];
  let misses = 0;
  for (let i = 0; out.length < sel.count && sources.length && misses < sources.length * 3; i++) {
    const s = sources[i % sources.length]!;
    // Bank exercises only at their own difficulty, unless nothing else matches.
    if (
      !s.difficulties.includes(sel.difficulty) &&
      sources.some((x) => x.difficulties.includes(sel.difficulty))
    ) {
      misses++;
      continue;
    }
    const ex = s.make(sel.difficulty, used, r);
    if (!ex) {
      misses++;
      continue;
    }
    used.add(ex.id);
    misses = 0; // count only consecutive misses: generators never run out
    out.push(ex);
  }
  return out;
}

/** Rebuilds an exercise from its id (generated or bank), e.g. from the history. */
export function loadExercise(id: string): Exercise | null {
  if (id.startsWith('gen:')) return regenerate(id);
  return getBankExercise(id) ?? null;
}

/** For a generated `gen:...` id, produces a new variant with a fresh seed. */
export function newVariantId(id: string): string | null {
  const p = parseGeneratedId(id);
  if (!p) return null;
  let next = newSeed();
  if (next === p.seed) next = (next + 1) >>> 0;
  return generatedId(p.gen, p.difficulty, next);
}

export function rubricOf(ex: Exercise) {
  const r = (RUBRICS as Record<string, (typeof RUBRICS)[keyof typeof RUBRICS]>)[ex.rubricId];
  if (!r) throw new Error(`Rubrica ${ex.rubricId} non trovata`);
  return r;
}
