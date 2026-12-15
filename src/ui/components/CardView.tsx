import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { href } from '../router';
import { cardHeadings, cardMarkdown, cardTitle, readingMinutes, splitTitle } from '../theory';
import { Md } from './Md';

/** Sticky header height + breathing room, for the scroll spy. */
const SPY_OFFSET = 140;

/**
 * A theory card, scrolled to `anchor` if given (UAC-THE-4). With `outline`, the page also
 * shows the reading time and an "In questa pagina" index of its sections that follows the
 * reading position (sidebar on wide screens, collapsible list on small ones).
 */
export function CardView(props: { id: string; anchor?: string; outline?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const md = cardMarkdown(props.id);
  const { title, body } = useMemo(() => splitTitle(md ?? ''), [md]);
  const headings = useMemo(() => (md ? cardHeadings(md) : []), [md]);
  const minutes = useMemo(() => (md ? readingMinutes(md) : 0), [md]);
  const showToc = !!props.outline && headings.length > 2;
  const [active, setActive] = useState<string | null>(null);
  const [tocOpen, setTocOpen] = useState(false);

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

  useEffect(() => {
    if (!showToc) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const hs = ref.current?.querySelectorAll<HTMLElement>('.card-body h2[id]') ?? [];
      let current: string | null = null;
      for (const h of hs) {
        if (h.getBoundingClientRect().top - SPY_OFFSET > 0) break;
        current = h.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [showToc, md]);

  useEffect(() => {
    // Printed sheets carry the solutions of the «Prova tu» exercises.
    let opened: HTMLDetailsElement[] = [];
    const before = () => {
      opened = [...(ref.current?.querySelectorAll<HTMLDetailsElement>('details.try-sol') ?? [])];
      opened = opened.filter((d) => !d.open);
      for (const d of opened) d.open = true;
    };
    const after = () => {
      for (const d of opened) d.open = false;
      opened = [];
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);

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

  const goTo = (anchor: string) => (e: MouseEvent) => {
    const el = ref.current?.querySelector<HTMLElement>(`[id="${CSS.escape(anchor)}"]`);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ block: 'start' });
    el.focus({ preventScroll: true });
    setTocOpen(false);
  };

  return (
    <div ref={ref} class={`card-view${showToc ? ' with-outline' : ''}`}>
      {title && <Md class="card-title" src={`# ${title}`} />}
      {props.outline && (
        <p class="card-meta">
          <span>Lettura: circa {minutes} min</span>
          {headings.length > 0 && <span>{headings.length} sezioni</span>}
        </p>
      )}
      {showToc && (
        <nav class="card-toc" aria-label="In questa pagina">
          <button
            type="button"
            class="card-toc-toggle"
            aria-expanded={tocOpen}
            onClick={() => setTocOpen(!tocOpen)}
          >
            In questa pagina <span class="muted">({headings.length})</span>
          </button>
          <p class="card-toc-title" aria-hidden="true">
            In questa pagina
          </p>
          <ol class={tocOpen ? 'open' : undefined}>
            {headings.map((h) => (
              <li key={h.anchor}>
                <a
                  href={href('teoria', props.id, h.anchor)}
                  aria-current={active === h.anchor ? 'location' : undefined}
                  onClick={goTo(h.anchor)}
                >
                  <Md inline src={h.title} />
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div class="card-body">
        <Md src={body} />
      </div>
    </div>
  );
}
