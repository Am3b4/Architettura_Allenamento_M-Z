import { useEffect, useRef } from 'preact/hooks';

const SHORTCUTS: { keys: string; desc: string }[] = [
  { keys: '?', desc: 'Apre o chiude questa legenda delle scorciatoie' },
  { keys: 'Ctrl + Invio', desc: 'Corregge l’esercizio attivo (in Allenamento e Ripasso)' },
  { keys: 'Alt + →', desc: 'Passa all’esercizio successivo (in Allenamento e Simulazione)' },
  { keys: 'Alt + ←', desc: 'Torna all’esercizio precedente (in Allenamento e Simulazione)' },
  { keys: 'Esc', desc: 'Chiude il pannello o la finestra aperta' },
];

export function ShortcutsDialog(props: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (props.open && !d.open) d.showModal();
    if (!props.open && d.open) d.close();
  }, [props.open]);

  return (
    <dialog
      ref={ref}
      class="drawer"
      aria-label="Scorciatoie da tastiera"
      onClose={props.onClose}
      onClick={(e) => {
        if (e.target === ref.current) props.onClose();
      }}
    >
      <div class="drawer-head">
        <strong>Scorciatoie da tastiera</strong>
        <span class="spacer" />
        <button type="button" class="btn" onClick={props.onClose}>
          Chiudi
        </button>
      </div>
      <div class="drawer-body">
        <table class="history">
          <thead>
            <tr>
              <th scope="col">Tasti</th>
              <th scope="col">Azione</th>
            </tr>
          </thead>
          <tbody>
            {SHORTCUTS.map((s) => (
              <tr key={s.keys}>
                <td>
                  <kbd>{s.keys}</kbd>
                </td>
                <td>{s.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </dialog>
  );
}
