import type { Area, Data, Note, Plan } from '../types';

/** Dónde viven los datos. La interfaz no sabe si es el navegador o Supabase: cambiar de uno a otro no toca pantallas. */
export interface Store {
  kind: 'local' | 'cloud';
  load(): Promise<Data>;
  /** Guarda las notas. Devuelve las que en la nube ya eran más nuevas (no se guardaron): la app las carga y conserva tu versión como copia. */
  saveNotes(notes: Note[]): Promise<Note[]>;
  deleteNote(id: string): Promise<void>;
  saveAreas(areas: Area[]): Promise<void>;
  /** Lanza PlanConflict (lib/sync) si otra pestaña o dispositivo guardó antes. */
  savePlan(plan: Plan): Promise<void>;
  /** El plan de la nube si es más nuevo que el último que cargaste o guardaste; si no, null. */
  refreshPlan?(): Promise<Plan | null>;
}
