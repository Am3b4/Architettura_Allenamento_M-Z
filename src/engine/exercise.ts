// Exercise model shared by generators (src/generators), the curated bank (content/bank)
// and the UI (PRD §8). Everything here is plain serialisable data: an exercise can be
// stored, regenerated from its id and corrected without functions attached.

import type { TopicId } from './grading';
import type { RegisterOp, UniversalCode } from './registers';
import type { BoolFunction, Figure, FlipFlopType, Fsm, Step } from './types';

export type ExamType = 'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'E6';
export type Difficulty = 1 | 2 | 3;
export type GradingMode = 'auto' | 'partial' | 'self';

/**
 * Answers of a whole exercise, keyed by field id. Composite fields use sub-keys:
 * - 'ieee' field `X`: `X.sign`, `X.exp`, `X.man` (bits) and `X.hex`;
 * - 'truthTable' field `T` with outputs [f, g]: `T.f`, `T.g` = one char per row
 *   ('0' | '1' | '-' | ' ' for not filled), row 0 first.
 * Field ids are unique within the exercise, so parts can refer to each other's answers.
 */
export type Answers = Record<string, string>;

interface FieldBase {
  id: string;
  /** Short label shown next to the input (Markdown inline, e.g. "`b:f`" or "X"). */
  label: string;
}

export type AnswerField =
  /** Fixed-width bit string (Ca2, modulo e segno…): exactly `bits` digits 0/1. */
  | (FieldBase & { kind: 'bits'; bits: number })
  /** Integer in a base; base 10 may be negative. */
  | (FieldBase & { kind: 'integer'; base: 2 | 8 | 10 | 16 })
  /** Real number in base 10: "-18,75", "-1/16", "+inf", "NaN". */
  | (FieldBase & { kind: 'real' })
  /** IEEE 754 half: sign/exponent/mantissa fields or 4 hex digits. */
  | (FieldBase & { kind: 'ieee' })
  /** Boolean expression over `vars` (tolerant syntax, preview with overlines). */
  | (FieldBase & { kind: 'boolExpr'; vars: string[] })
  /** Optional chain of intermediate algebraic simplification steps (E6). */
  | (FieldBase & { kind: 'stepChain'; vars: string[]; startExpr: string; optional?: boolean })
  /** Truth table grid; `allowDc` enables '-' in the outputs. */
  | (FieldBase & { kind: 'truthTable'; vars: string[]; outputs: string[]; allowDc: boolean })
  /** Index list for canonical forms: "Σm(1,3,5)", "ΠM(0,2)", "1, 3, 5". */
  | (FieldBase & { kind: 'indexList' })
  /** Closed choice (e.g. overflow sì/no, "non rappresentabile"). */
  | (FieldBase & { kind: 'choice'; options: { value: string; label: string }[] })
  /** Sequence of input symbols of `width` bits each: "01, 11, 10" (E3 sequenza più breve). */
  | (FieldBase & { kind: 'sequence'; width: number })
  /**
   * Automaton as a transition table with free state names (E1, E3); the first row is the
   * initial state. Sub-keys: `A.model` ('mealy' | 'moore'), `A.n` (rows), `A.<k>.name`,
   * `A.<k>.out` (Moore output), `A.<k>.<symbol>` = next state ("B") or, for Mealy, "B/01".
   */
  | (FieldBase & { kind: 'fsmTable'; inputs: string[]; outputWidth: number })
  /**
   * State encoding of the automaton written in field `fsmField`: one code of `vars.length`
   * bits per state, sub-key `C.<state name>`.
   */
  | (FieldBase & { kind: 'encoding'; fsmField: string; vars: string[] })
  /**
   * Triangular table of state pairs (minimisation of automata): sub-key `T.<a>|<b>` =
   * 'x' (distinguishable) or '=' (equivalent), pairs of `states` with a before b.
   */
  | (FieldBase & { kind: 'triangle'; states: string[] })
  /**
   * Network of multiplexers with `selectWidth` selectors each; the output is the last MUX.
   * `select` = fixed selectors of a single MUX. Sub-keys: `M.n`, `M.<k>.sel` ("a, b"),
   * `M.<k>.d<i>` = 0, 1, a literal or the output of an earlier MUX ("M1", "M1'").
   */
  | (FieldBase & {
      kind: 'muxNet';
      vars: string[];
      selectWidth: number;
      select?: string[];
      maxMux: number;
    })
  /**
   * PLA: products of the AND plane and OR plane. Sub-keys: `P.n`, `P.<k>.and` (product of
   * literals, e.g. "a b'"), `P.<k>.<output>` = '1' if the product is OR-ed into that output.
   */
  | (FieldBase & { kind: 'pla'; inputs: string[]; outputs: string[]; maxProducts: number });

export type FieldKind = AnswerField['kind'];

/**
 * What the automatic correction compares the answers with (PRD F4). Each variant maps to
 * a detector in detect-numbers.ts / detect-bool.ts; `field` values are field ids.
 * Rubric item ids emitted depend on the exercise rubric (see correct.ts).
 */
