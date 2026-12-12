import { describe, expect, it } from 'vitest';
import { conflictCopy, fitsKeepalive, PlanConflict } from './sync';
import { newNote } from './notes';
import { EMPTY_PLAN } from './plan';

describe('conflictCopy', () => {
  const t = Date.UTC(2026, 11, 12, 13, 5);
  it('no crea copia si las dos versiones dicen lo mismo', () => {
    const a = newNote('nota', 1, { title: 'A', html: '<p>x</p>' });
    expect(conflictCopy(a, { ...a, updatedAt: 5 }, t)).toBeNull();
  });
  it('guarda tu versión como nota nueva con etiqueta', () => {
    const mine = newNote('nota', 1, { title: 'Idea', html: '<p>mía</p>', tags: ['x'] });
    const theirs = { ...mine, html: '<p>suya</p>' };
    const c = conflictCopy(mine, theirs, t)!;
    expect(c.id).not.toBe(mine.id);
    expect(c.html).toBe('<p>mía</p>');
    expect(c.title).toMatch(/^Idea \(copia en conflicto /);
    expect(c.tags).toEqual(['x', 'conflicto']);
  });
  it('una copia del diario pasa a nota y pierde el día', () => {
    const mine = newNote('diario', 1, { day: '2026-12-12', title: 'sábado', html: '<p>a</p>' });
    const c = conflictCopy(mine, { ...mine, html: '<p>b</p>' }, t)!;
    expect(c.kind).toBe('nota');
    expect(c.day).toBeUndefined();
  });
});

describe('sync', () => {
  it('PlanConflict lleva el plan de la nube', () => {
    const e = new PlanConflict(EMPTY_PLAN);
    expect(e).toBeInstanceOf(Error);
    expect(e.plan).toBe(EMPTY_PLAN);
  });
  it('keepalive solo para cuerpos pequeños', () => {
    expect(fitsKeepalive('x'.repeat(100))).toBe(true);
    expect(fitsKeepalive('x'.repeat(70_000))).toBe(false);
    expect(fitsKeepalive(undefined)).toBe(false);
  });
});
