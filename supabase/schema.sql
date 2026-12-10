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
