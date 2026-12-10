// Metas: de la meta anual a progresiones y acciones, con su tracking. Aquí se descompone; en Hoy se hace.
import { useState } from 'react';
import type { Action, Area, Goal, Plan } from '../types';
import { dayKey } from '../lib/ids';
import { flatten, areaPath } from '../lib/areas';
import {
  WEEKDAYS, addAction, addDays, addGoal, addMeasure, addStep, adherence, currentStep, expectedProgress, measuresOf, metricProgress,
  removeAction, removeGoal, removeStep, stepsOf, updateGoal, updateStep,
} from '../lib/plan';

interface Props { plan: Plan; areas: Area[]; onChange: (p: Plan) => void }

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)} %`);
const fmtDay = (d: string) => !d ? 'sin fecha' : new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

export function Goals({ plan, areas, onChange }: Props) {
  const today = dayKey(Date.now());
  const [openId, setOpenId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const order = new Map(flatten(areas).map((a, i) => [a.id, i]));
  const goals = plan.goals
    .filter((g) => showArchived || g.status === 'activa' || g.status === 'pausada')
    .sort((a, b) => (order.get(a.areaId ?? '') ?? 999) - (order.get(b.areaId ?? '') ?? 999) || a.deadline.localeCompare(b.deadline));

  return (
    <section className="page">
      <header className="page-head">
        <h1>Metas</h1>
        <p className="muted">De la meta a acciones que puedes hacer hoy: meta → progresiones con fecha → acciones puntuales o recurrentes.</p>
      </header>
      <NewGoal areas={areas} onCreate={(g) => { const r = addGoal(plan, g, Date.now()); onChange(r.plan); setOpenId(r.goal.id); }} />
      {goals.length === 0 && <p className="muted">Aún no hay metas.</p>}
      {goals.map((g) => (
        <GoalCard key={g.id} goal={g} plan={plan} areas={areas} today={today} open={openId === g.id}
          onToggle={() => setOpenId(openId === g.id ? null : g.id)} onChange={onChange} />
      ))}
      {plan.goals.some((g) => g.status === 'cumplida' || g.status === 'descartada') && (
        <button type="button" className="ghost" onClick={() => setShowArchived(!showArchived)}>{showArchived ? 'Ocultar cumplidas y descartadas' : 'Ver cumplidas y descartadas'}</button>
      )}
    </section>
  );
}

function NewGoal({ areas, onCreate }: { areas: Area[]; onCreate: (g: Omit<Goal, 'id' | 'createdAt' | 'status'>) => void }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [areaId, setAreaId] = useState('');
  const [deadline, setDeadline] = useState(addDays(dayKey(Date.now()), 365));
  const [why, setWhy] = useState('');
  const [unit, setUnit] = useState(''), [start, setStart] = useState(''), [target, setTarget] = useState('');
  if (!open) return <button type="button" className="primary" onClick={() => setOpen(true)}>+ Nueva meta</button>;
  const hasMetric = unit.trim() !== '' && start !== '' && target !== '';
  return (
    <form className="card" onSubmit={(e) => {
      e.preventDefault();
      if (!title.trim()) return;
      onCreate({ title: title.trim(), areaId: areaId || null, why: why.trim(), deadline, metric: hasMetric ? { unit: unit.trim(), start: Number(start), target: Number(target) } : undefined });
      setOpen(false); setTitle(''); setWhy(''); setUnit(''); setStart(''); setTarget('');
    }}>
      <h2>Nueva meta</h2>
      <input autoFocus value={title} placeholder="Qué quieres conseguir (p. ej. correr 10 km en 50 min)" onChange={(e) => setTitle(e.target.value)} />
      <div className="row">
        <label className="field grow"><span>Ámbito</span>
          <select value={areaId} onChange={(e) => setAreaId(e.target.value)}>
            <option value="">Sin ámbito</option>
            {flatten(areas).map((a) => <option key={a.id} value={a.id}>{areaPath(areas, a.id)}</option>)}
          </select>
        </label>
        <label className="field"><span>Fecha límite</span><input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></label>
      </div>
      <label className="field"><span>Por qué importa</span><input value={why} placeholder="Opcional" onChange={(e) => setWhy(e.target.value)} /></label>
      <div className="row">
        <label className="field"><span>Métrica (unidad)</span><input value={unit} placeholder="min, kg, €… (opcional)" onChange={(e) => setUnit(e.target.value)} /></label>
        <label className="field"><span>Valor actual</span><input type="number" step="any" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label className="field"><span>Objetivo</span><input type="number" step="any" value={target} onChange={(e) => setTarget(e.target.value)} /></label>
      </div>
      <div className="row"><button type="submit" className="primary">Crear meta</button><button type="button" className="ghost" onClick={() => setOpen(false)}>Cancelar</button></div>
    </form>
  );
}

interface CardProps { goal: Goal; plan: Plan; areas: Area[]; today: string; open: boolean; onToggle: () => void; onChange: (p: Plan) => void }

function GoalCard({ goal: g, plan, areas, today, open, onToggle, onChange }: CardProps) {
  const prog = metricProgress(plan, g), exp = expectedProgress(g, today);
  const week = adherence(plan, g.id, addDays(today, -6), today);
  const cur = currentStep(plan, g.id);
  const ms = measuresOf(plan, g.id);
  const last = ms[ms.length - 1];
  return (
    <article className={`card goal${g.status !== 'activa' ? ' dim' : ''}`}>
      <button type="button" className="goal-head" onClick={onToggle}>
        <span className="goal-title">{g.title}</span>
        <span className="muted small">{g.areaId ? areaPath(areas, g.areaId) : 'Sin ámbito'} · hasta {fmtDay(g.deadline)}{g.status !== 'activa' ? ` · ${g.status}` : ''}</span>
      </button>
      <div className="goal-stats">
        {g.metric && (
          <div className="stat grow">
            <span className="muted small">Métrica: {last ? `${last.value} ${g.metric.unit}` : 'sin datos'} de {g.metric.start} → {g.metric.target} {g.metric.unit}</span>
            <div className="bar" title={`Hecho ${pct(prog)} · tiempo ${pct(exp)}`}>
              <span className="fill" style={{ width: `${Math.max(0, Math.min(1, prog ?? 0)) * 100}%` }} />
              <span className="mark" style={{ left: `${exp * 100}%` }} />
            </div>
            <span className="muted small">{pct(prog)} hecho · la línea marca dónde deberías ir ({pct(exp)})</span>
          </div>
        )}
        <div className="stat"><span className="big">{week.rate === null ? '—' : pct(week.rate)}</span><span className="muted small">acciones 7 días ({week.done}/{week.due})</span></div>
        <div className="stat grow"><span className="muted small">Progresión actual</span><span>{cur ? `${cur.title} · ${fmtDay(cur.due)}` : 'Ninguna pendiente'}</span></div>
      </div>
      {open && <GoalDetail goal={g} plan={plan} today={today} onChange={onChange} />}
    </article>
  );
}

function GoalDetail({ goal: g, plan, today, onChange }: { goal: Goal; plan: Plan; today: string; onChange: (p: Plan) => void }) {
  const [stepTitle, setStepTitle] = useState(''), [stepDue, setStepDue] = useState(addDays(today, 90));
  const [aTitle, setATitle] = useState(''), [aRepeat, setARepeat] = useState<Action['repeat']>('semanal');
  const [aDays, setADays] = useState<number[]>([0, 2, 4]), [aDate, setADate] = useState(today), [aStep, setAStep] = useState('');
  const [mValue, setMValue] = useState(''), [mNote, setMNote] = useState('');
  const steps = stepsOf(plan, g.id);
  const actions = plan.actions.filter((a) => a.goalId === g.id);
  const ms = measuresOf(plan, g.id);

  return (
    <div className="goal-detail">
      {g.why && <p className="muted">Por qué: {g.why}</p>}

      <h2>Progresiones</h2>
      <ul className="rows">
        {steps.map((s) => (
          <li key={s.id} className="line">
            <input type="checkbox" checked={s.done} onChange={() => onChange(updateStep(plan, s.id, { done: !s.done }))} />
            <span className={s.done ? 'done' : ''}>{s.title}</span>
            <span className={`muted small${!s.done && s.due && s.due < today ? ' danger' : ''}`}>{fmtDay(s.due)}</span>
            <span className="spacer" />
            <button type="button" className="icon danger" title="Borrar" onClick={() => onChange(removeStep(plan, s.id))}>×</button>
          </li>
        ))}
      </ul>
      <form className="row" onSubmit={(e) => { e.preventDefault(); onChange(addStep(plan, g.id, stepTitle, stepDue)); setStepTitle(''); }}>
        <input className="grow" value={stepTitle} placeholder="Hito intermedio (p. ej. correr 5 km seguidos)" onChange={(e) => setStepTitle(e.target.value)} />
        <input type="date" value={stepDue} onChange={(e) => setStepDue(e.target.value)} />
        <button type="submit">Añadir</button>
      </form>

      <h2>Acciones</h2>
      <ul className="rows">
        {actions.map((a) => (
          <li key={a.id} className={`line${a.active ? '' : ' dim'}`}>
            <span>{a.title}</span>
            <span className="muted small">{a.repeat === 'semanal' ? (a.weekdays ?? []).map((d) => WEEKDAYS[d]).join(' ') : fmtDay(a.date!)}</span>
            {a.stepId && <span className="muted small">· {steps.find((s) => s.id === a.stepId)?.title}</span>}
            <span className="spacer" />
            <button type="button" className="ghost small" onClick={() => onChange({ ...plan, actions: plan.actions.map((x) => (x.id === a.id ? { ...x, active: !x.active } : x)) })}>{a.active ? 'Pausar' : 'Reanudar'}</button>
            <button type="button" className="icon danger" title="Borrar" onClick={() => { if (window.confirm(`¿Borrar «${a.title}» y su historial?`)) onChange(removeAction(plan, a.id)); }}>×</button>
          </li>
        ))}
      </ul>
      <form className="card inner" onSubmit={(e) => {
        e.preventDefault();
        onChange(addAction(plan, { goalId: g.id, stepId: aStep || null, title: aTitle, repeat: aRepeat, weekdays: aRepeat === 'semanal' ? aDays : undefined, date: aRepeat === 'una' ? aDate : undefined }, Date.now()));
        setATitle('');
      }}>
        <input value={aTitle} placeholder="Algo que puedas hacer en un día (p. ej. rodaje suave 30 min)" onChange={(e) => setATitle(e.target.value)} />
        <div className="row">
          <select value={aRepeat} onChange={(e) => setARepeat(e.target.value as Action['repeat'])}>
            <option value="semanal">Se repite</option>
            <option value="una">Una vez</option>
          </select>
          {aRepeat === 'semanal'
            ? <div className="days">{WEEKDAYS.map((d, i) => (
              <button type="button" key={d} className={`chip${aDays.includes(i) ? ' on' : ''}`} onClick={() => setADays(aDays.includes(i) ? aDays.filter((x) => x !== i) : [...aDays, i].sort())}>{d}</button>
            ))}</div>
            : <input type="date" value={aDate} onChange={(e) => setADate(e.target.value)} />}
          {steps.length > 0 && (
            <select value={aStep} onChange={(e) => setAStep(e.target.value)}>
              <option value="">Sin progresión</option>
              {steps.filter((s) => !s.done).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          )}
          <button type="submit" disabled={!aTitle.trim() || (aRepeat === 'semanal' && !aDays.length)}>Añadir acción</button>
        </div>
      </form>

      {g.metric && (
        <>
          <h2>Tracking de la métrica</h2>
          <form className="row" onSubmit={(e) => { e.preventDefault(); if (mValue === '') return; onChange(addMeasure(plan, g.id, today, Number(mValue), mNote.trim())); setMValue(''); setMNote(''); }}>
            <input type="number" step="any" value={mValue} placeholder={`Valor de hoy (${g.metric.unit})`} onChange={(e) => setMValue(e.target.value)} />
            <input className="grow" value={mNote} placeholder="Nota (opcional)" onChange={(e) => setMNote(e.target.value)} />
            <button type="submit">Registrar</button>
          </form>
          {ms.length > 0 && <Sparkline values={ms.map((m) => m.value)} start={g.metric.start} target={g.metric.target} />}
          <ul className="rows small">
            {ms.slice(-6).reverse().map((m) => (
              <li key={m.id} className="line">
                <span className="muted">{fmtDay(m.day)}</span><span>{m.value} {g.metric!.unit}</span><span className="muted">{m.note}</span>
                <span className="spacer" />
                <button type="button" className="icon danger" title="Borrar" onClick={() => onChange({ ...plan, measures: plan.measures.filter((x) => x.id !== m.id) })}>×</button>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="row">
        <select value={g.status} onChange={(e) => onChange(updateGoal(plan, g.id, { status: e.target.value as Goal['status'] }))}>
          <option value="activa">Activa</option><option value="pausada">Pausada</option><option value="cumplida">Cumplida</option><option value="descartada">Descartada</option>
        </select>
        <label className="field inline"><span>Fecha límite</span><input type="date" value={g.deadline} onChange={(e) => e.target.value && onChange(updateGoal(plan, g.id, { deadline: e.target.value }))} /></label>
        <span className="spacer" />
        <button type="button" className="ghost danger" onClick={() => { if (window.confirm(`¿Borrar «${g.title}» con sus progresiones, acciones y registros?`)) onChange(removeGoal(plan, g.id)); }}>Borrar meta</button>
      </div>
    </div>
  );
}

/** Evolución de la métrica: línea de los registros entre el valor inicial y el objetivo. */
function Sparkline({ values, start, target }: { values: number[]; start: number; target: number }) {
  const W = 600, H = 80, pad = 6;
  const lo = Math.min(start, target, ...values), hi = Math.max(start, target, ...values);
  const y = (v: number) => (hi === lo ? H / 2 : pad + (1 - (v - lo) / (hi - lo)) * (H - 2 * pad));
  const x = (i: number) => (values.length === 1 ? W / 2 : pad + (i / (values.length - 1)) * (W - 2 * pad));
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Evolución de la métrica">
      <line x1="0" x2={W} y1={y(target)} y2={y(target)} className="spark-target" />
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} className="spark-line" />
      {values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="3" className="spark-dot" />)}
    </svg>
  );
}
