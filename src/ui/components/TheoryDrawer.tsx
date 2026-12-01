import { useEffect, useRef, useState } from 'preact/hooks';
import { topic } from '../../../content/topics';
import { href } from '../router';
import { cardTitle } from '../topics-ui';

interface Loc {
  card: string;
  anchor?: string;
}

type CardViewComp = typeof import('./CardView').CardView;
let cachedCardView: CardViewComp | null = null;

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

  const directCard = props.topicId?.startsWith('card:') ? props.topicId.slice(5) : null;
  const t = !directCard && props.topicId ? topic(props.topicId) : undefined;
  const loc: Loc | null =
    override ?? (directCard ? { card: directCard } : t ? { card: t.card, anchor: t.anchor } : null);
  const shouldOpen = open && loc !== null;
  const [CardViewComp, setCardViewComp] = useState<CardViewComp | null>(() => cachedCardView);
  const [cardError, setCardError] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (shouldOpen && !d.open) d.showModal();
    if (!shouldOpen && d.open) d.close();
  }, [shouldOpen]);
  useEffect(() => {
    if (!shouldOpen || cachedCardView) return;
    let alive = true;
    void import('./CardView')
      .then((m) => {
        cachedCardView = m.CardView;
        if (alive) setCardViewComp(() => m.CardView);
      })
      .catch(() => {
        if (alive) setCardError(true);
      });
    return () => {
      alive = false;
    };
  }, [shouldOpen]);
  const cards = [
    ...new Set([
      ...(directCard ? [directCard] : []),
      ...props.related.map((id) => topic(id)?.card).filter((c): c is string => !!c),
    ]),
  ];

  const onBodyClick = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a');
    const m = a && /^#\/teoria\/([^/]+)(?:\/([^/]+))?$/.exec(a.getAttribute('href') ?? '');
    if (!m) return;
    let card: string;
    let anchor: string | undefined;
    try {
      card = decodeURIComponent(m[1]!);
      anchor = m[2] ? decodeURIComponent(m[2]) : undefined;
    } catch {
      return;
    }
    e.preventDefault();
    setOverride({ card, ...(anchor ? { anchor } : {}) });
  };

  return (
    <dialog
      ref={ref}
      class="drawer"
      aria-label="Teoria"
      onClose={props.onClose}
      onClick={(e) => {
        if (e.target === ref.current) props.onClose();
      }}
    >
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
        {open &&
          loc &&
          (cardError ? (
            <p class="field-error">Non è stato possibile caricare la scheda di teoria.</p>
          ) : CardViewComp ? (
            <CardViewComp
              key={loc.card}
              id={loc.card}
              {...(loc.anchor ? { anchor: loc.anchor } : {})}
            />
          ) : (
            <p>Caricamento…</p>
          ))}
      </div>
    </dialog>
  );
}
