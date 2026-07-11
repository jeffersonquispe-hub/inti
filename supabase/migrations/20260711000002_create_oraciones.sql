-- Corpus de oraciones de referencia en Quechua Collao (few-shot NLU + oraciones complementarias)
create extension if not exists pg_trgm;

create table if not exists public.oraciones (
  id bigint generated always as identity primary key,
  quechua text not null,
  espanol text not null,
  emocion_original text,
  etiqueta_gold text,
  created_at timestamptz not null default now()
);

-- findRelatedOraciones busca por substring (ILIKE '%word%') en ambos idiomas
create index if not exists oraciones_quechua_trgm_idx
  on public.oraciones using gin (quechua gin_trgm_ops);
create index if not exists oraciones_espanol_trgm_idx
  on public.oraciones using gin (espanol gin_trgm_ops);

-- getFewShotExamples filtra por etiqueta_gold
create index if not exists oraciones_etiqueta_gold_idx
  on public.oraciones (etiqueta_gold);

alter table public.oraciones enable row level security;
