// Parte del skill tree: bajo cada ámbito, sus metas y todo lo que puedes hacer por ellas.
// Desde aquí eliges qué va a hoy y a cada día de esta semana.
import type { Plan } from '../types';
import { WEEKDAYS, addDays, isDone, isPicked, togglePick } from '../lib/plan';

interface Props { plan: Plan; areaId: string; today: string; monday: string; onChange: (p: Plan) => void }

export function AreaCatalog({ plan, areaId, today, monday, onChange }: Props) {
  const goals = plan.goals.filter((g) => g.areaId === areaId && g.status === 'activa');
  if (!goals.length) return null;
  return (
    <ul className="catalog">
      {goals.map((g) => {
        const actions = plan.actions.filter((a) => a.goalId === g.id && a.active);
        return (
          <li key={g.id}>
            <p className="cat-goal">◇ {g.title}</p>
            {!actions.length && <p className="muted small cat-empty">Sin acciones todavía: añádelas en Metas.</p>}
            <ul className="rows">
              {actions.map((a) => (
                <li key={a.id} className="line cat-action">
                  <span>{a.title}</span>
                  <span className="spacer" />
                  <button type="button" className={`chip${isPicked(plan, a.id, today) ? ' on' : ''}`} title="Elegir para hoy" onClick={() => onChange(togglePick(plan, a.id, today))}>Hoy</button>
                  <span className="days">
                    {WEEKDAYS.map((d, i) => {
                      const day = addDays(monday, i);
                      const on = isPicked(plan, a.id, day), done = isDone(plan, a.id, day);
                      return <button type="button" key={d} disabled={day < today && !on} title={day}
                        className={`chip day${on ? ' on' : ''}${done ? ' done' : ''}${day === today ? ' today' : ''}`}
                        onClick={() => onChange(togglePick(plan, a.id, day))}>{d}</button>;
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
