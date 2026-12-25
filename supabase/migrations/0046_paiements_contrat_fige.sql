-- Phase 4 du CRM : registre des paiements et contrat figé après signature.
--
-- 1. Table paiements : un enregistrement par versement, jamais modifié.
--    - type : acompte, solde, caution (reçue), caution_rendue, remboursement ;
--    - montant dans la devise reçue (usd ou dop) et montant_usd = équivalent en dollars saisi
--      par l'équipe (identique au montant pour un paiement en dollars). Aucune conversion
--      automatique : le taux du jour est celui que l'équipe a réellement appliqué ;
--    - moyen : especes, carte, virement ; date du paiement (jour de Las Terrenas par défaut) ;
--    - recu_par : compte connecté (imposé par la base), recu_par_nom : son nom à ce moment ;
--    - numero : numéro de reçu, attribué par la base, jamais réutilisé.
--    Un paiement ne se supprime pas et ne se modifie pas. Une erreur se corrige en
--    l'annulant (admin seulement, motif obligatoire) : annule_le, annule_par, annule_motif.
--    Les calculs (encaissé, reste à payer, caution détenue) sont faits à un seul endroit :
--    src/lib/paiements.ts.
--
-- 2. Contrat figé à la signature (contrats_location) :
--    - au moment où signe_a est rempli, la base enregistre dans contenu_fige une copie des
--      données imprimées (réservation, client, véhicule, contrat) ; le contrat imprimable
--      affiche ensuite cette copie, même si la réservation ou la fiche client changent ;
--    - un contrat signé ne peut plus être modifié ni supprimé.
--    Production au moment de la préparation : 0 contrat signé, aucune reprise nécessaire.
--
-- Aucune ligne existante n'est modifiée. Les champs acompte/solde du contrat
-- (abono_usd, solde_usd, moyen_paiement, devise_recue) restent tels quels.
--
-- RETOUR ARRIÈRE (dans une transaction) :
--   drop trigger trg_contrat_fige on public.contrats_location;
--   drop trigger trg_contrat_fige_suppression on public.contrats_location;
--   drop function public.figer_contrat_signe();
--   drop function public.refuser_suppression_contrat_signe();
--   alter table public.contrats_location drop column contenu_fige;
--   drop table public.paiements;   -- efface les paiements saisis
--   drop function public.preparer_paiement();

begin;

-- ---------------------------------------------------------------------------------------
-- Paiements
-- ---------------------------------------------------------------------------------------
create table public.paiements (
  id uuid primary key default gen_random_uuid(),
  numero integer generated always as identity unique,
  reservation_id uuid not null references public.reservations (id) on delete restrict,
  type text not null check (type in ('acompte', 'solde', 'caution', 'caution_rendue', 'remboursement')),
  montant numeric(10, 2) not null check (montant > 0),
  devise text not null default 'usd' check (devise in ('usd', 'dop')),
  montant_usd numeric(10, 2) not null check (montant_usd > 0),
  moyen text not null check (moyen in ('especes', 'carte', 'virement')),
  date_paiement date not null default public.aujourdhui_las_terrenas(),
  note text,
  recu_par uuid references public.profiles (id),
  recu_par_nom text,
  annule_le timestamptz,
  annule_par uuid references public.profiles (id),
  annule_motif text,
  created_at timestamptz not null default now(),
  constraint montant_usd_coherent check (devise <> 'usd' or montant_usd = montant),
  constraint annulation_complete check (
    (annule_le is null and annule_motif is null)
    or (annule_le is not null and coalesce(length(trim(annule_motif)), 0) > 0)
  )
);

comment on table public.paiements is
  'Registre des paiements d''une réservation (un versement par ligne, jamais modifié ; correction = annulation avec motif).';
comment on column public.paiements.montant_usd is
  'Équivalent en dollars saisi par l''équipe (égal au montant pour un paiement en USD). Sert aux totaux.';
comment on column public.paiements.numero is 'Numéro de reçu, attribué par la base.';

create index idx_paiements_reservation on public.paiements (reservation_id);
create index idx_paiements_recu_par on public.paiements (recu_par);
create index idx_paiements_annule_par on public.paiements (annule_par);

alter table public.paiements enable row level security;

create policy "paiements_select_staff" on public.paiements
  for select using (public.est_staff());
create policy "paiements_insert_staff" on public.paiements
  for insert with check (public.est_staff());
-- Seule modification permise : l'annulation, par un admin (voir déclencheur).
create policy "paiements_update_admin" on public.paiements
  for update using (public.est_admin()) with check (public.est_admin());
-- Pas de règle de suppression : un paiement ne se supprime pas.

