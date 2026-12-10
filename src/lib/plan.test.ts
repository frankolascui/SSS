import { describe, expect, it } from 'vitest';
import {
  EMPTY_PLAN, addAction, addGoal, addMeasure, addStep, adherence, applyPicks, currentStep, expectedProgress, isDone, metricProgress,
  missed, mondayOf, pendingReview, picksFor, removeGoal, saveReview, suggestWeek, toggleDone, togglePick, warnings, weekday,
} from './plan';

const t0 = new Date('2026-12-01T10:00:00').getTime(); // martes

function base() {
  const { plan, goal } = addGoal(EMPTY_PLAN, { title: 'Correr 10 km en 50 min', areaId: 'fisica', why: '', deadline: '2027-12-01', metric: { unit: 'min', start: 65, target: 50 } }, t0);
  let p = addStep(plan, goal.id, '5 km seguidos', '2027-03-01');
  p = addAction(p, { goalId: goal.id, stepId: null, title: 'Rodaje 30 min', repeat: 'semanal', weekdays: [0, 2, 4] }, t0);
  return { p, goal, action: p.actions[0] };
}

describe('plan: de metas a acciones', () => {
  it('fechas: lunes = 0 y lunes de la semana', () => {
    expect(weekday('2026-12-07')).toBe(0);
    expect(mondayOf('2026-12-10')).toBe('2026-12-07');
  });

  it('nada entra en el día si el usuario no lo elige', () => {
    const { p, action } = base();
    expect(picksFor(p, '2026-12-07')).toEqual([]);
    const q = togglePick(p, action.id, '2026-12-07');
    expect(picksFor(q, '2026-12-07').map((a) => a.id)).toEqual([action.id]);
    expect(picksFor(togglePick(q, action.id, '2026-12-07'), '2026-12-07')).toEqual([]);
  });

  it('la propuesta semanal sigue la frecuencia y solo se aplica si el usuario quiere', () => {
    const { p } = base();
    const prop = suggestWeek(p, '2026-12-07');
    expect(prop.map((k) => k.day)).toEqual(['2026-12-07', '2026-12-09', '2026-12-11']);
    expect(p.picks).toEqual([]);
    expect(applyPicks(p, prop).picks).toHaveLength(3);
  });

  it('marcar hecho registra tracking; hacer algo no elegido también cuenta', () => {
    const { p, action } = base();
    const q = toggleDone(p, action.id, '2026-12-08', t0);
    expect(isDone(q, action.id, '2026-12-08')).toBe(true);
    expect(picksFor(q, '2026-12-08')).toHaveLength(1);
    expect(isDone(toggleDone(q, action.id, '2026-12-08', t0), action.id, '2026-12-08')).toBe(false);
  });

  it('cumplimiento = hechas / elegidas; pendientes de días anteriores', () => {
    const { p, goal, action } = base();
    let q = applyPicks(p, suggestWeek(p, '2026-12-07'));
    q = toggleDone(q, action.id, '2026-12-07', t0);
    expect(adherence(q, goal.id, '2026-12-07', '2026-12-13')).toEqual({ done: 1, due: 3, rate: 1 / 3 });
    expect(missed(q, '2026-12-10').map((x) => x.day)).toEqual(['2026-12-09']);
  });

  it('métrica: avance hacia un objetivo que baja, y ritmo esperado', () => {
    const { p, goal } = base();
    expect(metricProgress(p, goal)).toBeNull();
    const q = addMeasure(p, goal.id, '2026-12-10', 62);
    expect(metricProgress(q, goal)).toBeCloseTo(0.2);
    expect(expectedProgress(goal, '2026-12-01')).toBe(0);
    expect(expectedProgress(goal, '2027-12-01')).toBe(1);
  });

  it('progresión actual y avisos calculados', () => {
    const { p, goal } = base();
    expect(currentStep(p, goal.id)?.title).toBe('5 km seguidos');
    const w = warnings(p, goal, '2026-12-10');
    expect(w).toContain('Tiene métrica pero ningún registro.');
    expect(w).toContain('Esta semana no has elegido ninguna acción suya.');
  });

  it('revisión pendiente de la semana pasada hasta que se guarda', () => {
    const { p } = base();
    expect(pendingReview(p, '2026-12-03')).toBeNull(); // aún no hay una semana entera
    expect(pendingReview(p, '2026-12-10')).toBe('2026-11-30');
    const q = saveReview(p, { week: '2026-11-30', worked: 'a', failed: '', adjust: '', perGoal: {} }, t0);
    expect(pendingReview(q, '2026-12-10')).toBeNull();
  });

  it('borrar una meta borra lo que cuelga de ella', () => {
    const { p, goal, action } = base();
    const q = removeGoal(toggleDone(p, action.id, '2026-12-08', t0), goal.id);
    expect(q).toEqual({ ...EMPTY_PLAN });
  });
});
