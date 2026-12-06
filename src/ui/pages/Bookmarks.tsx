import { useEffect, useMemo, useState } from 'preact/hooks';
import { BOOKMARKS_EVENT, listBookmarks, removeBookmark, type Bookmark } from '../bookmarks';
import { href } from '../router';
import { showToast } from '../toast';

export function Bookmarks() {
  const [items, setItems] = useState<Bookmark[] | null>(null);

  useEffect(() => {
    void listBookmarks().then(setItems);
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<Bookmark[]>).detail;
      if (Array.isArray(detail)) setItems(detail);
      else void listBookmarks().then(setItems);
    };
    window.addEventListener(BOOKMARKS_EVENT, onUpdate);
    return () => window.removeEventListener(BOOKMARKS_EVENT, onUpdate);
  }, []);

  const groups = useMemo(() => {
    const map = new Map<string, Bookmark[]>();
    for (const b of items ?? []) {
      const key = b.examType ?? 'Fuori esame (P2)';
      map.set(key, [...(map.get(key) ?? []), b]);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [items]);

  return (
    <section class="bookmarks">
      <h1>Preferiti</h1>
      <p class="lead">Esercizi salvati con ☆ per riprenderli rapidamente prima dell’appello.</p>

      {items === null ? (
        <p class="muted">Caricamento…</p>
      ) : items.length === 0 ? (
        <p class="notice">
          Non hai ancora esercizi preferiti. Apri un esercizio in{' '}
          <a href={href('allenamento')}>Allenamento</a> e premi <strong>☆ Salva</strong>.
        </p>
      ) : (
        <>
          <p class="toolbar">
            <button
              type="button"
              class="btn primary"
              onClick={() => {
                void import('./Training').then(({ startExerciseIds }) =>
                  startExerciseIds(items.map((b) => b.id)),
                );
              }}
            >
              Allenati sui preferiti ({items.length})
            </button>
          </p>

          {groups.map(([group, list]) => (
            <section key={group}>
              <h2>{group}</h2>
              <ul class="review-list">
                {list.map((b) => (
                  <li key={b.id} class="review-card">
                    <div class="toolbar">
                      <a href={href('allenamento', 'esercizio', b.id)}>
                        {b.examType && <span class="badge">{b.examType}</span>}{' '}
                        <strong>{b.title}</strong>
                      </a>
                      <span class="spacer" />
                      <button
                        type="button"
                        class="btn small"
                        aria-label={`Rimuovi ${b.title} dai preferiti`}
                        onClick={() => {
                          void removeBookmark(b.id).then((next) => {
                            setItems(next);
                            showToast('Rimosso dai preferiti');
                          });
                        }}
                      >
                        Rimuovi
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </section>
  );
}