create or replace function public.preparer_paiement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    -- Le compte qui enregistre est celui qui a reçu le paiement.
    new.recu_par := coalesce(auth.uid(), new.recu_par);
    select p.nom into new.recu_par_nom from public.profiles p where p.id = new.recu_par;
    new.annule_le := null;
    new.annule_par := null;
    new.annule_motif := null;
    if new.devise = 'usd' then
      new.montant_usd := new.montant;
    end if;
    return new;
  end if;

  -- UPDATE : uniquement l'annulation d'un paiement non annulé.
  if old.annule_le is not null then
    raise exception using errcode = 'IVJ05', message = 'Paiement déjà annulé : il ne peut plus être modifié.';
  end if;
  if new.annule_le is null
     or (new.id, new.numero, new.reservation_id, new.type, new.montant, new.devise, new.montant_usd,
         new.moyen, new.date_paiement, new.note, new.recu_par, new.recu_par_nom, new.created_at)
        is distinct from
        (old.id, old.numero, old.reservation_id, old.type, old.montant, old.devise, old.montant_usd,
         old.moyen, old.date_paiement, old.note, old.recu_par, old.recu_par_nom, old.created_at) then
    raise exception using errcode = 'IVJ05', message = 'Un paiement ne se modifie pas : annulez-le et enregistrez-en un nouveau.';
  end if;
  new.annule_le := now();
  new.annule_par := coalesce(auth.uid(), new.annule_par);
  return new;
end;
$$;

create trigger trg_preparer_paiement
  before insert or update on public.paiements
  for each row execute function public.preparer_paiement();

create trigger trg_journal_paiements
  after insert or update or delete on public.paiements
  for each row execute function public.fn_journaliser_activite();

revoke execute on function public.preparer_paiement() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------
-- Contrat figé après signature
-- ---------------------------------------------------------------------------------------
alter table public.contrats_location add column contenu_fige jsonb;

comment on column public.contrats_location.contenu_fige is
  'Copie des données imprimées (réservation, client, véhicule, contrat), enregistrée par la base au moment de la signature.';

create or replace function public.figer_contrat_signe()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.signe_a is not null then
    raise exception using errcode = 'IVJ04', message = 'Contrat signé : il ne peut plus être modifié.';
  end if;

  if new.signe_a is null then
    new.contenu_fige := null;
    return new;
  end if;

  -- Signature : copie des données imprimées, dans la forme lue par la page du contrat.
  select jsonb_build_object(
    'reservation', jsonb_build_object(
      'numero', r.numero,
      'date_debut', r.date_debut,
      'date_fin', r.date_fin,
      'heure_debut', r.heure_debut,
      'heure_fin', r.heure_fin,
      'prix_total_usd', r.prix_total_usd,
      'assurance', r.assurance,
      'masquer_prix_jour', r.masquer_prix_jour,
      'clients', jsonb_build_object(
        'nom', c.nom, 'adresse', c.adresse, 'telephone', c.telephone, 'nationalite', c.nationalite,
        'cedula', c.cedula, 'residencia', c.residencia, 'passeport', c.passeport,
        'passeport_expiration', c.passeport_expiration, 'numero_permis', c.numero_permis,
        'permis_expiration', c.permis_expiration
      ),
      'vehicules', jsonb_build_object(
        'plaque', v.plaque, 'couleur', v.couleur,
        'categories_vehicules', jsonb_build_object('nom', cv.nom, 'type', cv.type)
      )
    ),
    'contrat', jsonb_build_object(
      'heure_remise', new.heure_remise,
      'couleur_vehicule', new.couleur_vehicule,
      'deducible_usd', new.deducible_usd,
      'abono_usd', new.abono_usd,
      'solde_usd', new.solde_usd,
      'niveau_essence', new.niveau_essence,
      'accessoires', new.accessoires,
      'garant_nom', new.garant_nom,
      'garant_adresse', new.garant_adresse,
      'garant_cedula', new.garant_cedula,
      'garant_telephone', new.garant_telephone
    )
  )
  into new.contenu_fige
  from public.reservations r
  join public.clients c on c.id = r.client_id
  join public.vehicules v on v.id = r.vehicule_id
  join public.categories_vehicules cv on cv.id = v.categorie_id
  where r.id = new.reservation_id;

  return new;
end;
$$;

create trigger trg_contrat_fige
  before insert or update on public.contrats_location
  for each row execute function public.figer_contrat_signe();

create or replace function public.refuser_suppression_contrat_signe()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.signe_a is not null then
    raise exception using errcode = 'IVJ04', message = 'Contrat signé : il ne peut pas être supprimé.';
  end if;
  return old;
end;
$$;

create trigger trg_contrat_fige_suppression
  before delete on public.contrats_location
  for each row execute function public.refuser_suppression_contrat_signe();

revoke execute on function public.figer_contrat_signe() from public, anon, authenticated;
revoke execute on function public.refuser_suppression_contrat_signe() from public, anon, authenticated;

commit;
