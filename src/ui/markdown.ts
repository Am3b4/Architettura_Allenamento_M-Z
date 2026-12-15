// Markdown of statements and theory cards (docs/CONTENUTI.md): GFM + extensions:
// `b:expr` inline code → Boolean expression with overlines; `## Title {#anchor}` → id;
// fenced blocks ```netlist / ```fsm with JSON data → SVG figure drawn by src/figures;
// fenced block ```prova (question, a line `---`, solution) → self-check with hidden solution;
// blockquote opened by **Attenzione** / **Ricorda** / **Trucco** / **Nota** → callout box.
// Content is our own (repo files and generators), never user input.

import { Marked, type Tokens } from 'marked';
import { parseBool, toDisplay, type DisplayNode } from '../engine/bool';
import type { Figure } from '../engine/types';
import { renderFigure } from '../figures';

const esc = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const unesc = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

function displayHtml(nodes: DisplayNode[]): string {
  return nodes
    .map((n) => (typeof n === 'string' ? esc(n) : `<span class="ov">${displayHtml(n.over)}</span>`))
    .join('');
}

/** HTML of a Boolean expression with overlines (falls back to the raw text). */
export function boolHtml(src: string): string {
  const r = parseBool(src);
  if (!r.ok) return `<code>${esc(src)}</code>`;
  const label = esc(src);
  return `<span class="bool" role="math" aria-label="${label}">${displayHtml(toDisplay(r.value))}</span>`;
}

const ANCHOR = /\s*\{#([a-z0-9-]+)\}\s*$/;

const marked = new Marked({ gfm: true });
/** HTML of a figure block (static: zoom via the scrollable frame and pinch). */
export function figureHtml(kind: 'netlist' | 'fsm', json: string): string {
  let svg: string;
  try {
    const data: unknown = JSON.parse(json);
    const fig = (kind === 'netlist' ? { kind, netlist: data } : { kind, fsm: data }) as Figure;
    svg = renderFigure(fig);
  } catch {
    svg = '<p class="muted">Figura non disponibile (dati non validi).</p>';
  }
  const natural = Number(/width="(\d+)"/.exec(svg)?.[1] ?? 0);
  const style = natural ? ` style="width:${Math.round(natural * 1.35)}px;max-width:100%"` : '';
  return `<figure class="figure"><div class="figure-frame fit"><div class="figure-inner"${style}>${svg}</div></div></figure>\n`;
}

/** Callout kinds, chosen by the bold word that opens a blockquote. */
export const CALLOUTS: Record<string, { kind: 'warn' | 'info' | 'tip'; label: string }> = {
  attenzione: { kind: 'warn', label: 'Attenzione' },
  ricorda: { kind: 'info', label: 'Ricorda' },
  nota: { kind: 'info', label: 'Nota' },
  'in breve': { kind: 'info', label: 'In breve' },
  trucco: { kind: 'tip', label: 'Trucco' },
  suggerimento: { kind: 'tip', label: 'Suggerimento' },
};

export function calloutOf(text: string): (typeof CALLOUTS)[string] | null {
  const m = /^\s*\*\*([^*]+?)[.:]?\*\*/.exec(text);
  return (m && CALLOUTS[m[1]!.trim().toLowerCase()]) || null;
}

/** HTML of a ```prova block: question, then the solution behind a disclosure. */
export function tryHtml(src: string): string {
  const [question = '', ...rest] = src.split(/^---[ \t]*$/m);
  const solution = rest.join('\n').trim();
  const sol = solution
    ? `<details class="try-sol"><summary>Mostra la soluzione</summary><div class="try-sol-body">${mdToHtml(solution)}</div></details>`
    : '';
  return `<section class="try" aria-label="Prova tu"><p class="try-label">Prova tu</p><div class="try-q">${mdToHtml(question.trim())}</div>${sol}</section>\n`;
}

const SAFE_HTML_TAG = /^<\/?(?:sup|sub|kbd|br)\s*\/?>$/i;
const SAFE_CODE_TAG = /&lt;(\/?)(sup|sub)&gt;/gi;
const SAFE_HREF = /^(?:#\/|\/|https:\/\/)/i;
const SAFE_IMG_SRC = /^(?:\.\/|\/|assets\/|[^:]+$)/i;

marked.use({
  renderer: {
    code(token: Tokens.Code) {
      if (token.lang === 'netlist' || token.lang === 'fsm')
        return figureHtml(token.lang, token.text);
      if (token.lang === 'prova') return tryHtml(token.text);
      return false;
    },
    blockquote(token: Tokens.Blockquote) {
      const body = this.parser.parse(token.tokens);
      if (/^\s*Fonti:/.test(token.text))
        return `<blockquote class="sources">\n${body}</blockquote>\n`;
      const c = calloutOf(token.text);
      if (!c) return `<blockquote>\n${body}</blockquote>\n`;
      return `<div class="callout callout-${c.kind}" role="note">\n${body}</div>\n`;
    },
    codespan(token: Tokens.Codespan) {
      const text = unesc(token.text);
      if (text.startsWith('b:')) return boolHtml(text.slice(2));
      return `<code>${esc(text).replace(SAFE_CODE_TAG, '<$1$2>')}</code>`;
    },
    html(token: Tokens.HTML | Tokens.Tag) {
      return SAFE_HTML_TAG.test(token.raw.trim()) ? token.raw : esc(token.raw);
    },
    link(token: Tokens.Link) {
      const inner = this.parser.parseInline(token.tokens);
      const href = token.href.trim();
      if (!SAFE_HREF.test(href)) return inner;
      const title = token.title ? ` title="${esc(token.title)}"` : '';
      return `<a href="${esc(href)}"${title}>${inner}</a>`;
    },
    image(token: Tokens.Image) {
      const src = token.href.trim();
      if (!SAFE_IMG_SRC.test(src) || /^(?:javascript|data|vbscript):/i.test(src)) {
        return esc(token.text);
      }
      const title = token.title ? ` title="${esc(token.title)}"` : '';
      return `<img src="${esc(src)}" alt="${esc(token.text)}"${title} />`;
    },
    heading(token: Tokens.Heading) {
      const m = ANCHOR.exec(token.text);
      let inner = this.parser.parseInline(token.tokens);
      if (!m) return `<h${token.depth}>${inner}</h${token.depth}>\n`;
      inner = inner.replace(/\s*\{#[a-z0-9-]+\}\s*$/, '');
      return `<h${token.depth} id="${m[1]}" tabindex="-1">${inner}</h${token.depth}>\n`;
    },
    table(token: Tokens.Table) {
      // Wide tables scroll horizontally on mobile.
      const head = token.header
        .map((c, i) => `<th${align(token.align[i])}>${this.parser.parseInline(c.tokens)}</th>`)
        .join('');
      const body = token.rows
        .map(
          (r) =>
            `<tr>${r.map((c, i) => `<td${align(token.align[i])}>${this.parser.parseInline(c.tokens)}</td>`).join('')}</tr>`,
        )
        .join('');
      return `<div class="scroll-x"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>\n`;
    },
  },
});

function align(a: 'center' | 'left' | 'right' | null | undefined): string {
  return a ? ` style="text-align:${a}"` : '';
}

/** Block Markdown → HTML. */
export function mdToHtml(src: string): string {
  return marked.parse(src, { async: false });
}

/** Inline Markdown (labels, short prompts) → HTML without the wrapping <p>. */
export function mdInline(src: string): string {
  return marked.parseInline(src, { async: false });
}
