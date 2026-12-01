// Statistiche e storico (PRD F7): medie per tipologia/argomento, andamento dei voti, errori
// frequenti, tempi (UAC-STA-2), argomenti deboli → teoria / allenamento (STA-3), storico
// (STA-1), export/import (STA-4), azzeramento (STA-5), promemoria backup (STA-7).

import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  backupDue,
  dailyActivity,
  examReadiness,
  examTypeStats,
  p2TypeStats,
  studyPlan,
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
import { showToast } from '../toast';
import { topicHref, topicLabel } from '../topics-ui';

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
      onClick={() => {
        void import('./Training')
          .then(({ startTraining }) =>
            setNone(
              !startTraining({ topics: trainingTopics(props.topic), difficulty: 2, count: 3 }),
            ),
          )
          .catch(() => setNone(true));
      }}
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

const PAGE_SIZE = 25;

const READINESS_LABEL: Record<string, string> = {
  'non-valutabile': 'Dati insufficienti (servono ≥ 3 esercizi d’esame)',
  'in-costruzione': 'In costruzione',
  buono: 'Buono',
  pronto: 'Pronto per lo scritto',
};

export function Stats() {
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [exams, setExams] = useState<ExamSession[]>([]);
  const [lastExport, setLastExport] = useState<unknown>(undefined);
  const [examDate, setExamDate] = useState('');
  const [persistent, setPersistent] = useState(true);
  const [message, setMessage] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [modeFilter, setModeFilter] = useState<'all' | Attempt['mode']>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'exam' | 'p2'>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [page, setPage] = useState(0);

  const reload = async () => {
    const s = await getStore();
    setPersistent(s.persistent);
    setAttempts(await s.listAttempts());
    setExams(await s.listExams());
    setLastExport(await s.getMeta('lastExportAt'));
    const d = await s.getMeta('examDate');
    setExamDate(typeof d === 'string' ? d : '');
  };
  useEffect(() => {
    void reload().catch(() => {
      setMessage('Non è stato possibile caricare le statistiche locali.');
      setAttempts([]);
    });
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
    showToast('Backup esportato');
  };

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setMessage('Il file supera il limite di 5 MB: nessun dato modificato.');
      return;
    }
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

  const stats = useMemo(() => {
    const list = attempts ?? [];
    return {
      done: list.filter((a) => a.status === 'done'),
      byType: examTypeStats(list),
      p2Types: p2TypeStats(list),
      readiness: examReadiness(list, exams),
      activity: dailyActivity(list, 56),
      plan: examDate ? studyPlan(list, examDate) : null,
      times: new Map(timeByType(list).map((t) => [t.key, t])),
      topics: topicStats(list).sort((a, b) => a.avgPct - b.avgPct),
      weak: new Set(weakTopics(list).map((w) => w.topic)),
      errors: topErrors(list),
      votes: voteTrend(exams),
    };
  }, [attempts, exams]);

  const filteredAttempts = useMemo(() => {
    const list = attempts ?? [];
    return list.filter((a) => {
      if (modeFilter !== 'all' && a.mode !== modeFilter) return false;
      if (scopeFilter === 'exam' && a.examType === null) return false;
      if (scopeFilter === 'p2' && a.examType !== null) return false;
      if (typeFilter !== 'all' && (a.examType ?? a.rubricId) !== typeFilter) return false;
      return true;
    });
  }, [attempts, modeFilter, scopeFilter, typeFilter]);

  const availableTypes = useMemo(() => {
    const set = new Set((attempts ?? []).map((a) => a.examType ?? a.rubricId));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [attempts]);

  if (!attempts) return <p>Caricamento…</p>;
  const { done, byType, p2Types, readiness, activity, plan, times, topics, weak, errors, votes } =
    stats;
  const pageCount = Math.max(1, Math.ceil(filteredAttempts.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageItems = filteredAttempts.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  return (
    <>
      <h1>Statistiche e storico</h1>
      {!persistent && (
        <p class="notice">
          Il browser non permette di salvare i dati (es. navigazione privata): lo storico andrà
          perso alla chiusura.
        </p>
      )}
      {persistent && backupDue(attempts.length, lastExport) && (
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
      <section class={`readiness readiness-${readiness.level}`}>
        <h2>Prontezza d’esame</h2>
        <p>
          Stato: <strong>{READINESS_LABEL[readiness.level]}</strong>
        </p>
        <p class="small">
          Tipologie d’esame coperte: <strong>{readiness.coveredTypes.length}/6</strong>
          {readiness.missingTypes.length > 0 && (
            <> (mancano: {readiness.missingTypes.join(', ')})</>
          )}
          {' · '}Media recente E1–E6:{' '}
          <strong>{readiness.recentAvgPct !== null ? pctText(readiness.recentAvgPct) : '—'}</strong>
          {' · '}Simulazioni ≥ 18: <strong>{readiness.passedExams}</strong>/{readiness.totalExams}
        </p>
      </section>
      <section class="study-plan" aria-labelledby="study-plan-h">
        <h2 id="study-plan-h">Piano di studio &amp; attività</h2>
        <div class="study-row">
          <label>
            Data appello{' '}
            <input
              type="date"
              value={examDate}
              onChange={(e) => {
                const v = e.currentTarget.value;
                setExamDate(v);
                void getStore()
                  .then((s) => s.setMeta('examDate', v))
                  .then(() => showToast(v ? 'Data appello salvata' : 'Data appello azzerata'));
              }}
            />
          </label>
          {examDate && (
            <button
              type="button"
              class="btn small"
              onClick={() => {
                setExamDate('');
                void getStore().then((s) => s.setMeta('examDate', ''));
              }}
            >
              Azzera data
            </button>
          )}
          <button
            type="button"
            class="btn small"
            onClick={() => {
              void import('./Training').then(({ startSprint }) => startSprint(attempts));
            }}
          >
            ⚡ Sprint 5 domande
          </button>
        </div>
        {plan && (
          <p>
            {plan.daysLeft > 0 ? (
              <>
                Mancano <strong>{plan.daysLeft} giorni</strong> all’appello · consigliati{' '}
                <strong>{plan.recommendedPerDay} esercizi/giorno</strong> (priorità:{' '}
                <strong>{plan.priorityTypes.join(', ')}</strong>).{' '}
                <button
                  type="button"
                  class="linklike"
                  onClick={() => {
                    void import('./Training').then(({ startTraining }) =>
                      startTraining({
                        kinds: plan.priorityTypes,
                        difficulty: 2,
                        count: Math.min(5, plan.recommendedPerDay),
                      }),
                    );
                  }}
                >
                  Avvia sessione consigliata
                </button>
              </>
            ) : plan.daysLeft === 0 ? (
              <strong>L’appello è oggi: in bocca al lupo!</strong>
            ) : (
              <span class="muted">La data impostata è già passata.</span>
            )}
          </p>
        )}
        <div class="heatmap" role="img" aria-label="Attività delle ultime 8 settimane">
          {activity.map((d) => {
            const lvl =
              d.count === 0 ? 0 : d.count === 1 ? 1 : d.count <= 3 ? 2 : d.count <= 6 ? 3 : 4;
            return (
              <span
                key={d.date}
                class={`heat-cell heat-${lvl}`}
                title={`${d.date}: ${d.count} ${d.count === 1 ? 'tentativo' : 'tentativi'}`}
              />
            );
          })}
        </div>
      </section>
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
          <h2>Per tipologia d’esame (E1–E6)</h2>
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
      {p2Types.length > 0 && (
        <section>
          <h2>Argomenti fuori esame (P2)</h2>
          <div class="scroll-x">
            <table class="history">
              <thead>
                <tr>
                  <th scope="col">Area</th>
                  <th scope="col">Punteggio medio</th>
                  <th scope="col">Tentativi</th>
                </tr>
              </thead>
              <tbody>
                {p2Types.map((t) => (
                  <tr key={t.key}>
                    <th scope="row">{t.key}</th>
                    <td>{pctText(t.avgPct)}</td>
                    <td>{t.attempts}</td>
                  </tr>
                ))}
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
          <>
            <div class="history-filters toolbar">
              <label class="small">
                Modalità{' '}
                <select
                  value={modeFilter}
                  onChange={(e) => {
                    setModeFilter(e.currentTarget.value as 'all' | Attempt['mode']);
                    setPage(0);
                  }}
                >
                  <option value="all">Tutte</option>
                  <option value="training">Allenamento</option>
                  <option value="exam">Simulazione</option>
                  <option value="review">Ripasso</option>
                </select>
              </label>
              <label class="small">
                Ambito{' '}
                <select
                  value={scopeFilter}
                  onChange={(e) => {
                    setScopeFilter(e.currentTarget.value as 'all' | 'exam' | 'p2');
                    setPage(0);
                  }}
                >
                  <option value="all">Tutti</option>
                  <option value="exam">Solo esame (E1–E6)</option>
                  <option value="p2">Solo fuori esame (P2)</option>
                </select>
              </label>
              <label class="small">
                Tipologia{' '}
                <select
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.currentTarget.value);
                    setPage(0);
                  }}
                >
                  <option value="all">Tutte</option>
                  {availableTypes.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {filteredAttempts.length === 0 ? (
              <p class="muted">Nessun tentativo corrisponde ai filtri selezionati.</p>
            ) : (
              <>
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
                      {pageItems.map((a) => (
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
                {pageCount > 1 && (
                  <div class="toolbar small">
                    <span>
                      Mostrando {safePage * PAGE_SIZE + 1}–
                      {Math.min((safePage + 1) * PAGE_SIZE, filteredAttempts.length)} di{' '}
                      {filteredAttempts.length}
                    </span>
                    <button
                      type="button"
                      class="btn small"
                      disabled={safePage === 0}
                      onClick={() => setPage(Math.max(0, safePage - 1))}
                    >
                      Precedenti
                    </button>
                    <button
                      type="button"
                      class="btn small"
                      disabled={safePage >= pageCount - 1}
                      onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}
                    >
                      Successivi
                    </button>
                  </div>
                )}
              </>
            )}
          </>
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
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                void onImport(file);
              }}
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
