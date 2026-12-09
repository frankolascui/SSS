import { describe, expect, it } from 'vitest';
import { DEFAULT_AREAS, addArea, areaPath, childrenOf, flatten, moveArea, removeArea } from './areas';

describe('skill tree', () => {
  it('los 6 ámbitos salen en el orden de prioridad', () => {
    expect(childrenOf(DEFAULT_AREAS, null).map((a) => a.name)).toEqual([
      'Salud y biología', 'Inteligencia en general', 'Propósito y emprendimiento', 'Relaciones sociales', 'Capacidad física', 'Hobbies y otras skills',
    ]);
  });

  it('añadir, mover y borrar subámbitos', () => {
    let a = addArea(DEFAULT_AREAS, 'salud', 'Sueño');
    a = addArea(a, 'salud', 'Nutrición');
    const [sueno, nutri] = childrenOf(a, 'salud');
    expect(areaPath(a, nutri.id)).toBe('Salud y biología › Nutrición');
    a = moveArea(a, nutri.id, -1);
    expect(childrenOf(a, 'salud').map((x) => x.name)).toEqual(['Nutrición', 'Sueño']);
    a = addArea(a, sueno.id, 'Regularidad');
    a = removeArea(a, sueno.id);
    expect(a.find((x) => x.name === 'Regularidad')).toBeUndefined();
    expect(childrenOf(a, 'salud').map((x) => [x.name, x.order])).toEqual([['Nutrición', 0]]);
  });

  it('no mueve más allá de los extremos ni crea nombres vacíos', () => {
    expect(moveArea(DEFAULT_AREAS, 'salud', -1)).toEqual(DEFAULT_AREAS);
    expect(addArea(DEFAULT_AREAS, null, '   ')).toBe(DEFAULT_AREAS);
  });

  it('orden de árbol para elegir ámbitos', () => {
    const a = addArea(DEFAULT_AREAS, 'salud', 'Sueño');
    expect(flatten(a).slice(0, 3).map((x) => x.name)).toEqual(['Salud y biología', 'Sueño', 'Inteligencia en general']);
  });
});