export type Check =
  /**
   * Generic exact answers (P2 drills: codes, registers, counters…): each field must equal
   * `value`, in the field's normal form (bits as written, integer in base 10, choice value,
   * sequence symbols joined by ','). Typical wrong answers, precomputed by the engines, map
   * to a rubric item; any other wrong answer maps to `errorId` (counted once per differing
   * bit/symbol with `perDiff`), or counts as plain wrong.
   */
  | { kind: 'values'; items: ValueItem[] }
  /**
   * Shift/universal register chain: detects propagated errors from a wrong earlier clock.
   */
  | {
      kind: 'registerChain';
      initial: string;
      ops: {
        field: string;
        op: RegisterOp;
        universal?: { code: UniversalCode; serialIn: 0 | 1; parallel: string };
        value: string;
        typical?: { value: string; itemId: string; note: string }[];
      }[];
    }
  /** Base conversions (rubric 'CONV'): integer/bits fields that must equal `value`. */
  | { kind: 'convert'; items: { field: string; value: number }[] }
  /** Ca2: unsigned and/or two's complement reading of `bits` (rubric E6-ca2 "interpretazione"). */
  | { kind: 'ca2Interpret'; bits: string; unsigned?: string; signed?: string }
  /**
   * Ca2: representation of `value` on `n` bits. `field` is a 'bits' field; `outOfRange`
   * an optional 'choice' field whose value 'yes' means "non rappresentabile".
   */
  | { kind: 'ca2Represent'; value: number; n: number; field: string; outOfRange?: string }
  /**
   * Ca2: a ± b on a.length bits, one 'bits' field per operation. `bFrom` = the field where
   * the student wrote b in an earlier part, so an error there is not counted twice (UAC-COR-7).
   */
  | {
      kind: 'ca2Operation';
      a: string;
      b: string;
      bFrom?: string;
      items: { op: 'add' | 'sub'; field: string }[];
    }
  /** Ca2: overflow of each a ± b; 'choice' fields with values 'yes' / 'no'. */
  | { kind: 'ca2Overflow'; a: string; b: string; items: { op: 'add' | 'sub'; field: string }[] }
  /** IEEE half encoding (E5 "codifica"): each 'ieee' field must encode its value. */
  | { kind: 'halfEncode'; items: { value: number; field: string }[] }
  /** IEEE half decoding (E5 "decodifica"): each 'real' field must equal the decoded value. */
  | { kind: 'halfDecode'; items: { bits: number; field: string }[] }
  /**
   * IEEE half operation (E5 "operazione"/"risultato"): `field` ('ieee') = x op y.
   * `xFrom` / `yFrom` = 'ieee' fields where the student encoded the operands (UAC-COR-7).
   */
  | {
      kind: 'halfOperation';
      items: {
        op: 'add' | 'sub';
        x: number;
        y: number;
        field: string;
        xFrom?: string;
        yFrom?: string;
      }[];
    }
  /** Truth table ('truthTable' field): one function per output name. */
  | {
      kind: 'truthTable';
      field: string;
      functions: Record<string, BoolFunction>;
      charFfAlt?: Record<string, { label: string; f: BoolFunction }[]>;
    }
  /** Minimal SOP / POS ('boolExpr' fields), one per function. */
  | { kind: 'minimalSop'; items: { field: string; f: BoolFunction }[] }
  | { kind: 'minimalPos'; items: { field: string; f: BoolFunction }[] }
  /** Canonical form as index list ('indexList' field). */
  | { kind: 'canonical'; f: BoolFunction; form: 'sop' | 'pos'; field: string }
  /** All-NAND / all-NOR expression ('boolExpr' field). */
  | { kind: 'onlyGates'; f: BoolFunction; op: 'nand' | 'nor'; field: string }
  /**
   * Algebraic simplification result (E6 "semplificazione"): equivalent to `f` and with
   * no more literals than the minimal `form` (or the better of SOP/POS if omitted).
   */
  | {
      kind: 'simplified';
      f: BoolFunction;
      form?: 'sop' | 'pos';
      field: string;
      startExpr?: string;
      stepsField?: string;
    }
  /** Any expression equivalent to `f` (e.g. E4 "espressione di f"). */
  | { kind: 'equivalent'; f: BoolFunction; field: string }
  /** Several 'boolExpr' fields, each equivalent to its function (e.g. PLA outputs Y, Z). */
  | {
      kind: 'equivalentEach';
      items: {
        field: string;
        f: BoolFunction;
        /** Typical wrong functions (same vars) → rubric item and note. */
        typical?: { f: BoolFunction; itemId: string; note: string }[];
      }[];
    }
  /**
   * E3 "sequenza più breve": `field` ('sequence') must lead `fsm` from `from` to `to` with
   * the minimum number of symbols. `initialField` ('bits') = the state after the reset,
   * which must equal `from`.
   */
  | {
      kind: 'shortestSequence';
      fsm: Fsm;
      from: string;
      to: string;
      field: string;
      initialField?: string;
    }
  /**
   * Automaton ('fsmTable' field) by equivalence with `fsm` (UAC-COR-9). `model` = model the
   * statement asks for; `minimal` = missing or redundant states are an error (synthesis);
   * `byName` = states named by their codes, compared cell by cell (analysis, E3).
   */
  | {
      kind: 'automaton';
      field: string;
      fsm: Fsm;
      model?: 'mealy' | 'moore';
      minimal?: boolean;
      byName?: boolean;
    }
  /** E1 "codifica e tabella": encoding + next-state table of the student's automaton. */
  | { kind: 'seqTable'; ref: SeqRef; fsmField: string; encodingField: string; field: string }
  /** E1 excitation table ('truthTable' with pin columns), against the student's table. */
  | {
      kind: 'seqExcitation';
      ref: SeqRef;
      fsmField: string;
      encodingField: string;
      tableField: string;
      field: string;
    }
  /** E1 equations ('boolExpr' per FF pin / output), by simulation of the FFs. */
  | {
      kind: 'seqEquations';
      ref: SeqRef;
      fsmField: string;
      encodingField: string;
      tableField: string;
      excitationField: string;
      items: { field: string; signal: string }[];
    }
  /** Minimisation of `fsm`: triangular table ('triangle') and number of states ('integer'). */
  | { kind: 'fsmMinimize'; fsm: Fsm; tableField: string; countField?: string }
  /** MUX network ('muxNet') realising `f`, simulated; `minMux` = minimum number of MUX. */
  | { kind: 'muxRealization'; field: string; f: BoolFunction; minMux: number }
  /** ROM content ('truthTable' over the address) realising each function. */
  | { kind: 'romRealization'; field: string; functions: Record<string, BoolFunction> }
  /** PLA planes ('pla') realising each function with at most `minProducts` products. */
  | {
      kind: 'plaRealization';
      field: string;
      functions: Record<string, BoolFunction>;
      minProducts: number;
    };

