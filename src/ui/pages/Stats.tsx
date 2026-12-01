// Statistiche e storico (PRD F7): medie per tipologia/argomento, andamento dei voti, errori
// frequenti, tempi (UAC-STA-2), argomenti deboli → teoria / allenamento (STA-3), storico
// (STA-1), export/import (STA-4), azzeramento (STA-5), promemoria backup (STA-7).

import { useEffect, useState } from 'preact/hooks';
import {
  backupDue,
  examTypeStats,
  timeByType,
  topErrors,
  topicStats,
  voteTrend,
  weakTopics,
  type Attempt,
  type ExamSession,
} from '../../storage';
import { rubricItem } from '../attempt';
import { trainingTopics } from '../catalog';
import { fmtPts } from '../components/rubric';
import { VoteChart } from '../components/VoteChart';
import { href } from '../router';
import { getStore } from '../store';
import { topicHref, topicLabel } from '../theory';
import { startTraining } from './Training';

const MODE: Record<Attempt['mode'], string> = {
  training: 'Allenamento',
  exam: 'Simulazione',
  review: 'Ripasso',
};

const pctText = (p: number) => `${Math.round(p * 100)}%`;

function TrainButton(props: { topic: string }) {
  const [none, setNone] = useState(false);
  return (
    <button
      type="button"
      class="linklike"
      onClick={() =>
        setNone(!startTraining({ topics: trainingTopics(props.topic), difficulty: 2, count: 3 }))
      }
    >
      {none ? 'nessun esercizio disponibile' : 'allenati su questo'}
    </button>
  );
}

function duration(sec: number): string {
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function Stats() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [exams, setExams] = useState<ExamSession[]>([]);
  const [lastExport, setLastExport] = useState<unknown>(undefined);
  const [persistent, setPersistent] = useState(true);
  const [message, setMessage] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const reload = async () => {
    const s = await getStore();
    setPersistent(s.persistent);
    setAttempts(await s.listAttempts());
    setExams(await s.listExams());
    setLastExport(await s.getMeta('lastExportAt'));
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
    const now = new Date().toISOString();
    await (await getStore()).setMeta('lastExportAt', now);
    setLastExport(now);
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
  const times = new Map(timeByType(attempts).map((t) => [t.key, t]));
  const topics = topicStats(attempts).sort((a, b) => a.avgPct - b.avgPct);
  const weak = new Set(weakTopics(attempts).map((w) => w.topic));
  const errors = topErrors(attempts);
  const votes = voteTrend(exams);
  return (
    <>
      <h1>Statistiche e storico</h1>
      {!persistent && (
        <p class="notice">
          Il browser non permette di salvare i dati (es. navigazione privata): lo storico andrà
          perso alla chiusura.
        </p>
      )}
      {backupDue(attempts.length, lastExport) && (
        <p class="notice" role="status">
          I tuoi dati sono solo in questo browser e non fai un backup da più di 14 giorni (o mai):{' '}
          <button type="button" class="linklike" onClick={() => void onExport()}>
            esporta ora
          </button>
          .
        </p>
      )}
      <p>
        {attempts.length} tentativi, di cui {done.length} corretti. I dati restano solo in questo
        browser.
      </p>
      <section>
        <h2>Simulazioni d’esame</h2>
        {votes.length === 0 ? (
          <p>
            Nessuna simulazione corretta. <a href={href('simulazione')}>Fanne una</a>.
          </p>
        ) : (
          <div class="stats-split">
            <VoteChart points={votes} />
            <table class="history">
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Voto</th>
                </tr>
              </thead>
              <tbody>
                {[...votes].reverse().map((v) => (
                  <tr key={v.id}>
                    <td>
                      <a href={href('simulazione', v.id)}>
                        {new Date(v.date).toLocaleDateString('it-IT')}
                      </a>
                      {v.dsa && ' (DSA)'}
                    </td>
                    <td>{fmtPts(v.vote)}/30</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {byType.length > 0 && (
        <section>
          <h2>Per tipologia d’esame</h2>
          <div class="scroll-x">
            <table class="history">
              <thead>
                <tr>
                  <th scope="col">Tipologia</th>
                  <th scope="col">Punteggio medio</th>
                  <th scope="col">Tentativi</th>
                  <th scope="col">Tempo medio</th>
                </tr>
              </thead>
              <tbody>
                {byType.map((t) => {
                  const time = times.get(t.key);
                  return (
                    <tr key={t.key}>
                      <th scope="row">{t.key}</th>
                      <td>{pctText(t.avgPct)}</td>
                      <td>{t.attempts}</td>
                      <td>{time ? duration(time.avgSec) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {topics.length > 0 && (
        <section>
          <h2>Per argomento</h2>
          <p class="hint">Dal più debole; in evidenza i punti deboli (almeno 3 tentativi).</p>
          <ul class="topic-stats">
            {topics.map((t) => (
              <li key={t.topic} class={weak.has(t.topic) ? 'weak' : undefined}>
                <strong>{topicLabel(t.topic)}</strong>: {pctText(t.avgPct)} su {t.attempts}{' '}
                {t.attempts === 1 ? 'tentativo' : 'tentativi'} —{' '}
                <a href={topicHref(t.topic)}>teoria</a> · <TrainButton topic={t.topic} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {errors.length > 0 && (
        <section>
          <h2>Errori più frequenti</h2>
          <ol>
            {errors.map((e) => {
              const item = rubricItem(e.errorId);
              return (
                <li key={e.errorId}>
                  {item?.label ?? e.errorId} ×{e.count}
                  {item && (
                    <>
                      {' '}
                      — <a href={topicHref(item.theory)}>teoria</a> ·{' '}
                      <TrainButton topic={item.theory} />
                    </>
                  )}
                </li>
              );
            })}
          </ol>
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
