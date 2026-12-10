import { describe, expect, it } from 'vitest';
import { DEFAULT_AREAS, addArea } from './areas';
import { EMPTY_PLAN } from './plan';
import { areaBase, areaWeek, habitWeek, linkHabit, setPhase, snapshotFrom, snapshotFromBackup, weeklyTarget } from './habits';
import type { Plan } from '../types';

const created = new Date('2026-11-01T10:00:00').getTime();
// Semanas (lunes): 9, 16, 23 y 30 nov; hoy jueves 10 dic → semana actual 7 dic.
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => new Date(new Date(`${from}T12:00:00`).getTime() + i * 864e5).toISOString().slice(0, 10));

function setup(): { plan: Plan; areas: typeof DEFAULT_AREAS } {
  const areas = addArea(DEFAULT_AREAS, 'salud', 'Piel');
  const piel = areas.find((a) => a.name === 'Piel')!;
  const state = {
    habits: [
      { id: 'skin', name: 'Skincare', frequency: 'daily', createdAt: created },
      { id: 'gym', name: 'Entreno', frequency: 'weekly', perWeek: 5, createdAt: created },
    ],
    habitCompletions: [
      ...['2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'].flatMap((m) => days(m, 7)).map((day) => ({ habitId: 'skin', day })),
      ...days('2026-11-30', 3).map((day) => ({ habitId: 'gym', day })),
    ],
  };
  let plan: Plan = { ...EMPTY_PLAN, excelsior: snapshotFrom(state, 'nube', 0) };
  plan = linkHabit(plan, 'skin', piel.id);
  plan = linkHabit(plan, 'gym', 'fisica');
  return { plan, areas };
}

describe('base: hábitos de Excelsior por ámbito', () => {
  it('lee la copia de Excelsior y rechaza otras', () => {
    expect(() => snapshotFromBackup('{"app":"otra"}', 0)).toThrow('No es una copia de Excelsior.');
    const s = snapshotFromBackup(JSON.stringify({ app: 'excelsior', state: { habits: [{ id: 'a', name: 'Leer', frequency: 'daily', createdAt: 1 }], habitCompletions: [] } }), 0);
    expect(s.habits).toHaveLength(1);
  });

  it('objetivo semanal y marcas topadas', () => {
    const { plan } = setup();
    const [skin, gym] = plan.excelsior!.habits;
    expect(weeklyTarget(skin)).toBe(7);
    expect(weeklyTarget(gym)).toBe(5);
    expect(habitWeek(plan.excelsior!, gym, '2026-11-30')).toEqual({ done: 3, target: 5 });
    expect(habitWeek(plan.excelsior!, gym, '2026-10-26')).toBeNull(); // aún no existía
  });

  it('un ámbito suma sus subámbitos', () => {
    const { plan, areas } = setup();
    expect(areaWeek(plan, areas, 'salud', '2026-11-30')).toBe(1);
    expect(areaWeek(plan, areas, 'fisica', '2026-11-30')).toBe(0.6);
    expect(areaWeek(plan, areas, 'relaciones', '2026-11-30')).toBeNull();
  });

  it('propone estable tras N semanas seguidas; la fase la pones tú', () => {
    const { plan, areas } = setup();
    const salud = areaBase(plan, areas, 'salud', '2026-12-10');
    expect(salud.streak).toBe(4);
    expect(salud.meets).toBe(true);
    expect(salud.phase).toBe('base');
    expect(areaBase(plan, areas, 'fisica', '2026-12-10').meets).toBe(false);
    expect(areaBase(setPhase(plan, 'salud', 'estable', '2026-12-10'), areas, 'salud', '2026-12-10').phase).toBe('estable');
  });
});
