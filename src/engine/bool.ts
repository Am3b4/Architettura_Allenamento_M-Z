// Boolean expressions: parsing, printing, evaluation, equivalence, canonical forms,
// two-level forms and NAND/NOR-only conversion. Pure TypeScript, no UI/DOM.
// Conventions: see types.ts (vars[0] is the MSB of the minterm index).

import type {
  BoolExpr,
  BoolFunction,
  Cost,
  NaryOp,
  ParseResult,
  Pattern,
  Tri,
  TruthTable,
} from './types';

// ---------------------------------------------------------------- constructors

const C0: BoolExpr = { kind: 'const', value: 0 };
const C1: BoolExpr = { kind: 'const', value: 1 };

const mkVar = (name: string): BoolExpr => ({ kind: 'var', name });
const mkNot = (arg: BoolExpr): BoolExpr => ({ kind: 'not', arg });

/** n-ary and/or with flattening of nested same-op children and collapse of 0/1 arguments. */
function mkAssoc(op: 'and' | 'or', args: BoolExpr[]): BoolExpr {
  const flat: BoolExpr[] = [];
  for (const a of args) {
    if (a.kind === op) flat.push(...a.args);
    else flat.push(a);
  }
  if (flat.length === 0) return op === 'and' ? C1 : C0;
  if (flat.length === 1) return flat[0]!;
  return { kind: op, args: flat };
}

// ---------------------------------------------------------------- parser

const MAX_EXPR_LEN = 65536;
const MAX_INDEX_LEN = 2048;
const MAX_DEPTH = 128;
const MAX_VARS = 12;
const MAX_XOR_ARITY = 8;

