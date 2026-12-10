import type { Area, Data, Note, Plan } from '../types';

/** Dónde viven los datos. La interfaz no sabe si es el navegador o Supabase: cambiar de uno a otro no toca pantallas. */
export interface Store {
  kind: 'local' | 'cloud';
  load(): Promise<Data>;
  saveNotes(notes: Note[]): Promise<void>;
  deleteNote(id: string): Promise<void>;
  saveAreas(areas: Area[]): Promise<void>;
  savePlan(plan: Plan): Promise<void>;
}
