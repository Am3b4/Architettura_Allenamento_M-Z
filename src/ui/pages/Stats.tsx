// Statistiche e storico (PRD F7, parte di Fase 2): storico persistente (UAC-STA-1),
// export/import (UAC-STA-4), azzeramento con conferma (UAC-STA-5). Grafici in Fase 4.

import { useEffect, useState } from 'preact/hooks';
import { examTypeStats, weakTopics, type Attempt } from '../../storage';
import { fmtPts } from '../components/rubric';
import { href } from '../router';
import { getStore } from '../store';
import { topicHref, topicLabel } from '../theory';

const MODE: Record<Attempt['mode'], string> = {
  training: 'Allenamento',
  exam: 'Simulazione',
  review: 'Ripasso',
};

function duration(sec: number): string {
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function Stats() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [persistent, setPersistent] = useState(true);
  const [message, setMessage] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const reload = async () => {
    const s = await getStore();
    setPersistent(s.persistent);
    setAttempts(await s.listAttempts());
  };
  useEffect(() => {
    void reload();
  }, []);

  const onExport = async () => {
    const data = await (await getStore()).exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `allenamento-architettura-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMessage('Esportazione completata.');
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      setMessage('Il file non è un JSON valido: nessun dato modificato.');
      return;
    }
    const r = await (await getStore()).importData(data);
    setMessage(
      r.ok
        ? `Importati ${r.attempts} tentativi (i dati precedenti sono stati sostituiti).`
        : `${r.error} Nessun dato modificato.`,
    );
    await reload();
  };

  const onReset = async () => {
    await (await getStore()).clearAll();
    setConfirmReset(false);
    setMessage('Tutti i dati locali sono stati cancellati.');
    await reload();
  };

  if (!attempts) return <p>Caricamento…</p>;
  const done = attempts.filter((a) => a.status === 'done');
  const byType = examTypeStats(attempts);
  const weak = weakTopics(attempts);
  return (
    <>
      <h1>Statistiche e storico</h1>
      {!persistent && (
        <p class="notice">
          Il browser non permette di salvare i dati (es. navigazione privata): lo storico andrà
          perso alla chiusura.
        </p>
      )}
      <p>
        {attempts.length} tentativi, di cui {done.length} corretti. I dati restano solo in questo
        browser.
      </p>
      {byType.length > 0 && (
        <section>
          <h2>Per tipologia</h2>
          <ul>
            {byType.map((t) => (
              <li key={t.key}>
                {t.key}: media {Math.round(t.avgPct * 100)}% su {t.attempts}{' '}
                {t.attempts === 1 ? 'tentativo' : 'tentativi'}
              </li>
            ))}
          </ul>
        </section>
      )}
      {weak.length > 0 && (
        <section>
          <h2>Punti deboli</h2>
          <ul>
            {weak.map((w) => (
              <li key={w.topic}>
                {topicLabel(w.topic)} ({Math.round(w.avgPct * 100)}%) —{' '}
                <a href={topicHref(w.topic)}>teoria</a>
              </li>
            ))}
          </ul>
          <p>
            <a href={href('allenamento')}>Allenati sui punti deboli</a>
          </p>
        </section>
      )}
      <section>
        <h2>Storico</h2>
        {attempts.length === 0 ? (
          <p>
            Ancora nessun tentativo. <a href={href('allenamento')}>Inizia ad allenarti</a>.
          </p>
        ) : (
          <div class="scroll-x">
            <table class="history">
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Modalità</th>
                  <th scope="col">Esercizio</th>
                  <th scope="col">Punteggio</th>
                  <th scope="col">Durata</th>
                  <th scope="col">Errori</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td>{new Date(a.startedAt).toLocaleString('it-IT')}</td>
                    <td>{MODE[a.mode]}</td>
                    <td>
                      <a href={href('allenamento', 'esercizio', a.exerciseId, a.id)}>
                        {a.examType && <span class="badge">{a.examType}</span>} {a.title}
                      </a>
                    </td>
                    <td>
                      {a.status === 'seen'
                        ? 'soluzione vista'
                        : `${fmtPts(a.score)} / ${fmtPts(a.max)}`}
                    </td>
                    <td>{duration(a.durationSec)}</td>
                    <td class="mono small">
                      {a.result.flatMap((r) => r.errors).join(', ') || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section>
        <h2>Dati</h2>
        <p class="toolbar">
          <button type="button" class="btn" onClick={() => void onExport()}>
            Esporta (JSON)
          </button>
          <label class="btn">
            Importa…
            <input
              type="file"
              accept="application/json,.json"
              class="visually-hidden"
              onChange={(e) => void onImport(e.currentTarget.files?.[0])}
            />
          </label>
          <button type="button" class="btn danger" onClick={() => setConfirmReset(true)}>
            Azzera dati
          </button>
        </p>
        <p class="hint">L’importazione sostituisce tutti i dati attuali con quelli del file.</p>
        {confirmReset && (
          <div class="confirm" role="alertdialog" aria-labelledby="reset-q">
            <p id="reset-q">
              Cancellare <strong>tutti</strong> i dati locali (storico, statistiche, ripasso)?
              L’operazione non si può annullare.
            </p>
            <button type="button" class="btn danger" onClick={() => void onReset()}>
              Sì, cancella tutto
            </button>{' '}
            <button type="button" class="btn" onClick={() => setConfirmReset(false)}>
              Annulla
            </button>
          </div>
        )}
        {message && <p role="status">{message}</p>}
      </section>
    </>
  );
}
