import { useEffect, useState } from 'preact/hooks';
import { listStudied, setStudied, THEORY_READ_EVENT } from '../theory-progress';

/** "Segna come studiata" button for a theory card or a guide. */
export function StudiedToggle(props: { card: string; label?: string }) {
  const [done, setDone] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      void listStudied().then((l) => {
        if (alive) setDone(l.includes(props.card));
      });
    load();
    window.addEventListener(THEORY_READ_EVENT, load);
    return () => {
      alive = false;
      window.removeEventListener(THEORY_READ_EVENT, load);
    };
  }, [props.card]);
  if (done === null) return null;
  return (
    <button
      type="button"
      class={`btn small studied-toggle${done ? ' is-done' : ''}`}
      aria-pressed={done}
      onClick={() => {
        setDone(!done);
        void setStudied(props.card, !done).catch(() => setDone(done));
      }}
    >
      <span aria-hidden="true">{done ? '✓' : '○'}</span>
      {done ? 'Studiata' : (props.label ?? 'Segna come studiata')}
    </button>
  );
}
