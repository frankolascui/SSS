// Revisión semanal: los datos de la semana (calculados, no opiniones) y tus conclusiones. Sin revisión constante, el plan se desvía.
import { useState } from 'react';
import type { Area, Plan } from '../types';
import { addDays, adherence, expectedProgress, metricProgress, mondayOf, pendingReview, reviewOf, saveReview, warnings } from '../lib/plan';
import { areaPath } from '../lib/areas';
import { dayKey } from '../lib/ids';

interface Props { plan: Plan; areas: Area[]; onChange: (p: Plan) => void }
const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)} %`);
const label = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

export function ReviewView({ plan, areas, onChange }: Props) {
  const today = dayKey(Date.now());
  const [week, setWeek] = useState(pendingReview(plan, today) ?? addDays(mondayOf(today), -7));
  const saved = reviewOf(plan, week);
  const [worked, setWorked] = useState(saved?.worked ?? ''), [failed, setFailed] = useState(saved?.failed ?? ''), [adjust, setAdjust] = useState(saved?.adjust ?? '');
  const [perGoal, setPerGoal] = useState<Record<string, string>>(saved?.perGoal ?? {});
  const end = addDays(week, 6);
  const goals = plan.goals.filter((g) => g.status === 'activa');
  const load = (w: string) => {
    const r = reviewOf(plan, w);
    setWeek(w); setWorked(r?.worked ?? ''); setFailed(r?.failed ?? ''); setAdjust(r?.adjust ?? ''); setPerGoal(r?.perGoal ?? {});
  };
  const past = plan.reviews.slice().sort((a, b) => b.week.localeCompare(a.week));

  return (
    <section className="page">
      <header className="page-head">
        <h1>Revisión semanal</h1>
        <div className="row">
          <button type="button" className="ghost" onClick={() => load(addDays(week, -7))}>←</button>
          <span>Semana del {label(week)} al {label(end)}</span>
          <button type="button" className="ghost" disabled={addDays(week, 7) > today} onClick={() => load(addDays(week, 7))}>→</button>
          {saved && <span className="muted small">Guardada el {new Date(saved.at).toLocaleDateString('es-ES')}</span>}
        </div>
      </header>

      {!goals.length && <p className="muted">No hay metas activas que revisar.</p>}
      {goals.map((g) => {
        const ad = adherence(plan, g.id, week, end);
        const w = warnings(plan, g, today);
        return (
          <div key={g.id} className="card">
            <p className="goal-title">{g.title} <span className="muted small">{g.areaId ? areaPath(areas, g.areaId) : ''}</span></p>
            <p className="small">Acciones: {ad.done}/{ad.due} hechas ({pct(ad.rate)}){g.metric ? ` · Métrica: ${pct(metricProgress(plan, g))} hecho frente a ${pct(expectedProgress(g, end))} del tiempo` : ''}</p>
            {w.length > 0 && <ul className="small warn">{w.map((x) => <li key={x}>{x}</li>)}</ul>}
            <input value={perGoal[g.id] ?? ''} placeholder="¿Qué ha pasado con esta meta? ¿Sigue teniendo sentido?" onChange={(e) => setPerGoal({ ...perGoal, [g.id]: e.target.value })} />
          </div>
        );
      })}

      <div className="card">
        <label className="field"><span>Qué funcionó</span><textarea value={worked} onChange={(e) => setWorked(e.target.value)} /></label>
        <label className="field"><span>Qué no funcionó y por qué</span><textarea value={failed} onChange={(e) => setFailed(e.target.value)} /></label>
        <label className="field"><span>Qué ajustas la semana que viene</span><textarea value={adjust} onChange={(e) => setAdjust(e.target.value)} /></label>
        <button type="button" className="primary" onClick={() => onChange(saveReview(plan, { week, worked, failed, adjust, perGoal }, Date.now()))}>{saved ? 'Actualizar revisión' : 'Guardar revisión'}</button>
      </div>

      {past.length > 0 && (
        <div className="card">
          <h2>Revisiones anteriores</h2>
          <ul className="rows">
            {past.map((r) => <li key={r.week}><button type="button" className="link" onClick={() => load(r.week)}>Semana del {label(r.week)}</button>{r.adjust && <span className="muted small"> · Ajuste: {r.adjust}</span>}</li>)}
          </ul>
        </div>
      )}
    </section>
  );
}
