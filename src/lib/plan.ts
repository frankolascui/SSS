// De metas a acciones del día: descomponer, saber qué toca hoy, medir y revisar. Funciones puras.
import type { Action, ActionLog, Goal, Measure, Pick, Plan, Review, Step } from '../types';
import { dayKey, uid } from './ids';

export const EMPTY_PLAN: Plan = { goals: [], steps: [], actions: [], picks: [], logs: [], measures: [], reviews: [], habitAreas: {}, phases: {}, stability: { rate: 0.8, weeks: 4 } };
export const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const noon = (day: string) => new Date(`${day}T12:00:00`).getTime();
export const addDays = (day: string, n: number) => dayKey(noon(day) + n * 864e5);
/** 0 = lunes … 6 = domingo. */
export const weekday = (day: string) => (new Date(noon(day)).getDay() + 6) % 7;
export const mondayOf = (day: string) => addDays(day, -weekday(day));
export const daysBetween = (a: string, b: string) => Math.round((noon(b) - noon(a)) / 864e5);

// ---------- Crear y editar ----------

export function addGoal(p: Plan, g: Omit<Goal, 'id' | 'createdAt' | 'status'>, now: number): { plan: Plan; goal: Goal } {
  const goal: Goal = { ...g, id: uid(), status: 'activa', createdAt: now };
  return { plan: { ...p, goals: [...p.goals, goal] }, goal };
}

export const updateGoal = (p: Plan, id: string, patch: Partial<Goal>): Plan => ({ ...p, goals: p.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) });

/** Borra la meta y todo lo que cuelga de ella (progresiones, acciones, registros). */
export function removeGoal(p: Plan, id: string): Plan {
  const actionIds = new Set(p.actions.filter((a) => a.goalId === id).map((a) => a.id));
  return {
    ...p,
    goals: p.goals.filter((g) => g.id !== id),
    steps: p.steps.filter((s) => s.goalId !== id),
    actions: p.actions.filter((a) => a.goalId !== id),
    picks: p.picks.filter((k) => !actionIds.has(k.actionId)),
    logs: p.logs.filter((l) => !actionIds.has(l.actionId)),
    measures: p.measures.filter((m) => m.goalId !== id),
  };
}

export function addStep(p: Plan, goalId: string, title: string, due: string): Plan {
  if (!title.trim()) return p;
  const order = p.steps.filter((s) => s.goalId === goalId).length;
  return { ...p, steps: [...p.steps, { id: uid(), goalId, title: title.trim(), due, done: false, order }] };
}

export const updateStep = (p: Plan, id: string, patch: Partial<Step>): Plan => ({ ...p, steps: p.steps.map((s) => (s.id === id ? { ...s, ...patch } : s)) });

export function removeStep(p: Plan, id: string): Plan {
  return { ...p, steps: p.steps.filter((s) => s.id !== id), actions: p.actions.map((a) => (a.stepId === id ? { ...a, stepId: null } : a)) };
}

/** Progresiones de una meta, por fecha. */
export const stepsOf = (p: Plan, goalId: string) => p.steps.filter((s) => s.goalId === goalId).sort((a, b) => a.due.localeCompare(b.due) || a.order - b.order);

/** La progresión en curso: la primera sin hacer. */
export const currentStep = (p: Plan, goalId: string) => stepsOf(p, goalId).find((s) => !s.done);

export function addAction(p: Plan, a: Omit<Action, 'id' | 'createdAt' | 'active'>, now: number): Plan {
  if (!a.title.trim()) return p;
  if (a.repeat === 'semanal' && !a.weekdays?.length) return p;
  if (a.repeat === 'una' && !a.date) return p;
  return { ...p, actions: [...p.actions, { ...a, title: a.title.trim(), id: uid(), active: true, createdAt: now }] };
}

export const updateAction = (p: Plan, id: string, patch: Partial<Action>): Plan => ({ ...p, actions: p.actions.map((a) => (a.id === id ? { ...a, ...patch } : a)) });

