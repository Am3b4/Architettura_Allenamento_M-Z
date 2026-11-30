import { useEffect, useRef, useState } from 'preact/hooks';
import { topic } from '../../../content/topics';
import { href } from '../router';
import { cardTitle } from '../theory';
import { CardView } from './CardView';

interface Loc {
  card: string;
  anchor?: string;
}

/**
 * Theory shown over the exercise (UAC-THE-3): one click, and closing it leaves the
 * exercise and the answers untouched (nothing is unmounted). Links between cards are
 * followed inside the drawer instead of leaving the page.
 */
export function TheoryDrawer(props: {
  /** Topic to show, or null when closed. */
  topicId: string | null;
  /** Topics of the exercise: their cards are offered as tabs. */
  related: string[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = props.topicId !== null;
  const [override, setOverride] = useState<Loc | null>(null);
  useEffect(() => {
    setOverride(null);
  }, [props.topicId]);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const t = props.topicId ? topic(props.topicId) : undefined;
  const loc: Loc | null = override ?? (t ? { card: t.card, anchor: t.anchor } : null);
  const cards = [
    ...new Set(props.related.map((id) => topic(id)?.card).filter((c): c is string => !!c)),
  ];

  const onBodyClick = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    const m =
      a && /^#\/teoria\/([a-z0-9.]+)(?:\/([a-z0-9-]+))?$/.exec(a.getAttribute('href') ?? '');
    if (!m) return;
    e.preventDefault();
    setOverride({ card: m[1]!, ...(m[2] ? { anchor: m[2] } : {}) });
  };

  return (
    <dialog ref={ref} class="drawer" aria-label="Teoria" onClose={props.onClose}>
      <div class="drawer-head">
        <strong>Teoria</strong>
        {cards.length > 1 && (
          <nav class="drawer-tabs" aria-label="Schede dell’esercizio">
            {cards.map((c) => (
              <button
                type="button"
                key={c}
                aria-current={loc?.card === c ? 'true' : undefined}
                onClick={() => setOverride({ card: c })}
              >
                {cardTitle(c)}
              </button>
            ))}
          </nav>
        )}
        <span class="spacer" />
        {loc && (
          <a
            href={loc.anchor ? href('teoria', loc.card, loc.anchor) : href('teoria', loc.card)}
            target="_blank"
            rel="noopener"
          >
            Apri in una nuova scheda
          </a>
        )}
        <button type="button" class="btn" onClick={props.onClose}>
          Chiudi
        </button>
      </div>
      <div class="drawer-body" onClick={onBodyClick}>
        {open && loc && (
          <CardView key={loc.card} id={loc.card} {...(loc.anchor ? { anchor: loc.anchor } : {})} />
        )}
      </div>
    </dialog>
  );
}
