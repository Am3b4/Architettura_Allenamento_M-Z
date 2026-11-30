// Markdown of statements and theory cards (docs/CONTENUTI.md): GFM + two extensions:
// `b:expr` inline code → Boolean expression with overlines; `## Title {#anchor}` → id.
// Content is our own (repo files and generators), never user input.

import { Marked, type Tokens } from 'marked';
import { parseBool, toDisplay, type DisplayNode } from '../engine/bool';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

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
marked.use({
  renderer: {
    codespan(token: Tokens.Codespan) {
      const text = unesc(token.text);
      if (text.startsWith('b:')) return boolHtml(text.slice(2));
      return `<code>${esc(text)}</code>`;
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