export function removeAction(p: Plan, id: string): Plan {
  return { ...p, actions: p.actions.filter((a) => a.id !== id), picks: p.picks.filter((k) => k.actionId !== id), logs: p.logs.filter((l) => l.actionId !== id) };
}

// ---------- Qué hacer hoy y esta semana: lo decide el usuario ----------

const goalLive = (p: Plan, goalId: string) => p.goals.find((g) => g.id === goalId)?.status === 'activa';

/** ¿Sugiere esta acción ese día? Recurrentes: sus días de la semana. Puntuales: su fecha. Solo es una propuesta. */
export function isSuggested(a: Action, day: string): boolean {
  if (!a.active) return false;
  if (a.repeat === 'una') return a.date === day;
  return !!a.weekdays?.includes(weekday(day));
}

export const isPicked = (p: Plan, actionId: string, day: string) => p.picks.some((k) => k.actionId === actionId && k.day === day);
export const isDone = (p: Plan, actionId: string, day: string) => p.logs.some((l) => l.actionId === actionId && l.day === day);

export function togglePick(p: Plan, actionId: string, day: string): Plan {
  if (isPicked(p, actionId, day)) {
    return { ...p, picks: p.picks.filter((k) => !(k.actionId === actionId && k.day === day)), logs: p.logs.filter((l) => !(l.actionId === actionId && l.day === day)) };
  }
  return { ...p, picks: [...p.picks, { actionId, day } satisfies Pick] };
}

/** Lo que elegiste para ese día, de metas activas, en el orden en que lo elegiste. */
export function picksFor(p: Plan, day: string): Action[] {
  const ids = p.picks.filter((k) => k.day === day).map((k) => k.actionId);
  return ids.map((id) => p.actions.find((a) => a.id === id)).filter((a): a is Action => !!a && goalLive(p, a.goalId));
}

/** Acciones elegidas en días pasados que no se hicieron (de la última semana), para reprogramarlas si quieres. */
export function missed(p: Plan, today: string): { action: Action; day: string }[] {
  const from = addDays(today, -7);
  return p.picks
    .filter((k) => k.day >= from && k.day < today && !isDone(p, k.actionId, k.day))
    .map((k) => ({ action: p.actions.find((a) => a.id === k.actionId), day: k.day }))
    .filter((x): x is { action: Action; day: string } => !!x.action && goalLive(p, x.action.goalId) && !isPicked(p, x.action.id, today));
}

/** Propuesta para la semana a partir de las sugerencias de cada acción. No cambia nada: el usuario decide si la aplica. */
export function suggestWeek(p: Plan, monday: string): Pick[] {
  const out: Pick[] = [];
  for (let i = 0; i < 7; i++) {
    const day = addDays(monday, i);
    for (const a of p.actions) if (goalLive(p, a.goalId) && isSuggested(a, day) && !isPicked(p, a.id, day)) out.push({ actionId: a.id, day });
  }
  return out;
}

export const applyPicks = (p: Plan, picks: Pick[]): Plan => ({ ...p, picks: [...p.picks, ...picks.filter((k) => !isPicked(p, k.actionId, k.day))] });

/** Marcar hecha (o deshacer). Hacer algo no elegido también cuenta: queda elegido y hecho. */
export function toggleDone(p: Plan, actionId: string, day: string, now: number): Plan {
  if (isDone(p, actionId, day)) return { ...p, logs: p.logs.filter((l) => !(l.actionId === actionId && l.day === day)) };
  const picked = isPicked(p, actionId, day) ? p : { ...p, picks: [...p.picks, { actionId, day }] };
  return { ...picked, logs: [...picked.logs, { actionId, day, at: now } satisfies ActionLog] };
}

// ---------- Tracking ----------

export function addMeasure(p: Plan, goalId: string, day: string, value: number, note = ''): Plan {
  if (!Number.isFinite(value)) return p;
  return { ...p, measures: [...p.measures, { id: uid(), goalId, day, value, note } satisfies Measure] };
}