const FUNC_RE = /(nand|xnor|nor|xor|and|not|or)\s*\(/iy;

class ParseError extends Error {
  constructor(
    message: string,
    public position: number,
  ) {
    super(message);
  }
}

class Parser {
  pos = 0;
  private depth = 0;
  constructor(private src: string) {}

  private enter(): void {
    if (++this.depth > MAX_DEPTH) {
      throw new ParseError('Espressione troppo annidata.', this.pos);
    }
  }
  private leave(): void {
    this.depth--;
  }

  private skipWs(): void {
    while (this.pos < this.src.length && /\s/.test(this.src[this.pos]!)) this.pos++;
  }
  private peek(): string {
    this.skipWs();
    return this.pos < this.src.length ? this.src[this.pos]! : '';
  }

  parseAll(): BoolExpr {
    if (this.peek() === '') throw new ParseError('Espressione vuota.', 0);
    const e = this.parseOr();
    const ch = this.peek();
    if (ch !== '') {
      if (ch === ')' || ch === ']') {
        throw new ParseError(`Parentesi '${ch}' chiusa senza apertura.`, this.pos);
      }
      throw new ParseError(`Carattere inatteso '${ch}'.`, this.pos);
    }
    return e;
  }

  private parseOr(): BoolExpr {
    const items = [this.parseXor()];
    for (;;) {
      const ch = this.peek();
      if (ch === '+' || ch === '|' || ch === '∨') {
        this.pos++;
        if (ch === '|' && this.src[this.pos] === '|') this.pos++;
        items.push(this.parseXor());
      } else break;
    }
    return items.length === 1 ? items[0]! : mkAssoc('or', items);
  }

  private parseXor(): BoolExpr {
    let acc = this.parseAnd();
    for (;;) {
      const ch = this.peek();
      if (ch === '^' || ch === '⊕') {
        this.pos++;
        const rhs = this.parseAnd();
        acc =
          acc.kind === 'xor'
            ? { kind: 'xor', args: [...acc.args, rhs] }
            : { kind: 'xor', args: [acc, rhs] };
      } else if (ch === '⊙') {
        this.pos++;
        acc = { kind: 'xnor', args: [acc, this.parseAnd()] };
      } else break;
    }
    return acc;
  }

  private startsOperand(ch: string): boolean {
    return /[A-Za-z0-9([!~¬]/.test(ch);
  }

  private parseAnd(): BoolExpr {
    const items = [this.parseUnary()];
    for (;;) {
      const ch = this.peek();
      if (ch === '*' || ch === '·' || ch === '&' || ch === '∧') {
        this.pos++;
        if (ch === '&' && this.src[this.pos] === '&') this.pos++;
        items.push(this.parseUnary());
      } else if (ch !== '' && this.startsOperand(ch)) {
        items.push(this.parseUnary());
      } else break;
    }
    return items.length === 1 ? items[0]! : mkAssoc('and', items);
  }

  private parseUnary(): BoolExpr {
    const ch = this.peek();
    if (ch === '!' || ch === '~' || ch === '¬') {
      this.pos++;
      this.enter();
      try {
        return mkNot(this.parseUnary());
      } finally {
        this.leave();
      }
    }
    let e = this.parsePrimary();
    let post = 0;
    for (;;) {
      const c = this.peek();
      if (c === "'" || c === '’') {
        if (++post > 8 || this.depth + post > MAX_DEPTH) {
          throw new ParseError('Troppe negazioni consecutive.', this.pos);
        }
        this.pos++;
        e = mkNot(e);
      } else break;
    }
    return e;
  }

  private parsePrimary(): BoolExpr {
    const ch = this.peek();
    const start = this.pos;
    if (ch === '') throw new ParseError('Espressione incompleta: manca un operando.', this.pos);
    if (ch === '(' || ch === '[') {
      this.pos++;
      this.enter();
      let e: BoolExpr;
      try {
        e = this.parseOr();
      } finally {
        this.leave();
      }
      const close = this.peek();
      const want = ch === '(' ? ')' : ']';
      if (close === '') throw new ParseError(`Parentesi '${ch}' non chiusa.`, start);
      if (close !== want) {
        throw new ParseError(
          `Parentesi '${ch}' chiusa con '${close}' invece di '${want}'.`,
          this.pos,
        );
      }
      this.pos++;
      return e;
    }
    if (/[A-Za-z]/.test(ch)) {
      FUNC_RE.lastIndex = this.pos;
      const m = FUNC_RE.exec(this.src);
      if (m) return this.parseFunc(m[1]!.toLowerCase(), m[0].length);
      this.pos++;
      let name = ch;
      while (this.pos < this.src.length && /[0-9]/.test(this.src[this.pos]!))
        name += this.src[this.pos++];
      return mkVar(name);
    }
    if (/[0-9]/.test(ch)) {
      let digits = '';
      while (this.pos < this.src.length && /[0-9]/.test(this.src[this.pos]!))
        digits += this.src[this.pos++];
      if (digits === '0') return C0;
      if (digits === '1') return C1;
      throw new ParseError(`Costante '${digits}' non valida: sono ammessi solo 0 e 1.`, start);
    }
    if (ch === ')' || ch === ']') {
      throw new ParseError(`Atteso un operando prima di '${ch}'.`, this.pos);
    }
    if ('+|∨*·&∧^⊕⊙'.includes(ch)) {
      throw new ParseError(`Atteso un operando prima dell'operatore '${ch}'.`, this.pos);
    }
    throw new ParseError(`Carattere non riconosciuto '${ch}'.`, this.pos);
  }

  private parseFunc(name: string, consumed: number): BoolExpr {
    const start = this.pos;
    this.pos += consumed;
    this.enter();
    try {
      const args: BoolExpr[] = [];
      if (this.peek() === ')') {
        throw new ParseError(`${name.toUpperCase()}( ) richiede almeno un argomento.`, this.pos);
      }
      for (;;) {
        args.push(this.parseOr());
        const ch = this.peek();
        if (ch === ',' || ch === ';') {
          this.pos++;
        } else if (ch === ')') {
          this.pos++;
          break;
        } else if (ch === '') {
          throw new ParseError(`Parentesi di ${name.toUpperCase()}( non chiusa.`, start);
        } else {
          throw new ParseError(`Atteso ',' o ')' ma trovato '${ch}'.`, this.pos);
        }
      }
      const op = name as NaryOp | 'not';
      switch (op) {
        case 'not':
          if (args.length !== 1) throw new ParseError('NOT richiede un solo argomento.', start);
          return mkNot(args[0]!);
        case 'and':
        case 'or':
          return mkAssoc(op, args);
        case 'xor':
          return args.length === 1 ? args[0]! : { kind: 'xor', args };
        case 'xnor':
          return args.length === 1 ? mkNot(args[0]!) : { kind: 'xnor', args };
        default:
          return { kind: op, args };
      }
    } finally {
      this.leave();
    }
  }
}

/** Parse a Boolean expression written in the tolerant syntax of the site. */
export function parseBool(src: string): ParseResult<BoolExpr> {
  if (src.length > MAX_EXPR_LEN) {
    return {
      ok: false,
      error: `Espressione troppo lunga (massimo ${MAX_EXPR_LEN} caratteri).`,
      position: MAX_EXPR_LEN,
    };
  }
  try {
    return { ok: true, value: new Parser(src).parseAll() };
  } catch (err) {
    if (err instanceof ParseError) return { ok: false, error: err.message, position: err.position };
    throw err;
  }
}

// ---------------------------------------------------------------- variables / evaluation

function varKey(name: string): [number, number, number] {
  const m = /^([A-Za-z])(\d*)$/.exec(name);
  if (!m) return [Number.MAX_SAFE_INTEGER, 0, 0];
  const letter = m[1]!;
  return [
    letter.toLowerCase().charCodeAt(0),
    letter === letter.toUpperCase() ? 0 : 1,
    m[2] === '' ? -1 : Number(m[2]),
  ];
}

/** Variable order: letter (case-insensitive), uppercase first, then numeric suffix. */
export function compareVars(a: string, b: string): number {
  const ka = varKey(a);
  const kb = varKey(b);
  for (let i = 0; i < 3; i++) if (ka[i] !== kb[i]) return ka[i]! - kb[i]!;
  return a < b ? -1 : a > b ? 1 : 0;
}

function collectVars(e: BoolExpr, acc: Set<string>): void {
  if (e.kind === 'var') acc.add(e.name);
  else if (e.kind === 'not') collectVars(e.arg, acc);
  else if (e.kind !== 'const') for (const a of e.args) collectVars(a, acc);
}

/** Sorted distinct variables of an expression. */
export function variables(e: BoolExpr): string[] {
  const s = new Set<string>();
  collectVars(e, s);
  return [...s].sort(compareVars);
}

export function evaluate(e: BoolExpr, env: Record<string, 0 | 1>): 0 | 1 {
  switch (e.kind) {
    case 'const':
      return e.value;
    case 'var': {
      const v = env[e.name];
      if (v === undefined) throw new Error(`Variabile '${e.name}' senza valore.`);
      return v;
    }
    case 'not':
      return evaluate(e.arg, env) ? 0 : 1;
    case 'and':
      return e.args.every((a) => evaluate(a, env)) ? 1 : 0;
    case 'or':
      return e.args.some((a) => evaluate(a, env)) ? 1 : 0;
    case 'nand':
      return e.args.every((a) => evaluate(a, env)) ? 0 : 1;
    case 'nor':
      return e.args.some((a) => evaluate(a, env)) ? 0 : 1;
    case 'xor':
    case 'xnor': {
      let p = 0;
      for (const a of e.args) p ^= evaluate(a, env);
      return (e.kind === 'xor' ? p : 1 - p) as 0 | 1;
    }
  }
}

function envOf(vars: string[], index: number): Record<string, 0 | 1> {
  const env: Record<string, 0 | 1> = {};
  const n = vars.length;
  for (let i = 0; i < n; i++) env[vars[i]!] = ((index >> (n - 1 - i)) & 1) as 0 | 1;
  return env;
}

function checkVarCount(n: number): void {
  if (n > MAX_VARS) {
    throw new RangeError(`Troppe variabili booleane (massimo ${MAX_VARS}).`);
  }
}

export function truthTable(e: BoolExpr, vars?: string[]): TruthTable {
  const vs = vars ?? variables(e);
  checkVarCount(vs.length);
  const values: Tri[] = [];
  for (let i = 0; i < 1 << vs.length; i++) values.push(evaluate(e, envOf(vs, i)));
  return { vars: vs, values };
}

function sortedUnion(...lists: string[][]): string[] {
  return [...new Set(lists.flat())].sort(compareVars);
}

// ---------------------------------------------------------------- equivalence

export function equivalent(
  a: BoolExpr,
  b: BoolExpr,
  opts?: { vars?: string[]; dc?: number[] },
): { equivalent: boolean; vars: string[]; differences: number[] } {
  const vars = opts?.vars ?? sortedUnion(variables(a), variables(b));
  checkVarCount(vars.length);
  const dc = new Set(opts?.dc ?? []);
  const differences: number[] = [];
  for (let i = 0; i < 1 << vars.length; i++) {
    if (dc.has(i)) continue;
    const env = envOf(vars, i);
    if (evaluate(a, env) !== evaluate(b, env)) differences.push(i);
  }
  return { equivalent: differences.length === 0, vars, differences };
}

/**
 * Compare an expression with a function on the don't-care-free minterms.
 * If the expression uses variables missing from f.vars, minterms refer to the sorted union.
 */
export function matchesFunction(
  e: BoolExpr,
  f: BoolFunction,
): { equivalent: boolean; differences: number[] } {
  const extra = variables(e).filter((v) => !f.vars.includes(v));
  const vars = extra.length ? sortedUnion(f.vars, extra) : f.vars;
  checkVarCount(vars.length);
  const on = new Set(f.on);
  const dc = new Set(f.dc);
  const differences: number[] = [];
  for (let i = 0; i < 1 << vars.length; i++) {
    const env = envOf(vars, i);
    let fi = 0;
    for (let k = 0; k < f.vars.length; k++) fi = (fi << 1) | env[f.vars[k]!]!;
    if (dc.has(fi)) continue;
    const want = on.has(fi) ? 1 : 0;
    if (evaluate(e, env) !== want) differences.push(i);
  }
  return { equivalent: differences.length === 0, differences };
}

// ---------------------------------------------------------------- functions / canonical forms

export function functionFromTable(t: TruthTable): BoolFunction {
  const on: number[] = [];
  const dc: number[] = [];
  t.values.forEach((v, i) => {
    if (v === 1) on.push(i);
    else if (v === '-') dc.push(i);
  });
  return { vars: [...t.vars], on, dc };
}

export function functionFromExpr(e: BoolExpr, vars?: string[]): BoolFunction {
  return functionFromTable(truthTable(e, vars));
}

const literal = (vars: string[], k: number, positive: boolean): BoolExpr =>
  positive ? mkVar(vars[k]!) : mkNot(mkVar(vars[k]!));

export function canonical(f: BoolFunction): {
  minterms: number[];
  maxterms: number[];
  dc: number[];
  sop: BoolExpr;
  pos: BoolExpr;
  sopText: string;
  posText: string;
} {
  const n = f.vars.length;
  checkVarCount(n);
  const dcSet = new Set(f.dc);
  const onSet = new Set(f.on.filter((i) => !dcSet.has(i)));
  const minterms = [...onSet].sort((a, b) => a - b);
  const dc = [...dcSet].sort((a, b) => a - b);
  const maxterms: number[] = [];
  for (let i = 0; i < 1 << n; i++) if (!onSet.has(i) && !dcSet.has(i)) maxterms.push(i);
  const bit = (i: number, k: number) => (i >> (n - 1 - k)) & 1;
  const sop = mkAssoc(
    'or',
    minterms.map((m) =>
      mkAssoc(
        'and',
        f.vars.map((_, k) => literal(f.vars, k, bit(m, k) === 1)),
      ),
    ),
  );
  const pos = mkAssoc(
    'and',
    maxterms.map((m) =>
      mkAssoc(
        'or',
        f.vars.map((_, k) => literal(f.vars, k, bit(m, k) === 0)),
      ),
    ),
  );
  const dcText = dc.length ? ` + d(${dc.join(',')})` : '';
  return {
    minterms,
    maxterms,
    dc,
    sop,
    pos,
    sopText: `Σm(${minterms.join(',')})${dcText}`,
    posText: `ΠM(${maxterms.join(',')})${dcText}`,
  };
}

function parseNumList(s: string): number[] | null {
  const parts = s.split(/[\s,;]+/).filter((p) => p !== '');
  const out: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null;
    out.push(Number(p));
  }
  return out;
}

const uniqSorted = (xs: number[]): number[] => [...new Set(xs)].sort((a, b) => a - b);

/** Parse Σm(1,3,5), m(1,3), ΠM(0,2), "1, 3, 5", optionally followed by "+ d(...)". */
export function parseIndexList(
  src: string,
): ParseResult<{ kind: 'sop' | 'pos' | 'unknown'; indices: number[]; dc: number[] }> {
  const fail = (error: string) => ({ ok: false as const, error });
  if (src.length > MAX_INDEX_LEN) return fail('Elenco troppo lungo.');
  let main = src.trim();
  if (main === '') return fail('Elenco vuoto.');
  let dc: number[] = [];
  const plus = main.indexOf('+');
  if (plus >= 0) {
    const rhs = main.slice(plus + 1).trim();
    const dcMatch = /^dc?\s*\(([^()]*)\)$/i.exec(rhs);
    if (!dcMatch) {
      return fail("Elenco dei don't care non valido: usa numeri separati da virgole.");
    }
    const list = parseNumList(dcMatch[1]!);
    if (!list) return fail("Elenco dei don't care non valido: usa numeri separati da virgole.");
    dc = list;
    main = main.slice(0, plus).trim();
  }
  let kind: 'sop' | 'pos' | 'unknown' = 'unknown';
  let body = main;
  const open = main.indexOf('(');
  if (open >= 0 && main.endsWith(')') && main.indexOf('(', open + 1) < 0) {
    const head = main.slice(0, open).trim();
    const inner = main.slice(open + 1, -1);
    const hm = /^(?:(Σ|sum|sigma|Π|prod|pi|P)(?:\s+([mM]))?|([mM]))$/i.exec(head);
    const hmTight = /^(Σ|sum|sigma|Π|prod|pi|P)([mM])$/i.exec(head);
    const matched = hm ?? hmTight;
    if (head !== '' && !matched) {
      return fail('Formato non riconosciuto: scrivi ad esempio Σm(1,3,5), ΠM(0,2) oppure 1, 3, 5.');
    }
    const rawPrefix = matched ? (matched[1] ?? undefined) : undefined;
    const rawLetter = matched ? (matched[2] ?? matched[3] ?? undefined) : undefined;
    const prefix = rawPrefix?.toLowerCase();
    const fromPrefix =
      prefix === undefined
        ? undefined
        : prefix === 'σ' || prefix === 'sum' || prefix === 'sigma'
          ? 'sop'
          : 'pos';
    const fromLetter = rawLetter === undefined ? undefined : rawLetter === 'm' ? 'sop' : 'pos';
    if (fromPrefix && fromLetter && fromPrefix !== fromLetter) {
      return fail('Notazione incoerente: Σ si usa con m(…), Π con M(…).');
    }
    kind = fromPrefix ?? fromLetter ?? 'unknown';
    body = inner;
  } else if (!/^[\d\s,;]+$/.test(main)) {
    return fail('Formato non riconosciuto: scrivi ad esempio Σm(1,3,5), ΠM(0,2) oppure 1, 3, 5.');
  }
  const indices = parseNumList(body);
  if (!indices) return fail('Elenco non valido: usa numeri interi separati da virgole.');
  return { ok: true, value: { kind, indices: uniqSorted(indices), dc: uniqSorted(dc) } };
}

// ---------------------------------------------------------------- printing

// precedence: or 1, xor/xnor 2, and 3, atoms 4
function fmt(e: BoolExpr): string {
  switch (e.kind) {
    case 'const':
      return String(e.value);
    case 'var':
      return e.name;
    case 'not':
      return `${fmtAtom(e.arg)}'`;
    case 'nand':
      return e.args.length === 1 ? `NAND(${fmt(e.args[0]!)})` : `(${fmtAnd(e.args)})'`;
    case 'nor':
      return e.args.length === 1 ? `NOR(${fmt(e.args[0]!)})` : `(${fmtOr(e.args)})'`;
    case 'and':
      return fmtAnd(e.args);
    case 'or':
      return fmtOr(e.args);
    case 'xor':
      return e.args
        .map((a) => (a.kind === 'or' || a.kind === 'xnor' ? `(${fmt(a)})` : fmt(a)))
        .join(' ^ ');
    case 'xnor':
      return `XNOR(${e.args.map(fmt).join(', ')})`;
  }
}

function isAtom(e: BoolExpr): boolean {
  return (
    e.kind === 'const' ||
    e.kind === 'var' ||
    e.kind === 'not' ||
    e.kind === 'nand' ||
    e.kind === 'nor' ||
    e.kind === 'xnor'
  );
}
function fmtAtom(e: BoolExpr): string {
  return isAtom(e) ? fmt(e) : `(${fmt(e)})`;
}
function fmtAnd(args: BoolExpr[]): string {
  let out = '';
  args.forEach((a, i) => {
    const s = isAtom(a) || a.kind === 'and' ? fmt(a) : `(${fmt(a)})`;
    if (i > 0 && /^(?:[0-9]|NAND\(|NOR\(|XNOR\()/.test(s)) out += '*';
    out += s;
  });
  return out;
}
function fmtOr(args: BoolExpr[]): string {
  return args
    .map((a) =>
      a.kind === 'or' || a.kind === 'and' || isAtom(a) || a.kind === 'xor' ? fmt(a) : `(${fmt(a)})`,
    )
    .join(' + ');
}

/** ASCII text with postfix ' and minimal parentheses, e.g. "a'b + ab'". */
export function formatBool(e: BoolExpr): string {
  return fmt(e);
}

export type DisplayNode = string | { over: DisplayNode[] };

function norm(list: DisplayNode[]): DisplayNode[] {
  const out: DisplayNode[] = [];
  for (const n of list) {
    const last = out[out.length - 1];
    if (typeof n === 'string' && typeof last === 'string') out[out.length - 1] = last + n;
    else if (typeof n === 'string' && n === '') continue;
    else out.push(n);
  }
  return out;
}
function join(parts: DisplayNode[][], sep: string): DisplayNode[] {
  const out: DisplayNode[] = [];
  parts.forEach((p, i) => {
    if (i > 0) out.push(sep);
    out.push(...p);
  });
  return norm(out);
}
const dAtom = (e: BoolExpr): boolean => isAtom(e);
function dGroup(e: BoolExpr): DisplayNode[] {
  return dAtom(e) ? disp(e) : norm(['(', ...disp(e), ')']);
}
function dAnd(args: BoolExpr[]): DisplayNode[] {
  const parts = args.map((a) => (a.kind === 'and' || dAtom(a) ? disp(a) : dGroup(a)));
  const out: DisplayNode[] = [];
  parts.forEach((p, i) => {
    if (i > 0 && typeof p[0] === 'string' && /^[0-9]/.test(p[0])) out.push('·');
    out.push(...p);
  });
  return norm(out);
}
function dOr(args: BoolExpr[]): DisplayNode[] {
  return join(
    args.map((a) =>
      a.kind === 'xor' || a.kind === 'and' || a.kind === 'or' || dAtom(a) ? disp(a) : dGroup(a),
    ),
    ' + ',
  );
}
function dXor(args: BoolExpr[]): DisplayNode[] {
  return join(
    args.map((a) => (a.kind === 'or' || a.kind === 'xnor' ? dGroup2(a) : disp(a))),
    ' ⊕ ',
  );
}
function dGroup2(e: BoolExpr): DisplayNode[] {
  return norm(['(', ...disp(e), ')']);
}
function disp(e: BoolExpr): DisplayNode[] {
  switch (e.kind) {
    case 'const':
      return [String(e.value)];
    case 'var':
      return [e.name];
    case 'not':
      return [{ over: disp(e.arg) }];
    case 'nand':
      return [{ over: e.args.length === 1 ? disp(e.args[0]!) : dAnd(e.args) }];
    case 'nor':
      return [{ over: e.args.length === 1 ? disp(e.args[0]!) : dOr(e.args) }];
    case 'and':
      return dAnd(e.args);
    case 'or':
      return dOr(e.args);
    case 'xor':
      return dXor(e.args);
    case 'xnor':
      return [{ over: dXor(e.args) }];
  }
}

/** Tree for rendering with an overline: a' → [{over:['a']}], NAND(a,b) → [{over:['ab']}]. */
export function toDisplay(e: BoolExpr): DisplayNode[] {
  return norm(disp(e));
}

// ---------------------------------------------------------------- two-level forms

interface Lit {
  name: string;
  neg: boolean;
}

function litOf(e: BoolExpr): Lit | null {
  if (e.kind === 'var') return { name: e.name, neg: false };
  const inner =
    e.kind === 'not'
      ? e.arg
      : (e.kind === 'nand' || e.kind === 'nor') && e.args.length === 1
        ? e.args[0]
        : null;
  if (inner && inner.kind === 'var') return { name: inner.name, neg: true };
  return null;
}

function litList(e: BoolExpr, op: 'and' | 'or'): Lit[] | null {
  const l = litOf(e);
  if (l) return [l];
  if (e.kind !== op) return null;
  const out: Lit[] = [];
  for (const a of e.args) {
    const la = litOf(a);
    if (!la) return null;
    out.push(la);
  }
  return out;
}

/** Terms of a two-level form (SOP: products, POS: sums), or null if e is not in that form. */
function formTerms(e: BoolExpr, form: 'sop' | 'pos'): Lit[][] | null {
  const outer = form === 'sop' ? 'or' : 'and';
  const inner = form === 'sop' ? 'and' : 'or';
  if (e.kind === 'const') return (e.value === 1) === (form === 'sop') ? [[]] : [];
  const items = e.kind === outer ? e.args : [e];
  const out: Lit[][] = [];
  for (const it of items) {
    const l = litList(it, inner);
    if (!l) return null;
    out.push(l);
  }
  return out;
}

export function isSop(e: BoolExpr): boolean {
  return formTerms(e, 'sop') !== null;
}
export function isPos(e: BoolExpr): boolean {
  return formTerms(e, 'pos') !== null;
}

/**
 * Patterns of a two-level form over `vars`. POS convention: each pattern is the cube of
 * zeros of the clause ('10-' on a,b,c = (a' + b)). Returns null if e is not in the form,
 * uses a variable outside `vars`, or a term is contradictory/tautological.
 */
export function toPatterns(e: BoolExpr, vars: string[], form: 'sop' | 'pos'): Pattern[] | null {
  const terms = formTerms(e, form);
  if (!terms) return null;
  const out: Pattern[] = [];
  for (const t of terms) {
    const chars = vars.map(() => '-');
    for (const l of t) {
      const k = vars.indexOf(l.name);
      if (k < 0) return null;
      const ch = form === 'sop' ? (l.neg ? '0' : '1') : l.neg ? '1' : '0';
      if (chars[k] !== '-' && chars[k] !== ch) return null;
      chars[k] = ch;
    }
    out.push(chars.join(''));
  }
  return out;
}

export function fromPatterns(patterns: Pattern[], vars: string[], form: 'sop' | 'pos'): BoolExpr {
  const lits = (p: Pattern): BoolExpr[] => {
    const out: BoolExpr[] = [];
    for (let k = 0; k < vars.length; k++) {
      if (p[k] === '-') continue;
      const positive = form === 'sop' ? p[k] === '1' : p[k] === '0';
      out.push(literal(vars, k, positive));
    }
    return out;
  };
  const inner = form === 'sop' ? 'and' : 'or';
  const outer = form === 'sop' ? 'or' : 'and';
  return mkAssoc(
    outer,
    patterns.map((p) => mkAssoc(inner, lits(p))),
  );
}

function occurrences(e: BoolExpr): number {
  if (e.kind === 'var') return 1;
  if (e.kind === 'const') return 0;
  if (e.kind === 'not') return occurrences(e.arg);
  return e.args.reduce((s, a) => s + occurrences(a), 0);
}

/** Cost of e read as a two-level form, or null if it is not in that form. */
export function costForm(e: BoolExpr, form: 'sop' | 'pos'): Cost | null {
  const t = formTerms(e, form);
  if (!t) return null;
  return { terms: t.length, literals: t.reduce((s, x) => s + x.length, 0) };
}

/** Cost: terms of the outer level of the SOP (else POS) reading; literals = variable occurrences. */
export function cost(e: BoolExpr): Cost {
  const form = costForm(e, 'sop') ?? costForm(e, 'pos');
  if (form) return form;
  const terms = e.kind === 'or' || e.kind === 'and' ? e.args.length : 1;
  return { terms, literals: occurrences(e) };
}

// ---------------------------------------------------------------- NAND/NOR only

const OP_NAMES: Record<string, string> = {
  not: 'NOT (negazione semplice: usa NAND(a,a) / NOR(a,a))',
  and: 'AND',
  or: 'OR',
  xor: 'XOR',
  xnor: 'XNOR',
  nand: 'NAND',
  nor: 'NOR',
};

/** Only variables, constants and NAND (resp. NOR) gates are allowed. */
export function checkOnly(e: BoolExpr, op: 'nand' | 'nor'): { ok: boolean; offending: string[] } {
  const bad = new Set<string>();
  const inner = op === 'nand' ? 'and' : 'or';
  const walk = (x: BoolExpr): void => {
    switch (x.kind) {
      case 'const':
      case 'var':
        return;
      case 'not':
        if (x.arg.kind === inner) {
          x.arg.args.forEach(walk);
        } else {
          bad.add(OP_NAMES.not!);
          walk(x.arg);
        }
        return;
      default:
        if (x.kind !== op) bad.add(OP_NAMES[x.kind]!);
        x.args.forEach(walk);
    }
  };
  walk(e);
  return { ok: bad.size === 0, offending: [...bad] };
}

/** Replace xor/xnor with and/or/not, recursively (binary fold). */
function expandXor(e: BoolExpr): BoolExpr {
  switch (e.kind) {
    case 'const':
    case 'var':
      return e;
    case 'not':
      return mkNot(expandXor(e.arg));
    case 'xor':
    case 'xnor': {
      if (e.args.length > MAX_XOR_ARITY) {
        throw new RangeError(
          `Troppi operandi in ${e.kind.toUpperCase()} (massimo ${MAX_XOR_ARITY}).`,
        );
      }
      const args = e.args.map(expandXor);
      let acc = args[0]!;
      for (const b of args.slice(1)) {
        acc = {
          kind: 'or',
          args: [
            { kind: 'and', args: [acc, mkNot(b)] },
            { kind: 'and', args: [mkNot(acc), b] },
          ],
        };
      }
      return e.kind === 'xor' ? acc : mkNot(acc);
    }
    default:
      return { kind: e.kind, args: e.args.map(expandXor) };
  }
}

function convert(e: BoolExpr, gate: 'nand' | 'nor'): BoolExpr {
  const unit = (args: BoolExpr[]): BoolExpr => ({ kind: gate, args });
  // negation of an already converted expression
  const nt = (c: BoolExpr): BoolExpr => {
    if (c.kind === 'const') return c.value ? C0 : C1;
    if (c.kind === gate && c.args.length === 1) return c.args[0]!;
    return unit([c]);
  };
  // "and-like" combination for NAND, "or-like" for NOR is the native gate negated
  const rec = (x: BoolExpr): BoolExpr => {
    switch (x.kind) {
      case 'const':
      case 'var':
        return x;
      case 'not':
        return nt(rec(x.arg));
      case 'xor':
      case 'xnor':
        return rec(expandXor(x));
      case 'and':
      case 'or': {
        const list = x.args.map(rec);
        if (list.length === 1) return list[0]!;
        const natural = x.kind === (gate === 'nand' ? 'and' : 'or');
        // natural: x = NOT(gate(list)); dual: x = gate(NOT list)
        return natural ? nt(unit(list)) : unit(list.map(nt));
      }
      case 'nand':
      case 'nor': {
        if (x.args.length === 1) return nt(rec(x.args[0]!));
        return rec(
          x.kind === 'nand'
            ? { kind: 'not', arg: { kind: 'and', args: x.args } }
            : { kind: 'not', arg: { kind: 'or', args: x.args } },
        );
      }
    }
  };
  return rec(e);
}

/** Structural conversion to NAND-only (SOP → two-level NAND-NAND). */
export function toNand(e: BoolExpr): BoolExpr {
  return convert(e, 'nand');
}

/** Structural conversion to NOR-only (POS → two-level NOR-NOR). */
export function toNor(e: BoolExpr): BoolExpr {
  return convert(e, 'nor');
}

export type { NaryOp };
