// Columna de Hoy: lo que elegiste hacer hoy, lo que quedó sin hacer y el aviso de revisión.
import type { Plan } from '../types';
import { isDone, missed, pendingReview, picksFor, toggleDone, togglePick } from '../lib/plan';

interface Props { plan: Plan; today: string; onChange: (p: Plan) => void; go: (v: 'arbol' | 'semana' | 'revision') => void }

export function TodayActions({ plan, today, onChange, go }: Props) {
  const list = picksFor(plan, today);
  const late = missed(plan, today);
  const review = pendingReview(plan, today);
  const goalOf = (id: string) => plan.goals.find((g) => g.id === id)?.title ?? '';
  const done = list.filter((a) => isDone(plan, a.id, today)).length;
  return (
    <div className="today">
      {review && (
        <button type="button" className="banner" onClick={() => go('revision')}>Revisión de la semana pendiente →</button>
      )}
      <div className="list-head">
        <h1>Hoy</h1>
        <span className="muted small">{list.length ? `${done}/${list.length} hechas` : ''}</span>
      </div>
      {!list.length && (
        <p className="muted small">No has elegido nada para hoy. <button type="button" className="link" onClick={() => go('arbol')}>Elegir en el skill tree</button> o <button type="button" className="link" onClick={() => go('semana')}>planificar la semana</button>.</p>
      )}
      <ul className="rows">
        {list.map((a) => (
          <li key={a.id} className="line">
            <input type="checkbox" checked={isDone(plan, a.id, today)} onChange={() => onChange(toggleDone(plan, a.id, today, Date.now()))} />
            <span><span className={isDone(plan, a.id, today) ? 'done' : ''}>{a.title}</span><br /><span className="muted small">{goalOf(a.goalId)}</span></span>
          </li>
        ))}
      </ul>
      {late.length > 0 && (
        <>
          <p className="muted small">Sin hacer estos días</p>
          <ul className="rows">
            {late.map(({ action, day }) => (
              <li key={`${action.id}-${day}`} className="line small">
                <span>{action.title}</span>
                <span className="spacer" />
                <button type="button" className="ghost small" onClick={() => onChange(togglePick(plan, action.id, today))}>Pasar a hoy</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
