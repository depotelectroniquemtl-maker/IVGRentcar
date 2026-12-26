-- Signature de la gérante, imprimée sur tous les contrats. Elle était un fichier public
-- (public/firma-…png) : elle vit maintenant ici, lisible seulement par le personnel connecté.
-- L'image n'est volontairement PAS dans cette migration ni ailleurs dans le dépôt : elle a été
-- insérée directement en base. Pour la remplacer (éditeur SQL Supabase) :
--   update public.signature_gerante set image = 'data:image/png;base64,…', updated_at = now();
create table public.signature_gerante (
  id smallint primary key default 1 check (id = 1),
  image text not null check (image like 'data:image/png;base64,%'),
  updated_at timestamptz not null default now()
);

comment on table public.signature_gerante is 'Signature de la gérante imprimée sur les contrats (une seule ligne, data URI PNG). Lecture réservée au personnel connecté ; jamais dans public/ ni dans le dépôt Git.';

alter table public.signature_gerante enable row level security;

revoke all on public.signature_gerante from anon;
revoke insert, update, delete, truncate, references, trigger on public.signature_gerante from authenticated;

create policy "signature_gerante_select_staff"
  on public.signature_gerante for select
  to authenticated
  using (public.est_staff());