/** One field of a 'values' check. */
export interface ValueItem {
  field: string;
  value: string;
  /** Typical wrong answers (normal form) → rubric item id and an explanatory note. */
  typical?: { value: string; itemId: string; note: string }[];
  /** Rubric item for any other wrong answer. */
  errorId?: string;
  /** Count `errorId` once per differing bit/symbol (same length only; capped by the item max). */
  perDiff?: boolean;
  /** Expected deterministic state transition map for propagated-error sequence grading. */
  nextMap?: Record<string, string>;
}

/**
 * Reference solution of a sequential synthesis, shared by its checks: designed automaton,
 * encoding and flip-flops. Bits are MSB first; state variables are named as in the tables.
 */
export interface SeqRef {
  fsm: Fsm;
  encoding: Record<string, string>;
  stateVars: string[];
  inputs: string[];
  outputs: string[];
  ffTypes: FlipFlopType[];
}

export interface ExercisePart {
  /** Unique within the exercise (e.g. 'a', 'b'). */
  id: string;
  /**
   * Rubric part(s) this exercise part is graded with. Several ids merge those rubric parts
   * (e.g. E5 ['operazione', 'risultato'] for "calcola A+B"). Each rubric part is used by
   * at most one exercise part; the parts used are rescaled to the exercise points.
   */
  rubricPart: string | string[];
  /** Markdown: the question of this part. */
  prompt: string;
  fields: AnswerField[];
  grading: GradingMode;
  /** Required for 'auto' and 'partial'. */
  check?: Check;
  /**
   * Rubric items offered in the self-assessment checklist. Default: all items of the
   * rubric part for 'self', none for 'auto'. For 'partial', the items about the steps.
   */
  selfItems?: string[];
  /** The exam asks for the steps: the checklist offers "solo il risultato" (UAC-COR-8). */
  stepsRequired?: boolean;
  /** Worked solution, step by step (values computed by the engines). */
  solution: Step[];
  /**
   * A model answer in the Answers format (e.g. { 'A.hex': '0x4EC0' }), shown with the
   * solution. Required for 'auto'/'partial' parts: correcting it must give full marks
   * (checked by the generator tests).
   */
  expected?: Answers;
  /** Topics for the "Teoria" button and the statistics. */
  topics: TopicId[];
}

export interface Exercise {
  /** 'gen:<generator>:<difficulty>:<seed>' or 'bank:<id>'. */
  id: string;
  examType: ExamType | null;
  /** Key of RUBRICS in content/rubric.ts (e.g. 'E5', 'E6-ca2', 'CONV'). */
  rubricId: string;
  topics: TopicId[];
  difficulty: Difficulty;
  points: number;
  /** Short title for lists and history. */
  title: string;
  /** Markdown; `b:expr` inline code renders a Boolean expression with overlines. */
  statement: string;
  /** Drawing shown right after the statement (E3/E4 circuit "in figura"). */
  figure?: Figure;
  parts: ExercisePart[];
}
