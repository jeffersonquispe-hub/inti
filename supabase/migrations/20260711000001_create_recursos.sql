-- Corpus manager: recursos validados (vocabulario y micro-recursos por tema)
create table if not exists public.recursos (
  id_tema text primary key,
  alias jsonb not null default '[]'::jsonb,
  vocabulario jsonb not null default '[]'::jsonb,
  micro_recursos jsonb not null default '[]'::jsonb,
  fuente text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Mantiene updated_at al día en cada UPDATE
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_recursos_updated_at on public.recursos;
create trigger set_recursos_updated_at
  before update on public.recursos
  for each row
  execute function public.set_updated_at();

-- El backend accede con la service_role key (bypassa RLS); se niega
-- acceso público por defecto como defensa en profundidad.
alter table public.recursos enable row level security;
