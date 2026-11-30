import { useEffect, useRef } from 'preact/hooks';
import { href } from '../router';
import { cardMarkdown, cardTitle } from '../theory';
import { Md } from './Md';

/** A theory card, scrolled to `anchor` if given (UAC-THE-4). */
export function CardView(props: { id: string; anchor?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const md = cardMarkdown(props.id);
  useEffect(() => {
    // After paint: inside a <dialog> the content is only laid out once the dialog is open.
    const raf = requestAnimationFrame(() => {
      const root = ref.current;
      if (!root) return;
      const el = props.anchor
        ? root.querySelector<HTMLElement>(`[id="${CSS.escape(props.anchor)}"]`)
        : null;
      if (el) {
        el.scrollIntoView({ block: 'start' });
        el.focus({ preventScroll: true });
      } else {
        root.closest('dialog')?.scrollTo(0, 0);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [props.id, props.anchor, md]);
  if (!md)
    return (
      <div ref={ref}>
        <h2>{cardTitle(props.id)}</h2>
        <p class="notice">Scheda in arrivo nelle prossime fasi.</p>
        <p>
          <a href={href('teoria')}>Indice della teoria</a>
        </p>
      </div>
    );
  return (
    <div ref={ref} class="card-view">
      <Md src={md} />
    </div>
  );
}
