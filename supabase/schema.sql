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
  creador_id uuid default auth.uid(),
  torneo_config jsonb,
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
  equipo text,
  pagado boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_jugadores_partido_created
  on public.jugadores (partido_id, created_at asc);

-- Políticas RLS abiertas para el MVP (sin autenticación de usuarios)
alter table public.partidos enable row level security;
alter table public.jugadores enable row level security;

drop policy if exists "MVP acceso abierto partidos" on public.partidos;
drop policy if exists "Lectura publica partidos" on public.partidos;
drop policy if exists "Crear partidos publico" on public.partidos;
drop policy if exists "Actualizar partidos creador" on public.partidos;
drop policy if exists "Eliminar partidos creador" on public.partidos;

create policy "Lectura publica partidos"
  on public.partidos
  for select
  to anon, authenticated
  using (true);

create policy "Crear partidos publico"
  on public.partidos
  for insert
  to anon, authenticated
  with check (true);

create policy "Actualizar partidos creador"
  on public.partidos
  for update
  to authenticated
  using (auth.uid() = creador_id)
  with check (auth.uid() = creador_id);

create policy "Eliminar partidos creador"
  on public.partidos
  for delete
  to authenticated
  using (auth.uid() = creador_id);

-- RPC segura para actualizar torneo con PIN de organizador desde otro celular
create or replace function public.actualizar_torneo_con_pin(
  p_partido_id uuid,
  p_pin text,
  p_torneo_config jsonb,
  p_fecha_hora timestamptz default null
)
returns void
language plpgsql
security definer
as $$
declare
  v_pin_admin text;
  v_pin_org text;
begin
  select pin_admin, torneo_config->>'pinOrganizador'
    into v_pin_admin, v_pin_org
    from public.partidos
   where id = p_partido_id;

  if v_pin_admin is null then
    raise exception 'Partido no encontrado';
  end if;

  if p_pin is distinct from v_pin_admin and (v_pin_org is null or p_pin is distinct from v_pin_org) then
    raise exception 'PIN de organizador incorrecto';
  end if;

  update public.partidos
     set torneo_config = p_torneo_config,
         fecha_hora = coalesce(p_fecha_hora, fecha_hora)
   where id = p_partido_id;
end;
$$;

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
