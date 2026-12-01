import { useMemo } from 'preact/hooks';
import type { DisplayNode } from '../../engine/bool';
import { mdInline, mdToHtml } from '../markdown';

/** Renders our own Markdown (statements, theory). */
export function Md(props: { src: string; inline?: boolean; class?: string }) {
  const html = useMemo(
    () => (props.inline ? mdInline(props.src) : mdToHtml(props.src)),
    [props.src, props.inline],
  );
  return props.inline ? (
    <span class={props.class} dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <div class={`md ${props.class ?? ''}`} dangerouslySetInnerHTML={{ __html: html }} />
  );
}

function boolText(nodes: DisplayNode[]): string {
  return nodes
    .map((n) => {
      if (typeof n === 'string') return n;
      const inner = boolText(n.over);
      return inner.length === 1 ? `${inner}'` : `(${inner})'`;
    })
    .join('');
}

function BoolNodes(props: { nodes: DisplayNode[] }) {
  return (
    <>
      {props.nodes.map((n, i) =>
        typeof n === 'string' ? (
          n
        ) : (
          <span class="ov" key={i}>
            <BoolNodes nodes={n.over} />
          </span>
        ),
      )}
    </>
  );
}

/** Boolean expression with overlines (from toDisplay). */
export function BoolView(props: { nodes: DisplayNode[] }) {
  return (
    <span class="bool" role="math" aria-label={boolText(props.nodes)}>
      <BoolNodes nodes={props.nodes} />
    </span>
  );
}
