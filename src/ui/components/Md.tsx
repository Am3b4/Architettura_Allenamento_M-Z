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

/** Boolean expression with overlines (from toDisplay). */
export function BoolView(props: { nodes: DisplayNode[] }) {
  return (
    <span class="bool">
      {props.nodes.map((n, i) =>
        typeof n === 'string' ? (
          n
        ) : (
          <span class="ov" key={i}>
            <BoolView nodes={n.over} />
          </span>
        ),
      )}
    </span>
  );
}
