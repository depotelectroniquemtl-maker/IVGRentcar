-- Numéro unique des contrats imprimés en blanc (affiché V-0001, V-0002…), commun aux
-- 3 modèles (automovil, quad, pasola). Le préfixe « V- » (ajouté à l'affichage) ne peut
-- jamais être confondu avec un numéro de réservation (reservations.numero, entier seul).
-- Une ligne = un numéro attribué ; aucune donnée client, aucune réservation.
create table public.contrats_vierges (
  numero integer generated always as identity primary key,
  type_modele text not null check (type_modele in ('automovil', 'quad', 'pasola')),
  created_by uuid references public.profiles (id) default auth.uid(),
  created_at timestamptz not null default now()
);

comment on table public.contrats_vierges is 'Numéros des contrats de location imprimés en blanc (V-0001…). Jamais modifiés ni réutilisés.';

create index idx_contrats_vierges_created_by on public.contrats_vierges (created_by);

alter table public.contrats_vierges enable row level security;

create policy "contrats_vierges_select_staff"
  on public.contrats_vierges for select
  using (public.est_staff());

create policy "contrats_vierges_insert_staff"
  on public.contrats_vierges for insert
  with check (public.est_staff());

-- Pas de policy update/delete : un numéro attribué n'est jamais modifié ni réutilisé.
