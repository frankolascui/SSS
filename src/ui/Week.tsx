// La semana: lo que elegiste para cada día. Puedes pedir una propuesta según la frecuencia de cada acción y decidir si la aplicas.
import { useState } from 'react';
import type { Plan } from '../types';
import { addDays, applyPicks, isDone, mondayOf, picksFor, suggestWeek, toggleDone, togglePick } from '../lib/plan';
import { dayKey } from '../lib/ids';

interface Props { plan: Plan; onChange: (p: Plan) => void; go: (v: 'arbol') => void }

export function Week({ plan, onChange, go }: Props) {
  const today = dayKey(Date.now());
  const [monday, setMonday] = useState(mondayOf(today));
  const proposal = suggestWeek(plan, monday).filter((k) => k.day >= today);
  const goalOf = (id: string) => plan.goals.find((g) => g.id === id)?.title ?? '';
  const label = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <section className="page wide">
      <header className="page-head">
        <h1>Semana</h1>
        <div className="row">
          <button type="button" className="ghost" onClick={() => setMonday(addDays(monday, -7))}>← Anterior</button>
          <span className="muted">{label(monday)} – {label(addDays(monday, 6))}</span>
          <button type="button" className="ghost" onClick={() => setMonday(addDays(monday, 7))}>Siguiente →</button>
          <span className="spacer" />
          <button type="button" onClick={() => go('arbol')}>Elegir en el skill tree</button>
          <button type="button" disabled={!proposal.length} title="Rellena con la frecuencia que pusiste a cada acción"
            onClick={() => { if (window.confirm(`Añadir ${proposal.length} acciones según su frecuencia sugerida?`)) onChange(applyPicks(plan, proposal)); }}>
            Proponer según frecuencia ({proposal.length})
          </button>
        </div>
      </header>
      <div className="week">
        {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => {
          const list = picksFor(plan, day);
          return (
            <div key={day} className={`week-day${day === today ? ' today' : ''}${day < today ? ' past' : ''}`}>
              <p className="week-label">{label(day)}</p>
              <ul className="rows">
                {list.map((a) => (
                  <li key={a.id} className="week-item">
                    <input type="checkbox" checked={isDone(plan, a.id, day)} disabled={day > today} onChange={() => onChange(toggleDone(plan, a.id, day, Date.now()))} />
                    <span><span className={isDone(plan, a.id, day) ? 'done' : ''}>{a.title}</span><br /><span className="muted small">{goalOf(a.goalId)}</span></span>
                    <button type="button" className="icon danger" title="Quitar de este día" onClick={() => onChange(togglePick(plan, a.id, day))}>×</button>
                  </li>
                ))}
              </ul>
              {!list.length && <p className="muted small">—</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