export const measuresOf = (p: Plan, goalId: string) => p.measures.filter((m) => m.goalId === goalId).sort((a, b) => a.day.localeCompare(b.day));

/** Avance de la métrica (0–1, puede pasarse de 1 o bajar de 0): (último − inicial) / (objetivo − inicial). Null sin métrica o sin datos. */
export function metricProgress(p: Plan, g: Goal): number | null {
  if (!g.metric) return null;
  const ms = measuresOf(p, g.id);
  if (!ms.length) return null;
  const span = g.metric.target - g.metric.start;
  if (span === 0) return null;
  return (ms[ms.length - 1].value - g.metric.start) / span;
}

/** Avance esperado si fuera en línea recta desde que se creó hasta la fecha límite (0–1). */
export function expectedProgress(g: Goal, day: string): number {
  const total = daysBetween(dayKey(g.createdAt), g.deadline);
  if (total <= 0) return 1;
  return Math.min(1, Math.max(0, daysBetween(dayKey(g.createdAt), day) / total));
}

/** Cumplimiento en una ventana: hechas / elegidas (lo que decidiste hacer). Null si no elegiste nada. */
export function adherence(p: Plan, goalId: string, from: string, to: string): { done: number; due: number; rate: number | null } {
  const mine = new Set(p.actions.filter((a) => a.goalId === goalId).map((a) => a.id));
  const ks = p.picks.filter((k) => mine.has(k.actionId) && k.day >= from && k.day <= to);
  const done = ks.filter((k) => isDone(p, k.actionId, k.day)).length;
  return { done, due: ks.length, rate: ks.length ? done / ks.length : null };
}

// ---------- Revisión ----------

export const reviewOf = (p: Plan, week: string) => p.reviews.find((r) => r.week === week);

export function saveReview(p: Plan, r: Omit<Review, 'at'>, now: number): Plan {
  return { ...p, reviews: [...p.reviews.filter((x) => x.week !== r.week), { ...r, at: now }] };
}

/** La revisión que toca: la de la semana pasada si no está hecha (se revisa lo ya vivido). */
export function pendingReview(p: Plan, today: string): string | null {
  if (!p.goals.some((g) => g.status === 'activa')) return null;
  const last = addDays(mondayOf(today), -7);
  const firstGoal = p.goals.reduce((m, g) => Math.min(m, g.createdAt), Infinity);
  if (dayKey(firstGoal) > addDays(last, 6)) return null; // aún no hay una semana entera con metas
  return reviewOf(p, last) ? null : last;
}

/** Avisos para la revisión, calculados (no opiniones): metas sin acciones, retrasadas, sin medir, progresiones vencidas. */
export function warnings(p: Plan, g: Goal, today: string): string[] {
  const out: string[] = [];
  if (!p.actions.some((a) => a.goalId === g.id && a.active)) out.push('No tiene acciones: no hay nada concreto que hacer por ella.');
  else if (adherence(p, g.id, mondayOf(today), addDays(mondayOf(today), 6)).due === 0) out.push('Esta semana no has elegido ninguna acción suya.');
  const prog = metricProgress(p, g), exp = expectedProgress(g, today);
  if (g.metric && prog === null) out.push('Tiene métrica pero ningún registro.');
  if (prog !== null && prog < exp - 0.1) out.push(`Va por debajo del ritmo: ${Math.round(prog * 100)} % hecho frente a ${Math.round(exp * 100)} % del tiempo.`);
  const late = stepsOf(p, g.id).filter((s) => !s.done && s.due && s.due < today);
  if (late.length) out.push(`${late.length === 1 ? 'Una progresión vencida' : `${late.length} progresiones vencidas`}: ${late.map((s) => s.title).join(', ')}.`);
  const ms = measuresOf(p, g.id);
  if (g.metric && ms.length && daysBetween(ms[ms.length - 1].day, today) > 14) out.push('Más de 14 días sin medir.');
  return out;
}
