-- Retroalimentación human-in-the-loop de docentes sobre las respuestas de Inti
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  "timestamp" timestamptz not null default now(),
  user_message text not null,
  ai_response text not null,
  detected_sentiment text,
  detected_topic text,
  detected_lang text,
  feedback_type text not null,
  feedback_comment text,
  corrected_sentiment text,
  corrected_topic text
);

create index if not exists feedback_timestamp_idx
  on public.feedback ("timestamp" desc);

alter table public.feedback enable row level security;
