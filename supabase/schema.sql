-- PichangaPro MVP - Esquema de base de datos en Supabase

create extension if not exists "pgcrypto";

-- Tabla de partidos
create table if not exists public.partidos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  titulo text not null,
  cancha text not null,
  fecha_hora timestamptz not null,
  cupo_maximo integer not null check (cupo_maximo > 0),
  costo_total numeric(10, 2) not null default 0 check (costo_total >= 0),
  pin_admin text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_partidos_codigo on public.partidos (codigo);

-- Tabla de jugadores inscritos en un partido
create table if not exists public.jugadores (
  id uuid primary key default gen_random_uuid(),
  partido_id uuid not null references public.partidos (id) on delete cascade,
  nombre text not null,
  nivel integer not null check (nivel between 1 and 5),
  es_arquero boolean not null default false,
  equipo text check (equipo in ('A', 'B')),
  pagado boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_jugadores_partido_created
  on public.jugadores (partido_id, created_at asc);

-- Políticas RLS abiertas para el MVP (sin autenticación de usuarios)
alter table public.partidos enable row level security;
alter table public.jugadores enable row level security;

drop policy if exists "MVP acceso abierto partidos" on public.partidos;
create policy "MVP acceso abierto partidos"
  on public.partidos
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "MVP acceso abierto jugadores" on public.jugadores;
create policy "MVP acceso abierto jugadores"
  on public.jugadores
  for all
  to anon, authenticated
  using (true)
  with check (true);

-- Habilitar Realtime para actualizaciones en vivo
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'partidos'
  ) then
    alter publication supabase_realtime add table public.partidos;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'jugadores'
  ) then
    alter publication supabase_realtime add table public.jugadores;
  end if;
end
$$;
