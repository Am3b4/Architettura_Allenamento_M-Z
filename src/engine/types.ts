// Shared types for the domain engines (pure TypeScript, no UI/DOM).
// Conventions used across all engines:
// - Bit strings are MSB first and contain only '0'/'1'.
// - Minterm index i over variables vars[0..n-1]: vars[0] is the MOST significant bit
//   (e.g. vars = [a, b, c], i = 6 = 110 → a=1, b=1, c=0).
// - Implicant patterns are strings over '0' | '1' | '-' in the same variable order ('1-0').
// - User-facing messages (Step.label, Step.note, errors shown on the site) are in Italian.

// ---------------------------------------------------------------- common

/** One solution step shown to the student (e.g. "Esponente con bias" → "10011"). */
export interface Step {
  label: string;
  value: string;
  note?: string;
}

/** Bit string, MSB first, only '0' | '1'. */
export type BitString = string;

/** Result of parsing user input: either a value or an Italian error message. */
export type ParseResult<T> =
  { ok: true; value: T } | { ok: false; error: string; position?: number };

// ---------------------------------------------------------------- numbers

/** Integer encodings on a fixed number of bits. */
export type IntEncoding = 'unsigned' | 'signMagnitude' | 'onesComplement' | 'twosComplement';

/** Result of a fixed-width binary addition/subtraction. */
export interface FixedAddResult {
  bits: BitString;
  /** Carry out of the MSB (raw adder carry). */
  carryOut: 0 | 1;
  /** Overflow for the encoding used (two's complement: operands same sign, result different). */
  overflow: boolean;
  /** Value of `bits` interpreted in the encoding used. */
  value: number;
  steps: Step[];
}

// ---------------------------------------------------------------- ieee754 (half precision)

export type HalfClass = 'zero' | 'subnormal' | 'normal' | 'infinity' | 'nan';

export type RoundingMode = 'nearestEven' | 'truncate';

export interface HalfFields {
  sign: 0 | 1;
  /** 5 bits, biased (bias 15). */
  exponent: BitString;
  /** 10 bits, without the hidden bit. */
  mantissa: BitString;
}

export interface HalfValue {
  /** Raw 16-bit pattern, 0..0xFFFF. */
  bits: number;
  /** Uppercase, 4 digits, prefixed: '0x4FC0'. */
  hex: string;
  fields: HalfFields;
  /** Exact value represented by `bits` (±Infinity, NaN allowed). */
  value: number;
  class: HalfClass;
}

export interface HalfEncoding extends HalfValue {
  /** True if the input value was not exactly representable and had to be rounded. */
  inexact: boolean;
  steps: Step[];
}

export interface HalfOperation {
  op: 'add' | 'sub';
  x: HalfValue;
  y: HalfValue;
  result: HalfEncoding;
  steps: Step[];
}

// ---------------------------------------------------------------- bool

export type NaryOp = 'and' | 'or' | 'xor' | 'xnor' | 'nand' | 'nor';

export type BoolExpr =
  | { kind: 'const'; value: 0 | 1 }
  | { kind: 'var'; name: string }
  | { kind: 'not'; arg: BoolExpr }
  | { kind: NaryOp; args: BoolExpr[] };

/** Output value of a truth-table row: 0, 1 or don't care. */
export type Tri = 0 | 1 | '-';

export interface TruthTable {
  /** vars[0] is the MSB of the row index. */
  vars: string[];
  /** values[i] = output for row i; length 2^vars.length. */
  values: Tri[];
}

/** A (possibly incompletely specified) Boolean function by minterm indices. */
export interface BoolFunction {
  vars: string[];
  /** Minterms where f = 1. */
  on: number[];
  /** Don't-care minterms. */
  dc: number[];
}

/** Two-level cost: compare first by terms, then by literals. */
export interface Cost {
  terms: number;
  literals: number;
}

/** Product term (SOP) or sum term (POS) as a pattern over '0' | '1' | '-'. */
export type Pattern = string;

// ---------------------------------------------------------------- circuit

export type GateType = 'and' | 'or' | 'not' | 'buf' | 'nand' | 'nor' | 'xor' | 'xnor';

export type FlipFlopType = 'D' | 'JK' | 'T' | 'SR';

/**
 * Signals are referenced by name. The names '0' and '1' are constant signals.
 * Every signal is driven by exactly one source: a primary input, a component output
 * or a flip-flop Q / Q' output.
 */
export type Component =
  | { kind: 'gate'; id: string; type: GateType; inputs: string[]; output: string }
  | {
      kind: 'mux';
      id: string;
      /** Selector signals, MSB first. */
      select: string[];
      /** 2^select.length data inputs, data[i] chosen when select = i. */
      data: string[];
      output: string;
    }
  | {
      kind: 'pla';
      id: string;
      inputs: string[];
      /** One pattern per product term over `inputs` ('1-0'). */
      andPlane: Pattern[];
      /** orPlane[k] = indices of the product terms OR-ed into outputs[k]. */
      orPlane: number[][];
      outputs: string[];
    }
  | {
      kind: 'rom';
      id: string;
      /** Address signals, MSB first. */
      address: string[];
      /** 2^address.length words, each BitString of length outputs.length (MSB = outputs[0]). */
      words: BitString[];
      outputs: string[];
    }
  | {
      kind: 'ff';
      id: string;
      type: FlipFlopType;
      /** Excitation inputs by pin name: { D } | { J, K } | { T } | { S, R }. */
      inputs: Record<string, string>;
      q: string;
      qn?: string;
      /**
       * Value after the global reset: 'reset' → 0 (FF "con reset"), 'set' → 1 (FF "con set").
       * Default 'reset'.
       */
      init?: 'reset' | 'set';
    };

export interface Netlist {
  inputs: string[];
  outputs: string[];
  components: Component[];
}

// ---------------------------------------------------------------- fsm

interface FsmBase {
  states: string[];
  /** Input symbols as bit strings over the input variables, e.g. ['0','1'] or ['00','01','10','11']. */
  inputs: string[];
  initial?: string;
  /** next[state][input] = next state. */
  next: Record<string, Record<string, string>>;
}

export interface MealyFsm extends FsmBase {
  kind: 'mealy';
  /** output[state][input] = output bit string. */
  output: Record<string, Record<string, string>>;
}

export interface MooreFsm extends FsmBase {
  kind: 'moore';
  /** output[state] = output bit string. */
  output: Record<string, string>;
}

export type Fsm = MealyFsm | MooreFsm;
