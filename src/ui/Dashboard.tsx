// Hoy como panel: hora y saludo, tu propósito, lo que elegiste hacer hoy, la base por ámbito,
// la revisión, lo planeado para mañana y el diario del día.
import { useEffect, useState } from 'react';
import type { Area, Note, Plan } from '../types';
import { childrenOf } from '../lib/areas';
import { areaBase } from '../lib/habits';
import { addDays, isDone, missed, pendingReview, picksFor, toggleDone, togglePick } from '../lib/plan';
import { Editor } from './Editor';

type Go = (v: 'arbol' | 'semana' | 'revision' | 'base') => void;
interface Props {
  plan: Plan; areas: Area[]; today: string; journal: Note | null;
  onPlan: (p: Plan) => void; onNote: (n: Note) => void; onDeleteNote: (n: Note) => void; go: Go;
}

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(t); }, []);
  return now;
}

const greeting = (h: number) => (h < 6 ? 'Buenas noches' : h < 14 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches');
const shortDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').toUpperCase();

export function Dashboard({ plan, areas, today, journal, onPlan, onNote, onDeleteNote, go }: Props) {
  const now = useNow();
  const [purpose, setPurpose] = useState(plan.purpose ?? '');
  const list = picksFor(plan, today);
  const done = list.filter((a) => isDone(plan, a.id, today)).length;
  const late = missed(plan, today);
  const review = pendingReview(plan, today);
  const tomorrow = addDays(today, 1);
  const tomorrowList = picksFor(plan, tomorrow);
  const goalOf = (id: string) => plan.goals.find((g) => g.id === id)?.title ?? '';
  const h = now.getHours(), m = String(now.getMinutes()).padStart(2, '0');
  const bases = childrenOf(areas, null).map((a) => ({ area: a, b: areaBase(plan, areas, a.id, today) })).filter((x) => x.b.habits > 0);

  return (
    <section className="dash">
      <header className="dash-top">
        <div className="clock">{h % 12 || 12}:{m}<small>{h < 12 ? 'AM' : 'PM'}</small></div>
        <div className="greet">
          <span>{now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, (c) => c.toUpperCase())}</span>
          <strong>{greeting(h)}</strong>
        </div>
      </header>

      <div className="hero">
        <p className="label">Mi propósito</p>
        <input className="hero-text" value={purpose} placeholder="Escribe tu propósito" maxLength={40}
          onChange={(e) => setPurpose(e.target.value)} onBlur={() => purpose !== (plan.purpose ?? '') && onPlan({ ...plan, purpose: purpose.trim() })} />
      </div>

      <div className="dash-grid">
        <div className="col">
          <div className="card">
            <p className="label">Hoy · {shortDay(today)}</p>
            <div className="counter"><b>{done}</b><span>/ {list.length}</span><em>acciones hechas</em></div>
            {!list.length && <p className="muted">Aún no has elegido qué hacer hoy.</p>}
            <div>
              {list.map((a) => (
                <label key={a.id} className="task">
                  <input type="checkbox" className="round" checked={isDone(plan, a.id, today)} onChange={() => onPlan(toggleDone(plan, a.id, today, Date.now()))} />
                  <span><span className={`task-title${isDone(plan, a.id, today) ? ' done' : ''}`}>{a.title}</span><br /><span className="task-sub">{goalOf(a.goalId)}</span></span>
                </label>
              ))}
            </div>
            <div className="row"><button type="button" className="primary" onClick={() => go('arbol')}>+ Elegir del skill tree</button><button type="button" className="ghost" onClick={() => go('semana')}>Ver la semana</button></div>
          </div>

          {late.length > 0 && (
            <div className="card">
              <p className="label">Sin hacer estos días</p>
              {late.map(({ action, day }) => (
                <div key={`${action.id}-${day}`} className="line">
                  <span>{action.title}</span><span className="muted small">{shortDay(day)}</span><span className="spacer" />
                  <button type="button" className="ghost small" onClick={() => onPlan(togglePick(plan, action.id, today))}>Pasar a hoy</button>
                </div>
              ))}
            </div>
          )}

          <div className="card journal-card">
            <p className="label">Diario</p>
            {journal && <Editor key={journal.id} note={journal} areas={areas} onChange={onNote} onDelete={onDeleteNote} />}
          </div>
        </div>

        <div className="col">
          <div className="card">
            <p className="label">Tu día</p>
            <p className="big-msg">
              {review ? 'Tienes pendiente la revisión de la semana pasada. Empieza por ahí.'
                : !list.length ? 'Elige qué vas a hacer hoy: abre el skill tree y pulsa «Hoy».'
                  : done === list.length ? 'Todo lo elegido para hoy está hecho.'
                    : `Te quedan ${list.length - done} de ${list.length}. Empieza por la primera.`}
            </p>
            {review && <div><button type="button" className="teal" onClick={() => go('revision')}>Revisar</button></div>}
          </div>

          <div className="card">
            <p className="label">Base por ámbito</p>
            {!bases.length && <p className="muted small">Asigna tus hábitos de Excelsior a ámbitos en <button type="button" className="link" onClick={() => go('base')}>Base</button>.</p>}
            {bases.map(({ area, b }) => {
              const r = b.thisWeek ?? 0, C = 2 * Math.PI * 16;
              return (
                <div key={area.id} className="ring-row">
                  <svg className="ring" viewBox="0 0 40 40"><circle className="track" cx="20" cy="20" r="16" /><circle className={`val${r >= plan.stability.rate ? ' ok' : ''}`} cx="20" cy="20" r="16" strokeDasharray={`${Math.min(1, r) * C} ${C}`} /></svg>
                  <div><div className="ring-name">{area.name}</div><div className="task-sub">{b.thisWeek === null ? 'sin datos' : `${Math.round(r * 100)} % esta semana`} · racha {b.streak}/{plan.stability.weeks}</div></div>
                  <span className="spacer" />
                  <span className="pill">{b.phase === 'estable' ? 'Estable' : 'Base'}</span>
                </div>
              );
            })}
          </div>

          <div className="card">
            <div className="row"><p className="label">Planea mañana · {shortDay(tomorrow)}</p><span className="spacer" /><span className="pill">{tomorrowList.length} planeadas</span></div>
            {!tomorrowList.length && <p className="muted small" style={{ textAlign: 'center' }}>Aún no hay nada planeado para mañana.</p>}
            {tomorrowList.map((a) => <div key={a.id} className="line small"><span>{a.title}</span><span className="spacer" /><button type="button" className="icon danger" onClick={() => onPlan(togglePick(plan, a.id, tomorrow))}>×</button></div>)}
            <div><button type="button" onClick={() => go('arbol')}>+ Elegir para mañana</button></div>
          </div>
        </div>
      </div>
    </section>
  );
}
