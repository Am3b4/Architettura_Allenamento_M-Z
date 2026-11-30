import type { ComponentChildren } from 'preact';

export function Placeholder(props: { title: string; phase: string; children: ComponentChildren }) {
  return (
    <>
      <h1>{props.title}</h1>
      <p>{props.children}</p>
      <p class="notice">In costruzione ({props.phase}).</p>
    </>
  );
}
