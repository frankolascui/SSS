// Skill tree: 6 ámbitos en el orden de prioridad que fijó Nicolas, y los subámbitos que él añada.
import type { Area } from '../types';
import { uid } from './ids';

/** Los 6 ámbitos, de mayor a menor prioridad. Ids fijos para que local y nube coincidan. */
export const DEFAULT_AREAS: Area[] = [
  { id: 'salud', name: 'Salud y biología', parentId: null, order: 0 },
  { id: 'inteligencia', name: 'Inteligencia en general', parentId: null, order: 1 },
  { id: 'proposito', name: 'Propósito y emprendimiento', parentId: null, order: 2 },
  { id: 'relaciones', name: 'Relaciones sociales', parentId: null, order: 3 },
  { id: 'fisica', name: 'Capacidad física', parentId: null, order: 4 },
  { id: 'hobbies', name: 'Hobbies y otras skills', parentId: null, order: 5 },
];

export const childrenOf = (areas: Area[], parentId: string | null) =>
  areas.filter((a) => a.parentId === parentId).sort((a, b) => a.order - b.order);

export function addArea(areas: Area[], parentId: string | null, name: string): Area[] {
  const clean = name.trim();
  if (!clean) return areas;
  const order = childrenOf(areas, parentId).length;
  return [...areas, { id: uid(), name: clean, parentId, order }];
}

export function renameArea(areas: Area[], id: string, name: string): Area[] {
  const clean = name.trim();
  return clean ? areas.map((a) => (a.id === id ? { ...a, name: clean } : a)) : areas;
}

/** Borra el nodo y todo lo que cuelga de él; renumera a los hermanos. */
export function removeArea(areas: Area[], id: string): Area[] {
  const target = areas.find((a) => a.id === id);
  if (!target) return areas;
  const gone = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const a of areas) if (a.parentId && gone.has(a.parentId) && !gone.has(a.id)) { gone.add(a.id); grew = true; }
  }
  const rest = areas.filter((a) => !gone.has(a.id));
  return renumber(rest, target.parentId);
}

/** Sube (−1) o baja (+1) un nodo entre sus hermanos: así ordenas prioridades. */
export function moveArea(areas: Area[], id: string, dir: -1 | 1): Area[] {
  const a = areas.find((x) => x.id === id);
  if (!a) return areas;
  const sib = childrenOf(areas, a.parentId);
  const i = sib.findIndex((x) => x.id === id), j = i + dir;
  if (j < 0 || j >= sib.length) return areas;
  const swapped = sib.slice();
  [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
  const order = new Map(swapped.map((x, k) => [x.id, k]));
  return areas.map((x) => (order.has(x.id) ? { ...x, order: order.get(x.id)! } : x));
}

function renumber(areas: Area[], parentId: string | null): Area[] {
  const order = new Map(childrenOf(areas, parentId).map((x, k) => [x.id, k]));
  return areas.map((x) => (order.has(x.id) ? { ...x, order: order.get(x.id)! } : x));
}

/** Ruta legible de un nodo: «Salud y biología › Sueño». */
export function areaPath(areas: Area[], id: string): string {
  const out: string[] = [];
  let cur = areas.find((a) => a.id === id);
  while (cur) {
    out.unshift(cur.name);
    cur = cur.parentId ? areas.find((a) => a.id === cur!.parentId) : undefined;
  }
  return out.join(' › ');
}

/** Todos los nodos en orden de árbol (ámbito y debajo sus subámbitos), respetando la prioridad. */
export function flatten(areas: Area[], parentId: string | null = null): Area[] {
  return childrenOf(areas, parentId).flatMap((a) => [a, ...flatten(areas, a.id)]);
}
