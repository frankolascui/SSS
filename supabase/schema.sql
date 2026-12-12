-- SSS: ejecutar UNA vez en Supabase → SQL Editor (el mismo proyecto que Excelsior).
-- No toca ninguna tabla de Excelsior: todo lleva el prefijo sss_.

-- Notas, ideas y entradas de diario: una fila por nota.
create table if not exists public.sss_notes (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Skill tree: una fila por persona con sus ámbitos y subámbitos.
create table if not exists public.sss_tree (
  user_id uuid primary key references auth.users (id) on delete cascade,
  areas jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.sss_notes enable row level security;
alter table public.sss_tree enable row level security;

-- Cada persona solo ve y escribe lo suyo.
drop policy if exists "sss: leer mis notas" on public.sss_notes;
create policy "sss: leer mis notas" on public.sss_notes for select using (auth.uid() = user_id);
drop policy if exists "sss: crear mis notas" on public.sss_notes;
create policy "sss: crear mis notas" on public.sss_notes for insert with check (auth.uid() = user_id);
drop policy if exists "sss: editar mis notas" on public.sss_notes;
create policy "sss: editar mis notas" on public.sss_notes for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "sss: borrar mis notas" on public.sss_notes;
create policy "sss: borrar mis notas" on public.sss_notes for delete using (auth.uid() = user_id);

drop policy if exists "sss: leer mi árbol" on public.sss_tree;
create policy "sss: leer mi árbol" on public.sss_tree for select using (auth.uid() = user_id);
drop policy if exists "sss: crear mi árbol" on public.sss_tree;
create policy "sss: crear mi árbol" on public.sss_tree for insert with check (auth.uid() = user_id);
drop policy if exists "sss: editar mi árbol" on public.sss_tree;
create policy "sss: editar mi árbol" on public.sss_tree for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Metas, progresiones, acciones, tracking y revisiones: una fila por persona.
-- (Añadida el 2026-12-10: si ya ejecutaste lo anterior, ejecutar todo el archivo de nuevo es seguro.)
create table if not exists public.sss_plan (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.sss_plan enable row level security;

drop policy if exists "sss: leer mi plan" on public.sss_plan;
drop policy if exists "sss: crear mi plan" on public.sss_plan;
drop policy if exists "sss: editar mi plan" on public.sss_plan;
create policy "sss: leer mi plan" on public.sss_plan for select using (auth.uid() = user_id);
create policy "sss: crear mi plan" on public.sss_plan for insert with check (auth.uid() = user_id);
create policy "sss: editar mi plan" on public.sss_plan for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- 2026-12-12 · Datos a salvo entre dispositivos y prácticas del día.
-- Re-ejecutable. No toca tablas de Excelsior.
-- ============================================================================

-- 1) Versión del plan: cada guardado sube `rev`. Si otra pestaña o dispositivo guardó antes,
--    el guardado no pisa nada y la app recarga el plan nuevo.
alter table public.sss_plan add column if not exists rev bigint not null default 0;

create or replace function public.sss_save_plan(p_plan jsonb, p_rev bigint)
returns bigint
language plpgsql
security invoker
set search_path = public
as $$
declare
  me uuid := auth.uid();
  saved bigint;
begin
  if me is null then raise exception 'Sin sesión'; end if;
  insert into public.sss_plan (user_id, plan, rev, updated_at)
  values (me, p_plan, 1, now())
  on conflict (user_id) do update
    set plan = excluded.plan, rev = public.sss_plan.rev + 1, updated_at = now()
    where public.sss_plan.rev = p_rev
  returning rev into saved;
  return saved; -- null = la versión de la nube es más nueva: no se guardó
end;
$$;

-- 2) Notas: solo se guarda si la versión de la nube no es más nueva.
--    p_rows = [{ "id": "...", "data": {...}, "updated_at": "2026-12-12T10:00:00Z" }, ...]
--    Devuelve los ids que NO se guardaron porque la nube tenía una versión más nueva.
drop function if exists public.sss_save_notes(jsonb);
create function public.sss_save_notes(p_rows jsonb)
returns text[]
language plpgsql
security invoker
set search_path = public
as $$
declare
  me uuid := auth.uid();
  stale text[];
begin
  if me is null then raise exception 'Sin sesión'; end if;
  insert into public.sss_notes (user_id, id, data, updated_at)
  select me, r->>'id', r->'data', (r->>'updated_at')::timestamptz
  from jsonb_array_elements(p_rows) r
  on conflict (user_id, id) do update
    set data = excluded.data, updated_at = excluded.updated_at
    where public.sss_notes.updated_at <= excluded.updated_at;
  select coalesce(array_agg(n.id), '{}') into stale
  from jsonb_array_elements(p_rows) r
  join public.sss_notes n on n.user_id = me and n.id = r->>'id'
  where n.updated_at > (r->>'updated_at')::timestamptz;
  return stale;
end;
$$;

revoke execute on function public.sss_save_plan(jsonb, bigint) from public, anon;
revoke execute on function public.sss_save_notes(jsonb) from public, anon;
grant execute on function public.sss_save_plan(jsonb, bigint) to authenticated;
grant execute on function public.sss_save_notes(jsonb) to authenticated;

-- 3) Prácticas del día: el puente entre SSS y Excelsior.
--    SSS crea la fila al pulsar «Practicar hoy» en un paso de un camino y la borra si la quitas.
--    Excelsior la muestra en Hoy y solo escribe `done_at` al marcarla hecha (y lo vacía al deshacer).
create table if not exists public.sss_today (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  day date not null,
  goal_id text not null,
  step_id text not null,
  path_title text not null default '',
  title text not null,
  drill text not null default '',
  xp integer not null default 15 check (xp between 0 and 100),
  done_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists sss_today_user_day on public.sss_today (user_id, day);

alter table public.sss_today enable row level security;

drop policy if exists "sss: leer mis prácticas" on public.sss_today;
drop policy if exists "sss: crear mis prácticas" on public.sss_today;
drop policy if exists "sss: editar mis prácticas" on public.sss_today;
drop policy if exists "sss: borrar mis prácticas" on public.sss_today;
create policy "sss: leer mis prácticas" on public.sss_today for select using (auth.uid() = user_id);
create policy "sss: crear mis prácticas" on public.sss_today for insert with check (auth.uid() = user_id);
create policy "sss: editar mis prácticas" on public.sss_today for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "sss: borrar mis prácticas" on public.sss_today for delete using (auth.uid() = user_id);
