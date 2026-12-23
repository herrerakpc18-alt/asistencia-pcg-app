-- AEGIS GPS · Geocercas de Corredor Carretero y Anti-rebote
create table if not exists public.gps_corredores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  servicio text,
  ruta_geometria_json jsonb not null,       -- [[lat, lng], ...] ajustada a vialidades
  tolerancia_m integer not null default 250 check (tolerancia_m >= 20),
  lecturas_gracia integer not null default 3 check (lecturas_gracia >= 1),
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);

alter table public.gps_corredores enable row level security;
drop policy if exists "gps_corredores_read" on public.gps_corredores;
create policy "gps_corredores_read" on public.gps_corredores for select to anon, authenticated using (true);
drop policy if exists "gps_corredores_write" on public.gps_corredores;
create policy "gps_corredores_write" on public.gps_corredores for all to anon, authenticated using (true) with check (true);
