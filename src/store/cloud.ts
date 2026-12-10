// Modo cuenta: el mismo proyecto de Supabase que Excelsior (misma cuenta), con tablas propias de SSS.
// Las tablas se crean una vez con supabase/schema.sql.
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type { Area, Data, Note, Plan } from '../types';
import { EMPTY_PLAN } from '../lib/plan';
import { DEFAULT_AREAS } from '../lib/areas';
import type { Store } from './types';

// Valores públicos (los mismos que usa Excelsior): la seguridad la dan las reglas por fila de cada tabla.
const URL: string = import.meta.env.VITE_SUPABASE_URL ?? 'https://hvymuwscxxhsaymfkaup.supabase.co';
const KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh2eW11d3NjeHhoc2F5bWZrYXVwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTEyODk1ODQsImV4cCI6MjEwNjg2NTU4NH0.dqOBdJz2R4yTb7OszJxdq7bwmwpDX7FZsGpM7KxZ4nw';

let client: SupabaseClient | null = null;
export const sb = () => (client ??= createClient(URL, KEY, { auth: { storageKey: 'sss-auth' } }));

export async function currentSession(): Promise<Session | null> {
  const { data } = await sb().auth.getSession();
  return data.session;
}

// Acceso igual que Excelsior: email → código de un solo uso escrito en la app (sin contraseña ni enlace).
function friendly(err: { message: string; code?: string }, step: 'send' | 'verify'): string {
  const m = `${err.code ?? ''} ${err.message}`;
  if (/rate|too many|seconds/i.test(m)) return 'Has pedido demasiados códigos. Espera un poco y vuelve a intentarlo.';
  if (step === 'verify' && /expired|invalid|token|otp/i.test(m)) return 'Código incorrecto o caducado. Pide uno nuevo.';
  if (/fetch|network|load failed/i.test(m)) return 'No se pudo conectar con el servidor. Revisa tu conexión.';
  return `Algo falló al conectar con el servidor. (${err.message})`;
}

export async function sendCode(email: string): Promise<string | null> {
  const { error } = await sb().auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  return error ? friendly(error, 'send') : null;
}

export async function verifyCode(email: string, code: string): Promise<string | null> {
  const { error } = await sb().auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
  return error ? friendly(error, 'verify') : null;
}

export const signOut = () => sb().auth.signOut();

const BATCH = 200;

const missingTable = (e: { message: string; code?: string }) => e.code === '42P01' || e.code === 'PGRST205' || /relation .* does not exist|Could not find the table/i.test(e.message);

function explain(error: { message: string; code?: string } | null): never | void {
  if (!error) return;
  if (missingTable(error)) {
    throw new Error('Faltan las tablas de SSS en Supabase: ejecuta supabase/schema.sql en el SQL Editor.');
  }
  throw new Error(error.message);
}

export function cloudStore(userId: string): Store {
  let planTable = true;
  return {
    kind: 'cloud',
    async load(): Promise<Data> {
      const notes: Note[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb().from('sss_notes').select('data').eq('user_id', userId).range(from, from + 999);
        explain(error);
        notes.push(...(data ?? []).map((r) => r.data as Note));
        if (!data || data.length < 1000) break;
      }
      const { data: tree, error } = await sb().from('sss_tree').select('areas').eq('user_id', userId).maybeSingle();
      explain(error);
      // La tabla del plan llegó después: si aún no existe, el resto de la app sigue funcionando.
      const { data: planRow, error: planError } = await sb().from('sss_plan').select('plan').eq('user_id', userId).maybeSingle();
      if (planError && missingTable(planError)) planTable = false;
      else explain(planError);
      const plan = { ...EMPTY_PLAN, ...((planRow?.plan as Plan | undefined) ?? {}) };
      return { notes, areas: (tree?.areas as Area[] | undefined) ?? DEFAULT_AREAS, plan };
    },
    async saveNotes(changed) {
      for (let i = 0; i < changed.length; i += BATCH) {
        const rows = changed.slice(i, i + BATCH).map((n) => ({ user_id: userId, id: n.id, data: n, updated_at: new Date(n.updatedAt).toISOString() }));
        const { error } = await sb().from('sss_notes').upsert(rows);
        explain(error);
      }
    },
    async deleteNote(id) {
      const { error } = await sb().from('sss_notes').delete().eq('user_id', userId).eq('id', id);
      explain(error);
    },
    async saveAreas(areas) {
      const { error } = await sb().from('sss_tree').upsert({ user_id: userId, areas, updated_at: new Date().toISOString() });
      explain(error);
    },
    async savePlan(plan) {
      if (!planTable) throw new Error('Falta la tabla sss_plan: ejecuta de nuevo supabase/schema.sql en Supabase.');
      const { error } = await sb().from('sss_plan').upsert({ user_id: userId, plan, updated_at: new Date().toISOString() });
      explain(error);
    },
  };
}

/** Lee (solo lectura) la partida de Excelsior de la misma cuenta. SSS nunca escribe en ella. */
export async function readExcelsiorState(userId: string): Promise<unknown | null> {
  const { data, error } = await sb().from('saves').select('state').eq('user_id', userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.state ?? null;
}
