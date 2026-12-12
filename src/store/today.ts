// Prácticas del día: el puente entre SSS y Excelsior (tabla public.sss_today, ver supabase/schema.sql).
// SSS crea y borra las filas. Excelsior las muestra en Hoy y solo escribe `done_at`.
import { sb } from './cloud';

export interface TodayRow {
  id: string;
  day: string; // YYYY-MM-DD
  goal_id: string;
  step_id: string;
  path_title: string;
  title: string;
  drill: string;
  xp: number;
  done_at: string | null;
}

/** XP por defecto de una práctica (decisión de Nicolas, 2026-12-12). */
export const DEFAULT_PRACTICE_XP = 15;

export async function listToday(userId: string, from: string, to = from): Promise<TodayRow[]> {
  const { data, error } = await sb().from('sss_today').select('id, day, goal_id, step_id, path_title, title, drill, xp, done_at')
    .eq('user_id', userId).gte('day', from).lte('day', to);
  if (error) throw new Error(error.message);
  return (data ?? []) as TodayRow[];
}

export async function putToday(userId: string, row: Omit<TodayRow, 'done_at'>): Promise<void> {
  const { error } = await sb().from('sss_today').upsert({ ...row, user_id: userId, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
}

export async function deleteToday(userId: string, id: string): Promise<void> {
  const { error } = await sb().from('sss_today').delete().eq('user_id', userId).eq('id', id);
  if (error) throw new Error(error.message);
}
