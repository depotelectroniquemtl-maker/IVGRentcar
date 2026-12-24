-- Phase 1 du CRM : fiabilité des réservations.
--
-- 1. Une réservation active (statut <> 'annulee') ne peut plus :
--    - chevaucher un blocage du même véhicule (indisponibilites_vehicule) ;
--    - porter sur un véhicule en maintenance ou hors service (vehicules.etat_operationnel).
--    Et, dans l'autre sens, un blocage ne peut plus couvrir une réservation active.
--    Règle de chevauchement avec un blocage : jours entiers, bornes incluses
--    (daterange '[]'), exactement comme disponibilite_vehicule et
--    periodes_indisponibles_vehicule. La règle entre deux réservations (marge de 2 h,
--    contrainte pas_de_chevauchement) n'est pas modifiée.
--    Le contrôle n'a lieu qu'à la création, au changement de véhicule ou de dates, ou à la
--    réactivation d'une réservation annulée : modifier les notes, le prix ou marquer
--    « rendu » une réservation existante reste toujours possible.
--    Une contrainte d'exclusion ne peut pas relier deux tables : d'où des déclencheurs.
--    Ils verrouillent la ligne du véhicule (FOR NO KEY UPDATE) pour que deux saisies
--    simultanées (réservation + blocage) ne passent pas toutes les deux.
--
-- 2. Annulation au lieu de suppression :
--    - colonnes motif_annulation (liste fermée) et annulee_le ;
--    - annulee_le est rempli automatiquement au passage à « annulée » ; motif et date sont
--      effacés si la réservation est réactivée ;
--    - si aucun motif n'est fourni (ancien écran encore ouvert), « autre » est enregistré :
--      l'interface, elle, rend le motif obligatoire ;
--    - la règle d'accès « reservations_delete_admin » est retirée : plus personne ne peut
--      supprimer une réservation par l'application.
--
-- 3. Vues du tableau de bord à l'heure de Las Terrenas et avec le retour réel :
--    - public.aujourdhui_las_terrenas() : jour civil America/Santo_Domingo (la base est en
--      UTC). Même règle que aujourdhui() dans src/lib/calendrier-dates.ts ;
--    - reservations_avec_phase.phase : même calcul que calcularFase
--      (src/lib/reservation-fase.ts) : annulée, terminée si retour réel saisi, à venir,
--      en retard (confirmée, date de fin passée, pas rendue), en cours ;
--    - vehicules_disponibilite.loue_aujourd_hui : réservation active en cours aujourd'hui et
--      pas encore rendue.
--    Colonnes des vues inchangées (mêmes noms, mêmes types, security_invoker conservé).
--
-- Aucune ligne existante n'est modifiée. Vérifié en lecture seule avant préparation :
-- 0 blocage, 18 véhicules « disponible », 0 réservation annulée : aucune donnée existante
-- ne viole les nouvelles règles.
--
-- RETOUR ARRIÈRE (dans une transaction) :
--   drop trigger trg_verifier_reservation_disponible on public.reservations;
--   drop trigger trg_verifier_blocage_libre on public.indisponibilites_vehicule;
--   drop function public.verifier_reservation_disponible();
--   drop function public.verifier_blocage_libre();
--   create policy "reservations_delete_admin" on public.reservations
--     for delete using (public.est_admin());
--   alter table public.reservations drop constraint motif_annulation_valide;
--   alter table public.reservations drop column motif_annulation, drop column annulee_le;
--   create or replace view public.reservations_avec_phase with (security_invoker = true) as
--     select r.id, r.vehicule_id, r.client_id, r.date_debut, r.date_fin, r.statut,
--       r.prix_total_usd, r.caution_usd, r.notes, r.created_by, r.created_at, r.updated_at,
--       case when r.statut = 'annulee' then 'annulee'
--            when current_date < r.date_debut then 'a_venir'
--            when current_date between r.date_debut and r.date_fin then 'en_cours'
--            else 'terminee' end as phase
--     from public.reservations r;
--   create or replace view public.vehicules_disponibilite with (security_invoker = true) as
--     select v.id, v.categorie_id, v.plaque, v.annee, v.photo_url, v.etat_operationnel, v.notes,
--       v.actif, v.created_at, v.updated_at, v.couleur, c.nom as categorie_nom,
--       c.type as categorie_type,
--       exists (select 1 from public.reservations r where r.vehicule_id = v.id
--         and r.statut <> 'annulee' and current_date between r.date_debut and r.date_fin)
--         as loue_aujourd_hui
--     from public.vehicules v join public.categories_vehicules c on c.id = v.categorie_id;
--   drop function public.aujourdhui_las_terrenas();

begin;

-- Jour civil de Las Terrenas.
create or replace function public.aujourdhui_las_terrenas()
returns date
language sql
stable
parallel safe
set search_path = ''
as $$
  select (now() at time zone 'America/Santo_Domingo')::date
$$;

comment on function public.aujourdhui_las_terrenas() is
  'Jour civil à Las Terrenas (America/Santo_Domingo). Équivalent SQL de aujourdhui() (src/lib/calendrier-dates.ts).';

-- ---------------------------------------------------------------------------------------
-- Annulation
-- ---------------------------------------------------------------------------------------
alter table public.reservations
  add column motif_annulation text,
  add column annulee_le timestamptz;

alter table public.reservations
  add constraint motif_annulation_valide check (
    motif_annulation is null
    or motif_annulation in ('client_annule', 'non_presente', 'vehicule_indisponible', 'doublon', 'autre')
  );

comment on column public.reservations.motif_annulation is
  'Motif de l''annulation (statut annulee). Effacé si la réservation est réactivée.';
comment on column public.reservations.annulee_le is
  'Date et heure de l''annulation, remplie automatiquement.';

drop policy if exists "reservations_delete_admin" on public.reservations;

-- ---------------------------------------------------------------------------------------
-- Réservation : véhicule en service et sans blocage
-- ---------------------------------------------------------------------------------------
create or replace function public.verifier_reservation_disponible()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_etat text;
  v_blocage record;
begin
  -- Suivi de l'annulation.
  if new.statut = 'annulee' then
    if tg_op = 'INSERT' or old.statut is distinct from 'annulee' then
      new.annulee_le := now();
    end if;
    new.motif_annulation := coalesce(new.motif_annulation, 'autre');
    return new;  -- une réservation annulée n'occupe pas le véhicule
  end if;
  new.motif_annulation := null;
  new.annulee_le := null;

  -- Rien à vérifier si ni le véhicule, ni les dates, ni le statut actif n'ont changé.
  if tg_op = 'UPDATE'
     and old.statut <> 'annulee'
     and new.vehicule_id = old.vehicule_id
     and new.date_debut = old.date_debut
     and new.date_fin = old.date_fin then
    return new;
  end if;

  select v.etat_operationnel into v_etat
  from public.vehicules v
  where v.id = new.vehicule_id
  for no key update;

  if v_etat in ('maintenance', 'hors_service') then
    raise exception using
      errcode = 'IVJ02',
      message = format('Véhicule indisponible (état : %s).', v_etat),
      detail = v_etat;
  end if;

  select i.date_debut, i.date_fin into v_blocage
  from public.indisponibilites_vehicule i
  where i.vehicule_id = new.vehicule_id
    and daterange(i.date_debut, i.date_fin, '[]') && daterange(new.date_debut, new.date_fin, '[]')
  order by i.date_debut
  limit 1;

  if found then
    raise exception using
      errcode = 'IVJ01',
      message = format('Véhicule bloqué du %s au %s.', v_blocage.date_debut, v_blocage.date_fin),
      detail = format('%s|%s', v_blocage.date_debut, v_blocage.date_fin);
  end if;

  return new;
end;
$$;

create trigger trg_verifier_reservation_disponible
  before insert or update on public.reservations
  for each row execute function public.verifier_reservation_disponible();

-- ---------------------------------------------------------------------------------------
-- Blocage : ne couvre aucune réservation active
-- ---------------------------------------------------------------------------------------
create or replace function public.verifier_blocage_libre()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_resa record;
begin
  if tg_op = 'UPDATE'
     and new.vehicule_id = old.vehicule_id
     and new.date_debut = old.date_debut
     and new.date_fin = old.date_fin then
    return new;
  end if;

  perform 1 from public.vehicules v where v.id = new.vehicule_id for no key update;

  select r.numero, r.date_debut, r.date_fin into v_resa
  from public.reservations r
  where r.vehicule_id = new.vehicule_id
    and r.statut <> 'annulee'
    and daterange(r.date_debut, r.date_fin, '[]') && daterange(new.date_debut, new.date_fin, '[]')
  order by r.date_debut
  limit 1;

  if found then
    raise exception using
      errcode = 'IVJ03',
      message = format('Réservation n° %s du %s au %s sur ce véhicule.', v_resa.numero, v_resa.date_debut, v_resa.date_fin),
      detail = format('%s|%s|%s', v_resa.numero, v_resa.date_debut, v_resa.date_fin);
  end if;

  return new;
end;
$$;

create trigger trg_verifier_blocage_libre
  before insert or update on public.indisponibilites_vehicule
  for each row execute function public.verifier_blocage_libre();

revoke execute on function public.verifier_reservation_disponible() from public, anon, authenticated;
revoke execute on function public.verifier_blocage_libre() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------
-- Vues du tableau de bord
-- ---------------------------------------------------------------------------------------
create or replace view public.reservations_avec_phase
with (security_invoker = true) as
select
  r.id,
  r.vehicule_id,
  r.client_id,
  r.date_debut,
  r.date_fin,
  r.statut,
  r.prix_total_usd,
  r.caution_usd,
  r.notes,
  r.created_by,
  r.created_at,
  r.updated_at,
  case
    when r.statut = 'annulee' then 'annulee'
    when r.date_retour_reelle is not null then 'terminee'
    when public.aujourdhui_las_terrenas() < r.date_debut then 'a_venir'
    when public.aujourdhui_las_terrenas() > r.date_fin then
      case when r.statut = 'confirmee' then 'en_retraso' else 'terminee' end
    else 'en_cours'
  end as phase
from public.reservations r;

create or replace view public.vehicules_disponibilite
with (security_invoker = true) as
select
  v.id,
  v.categorie_id,
  v.plaque,
  v.annee,
  v.photo_url,
  v.etat_operationnel,
  v.notes,
  v.actif,
  v.created_at,
  v.updated_at,
  v.couleur,
  c.nom as categorie_nom,
  c.type as categorie_type,
  exists (
    select 1 from public.reservations r
    where r.vehicule_id = v.id
      and r.statut <> 'annulee'
      and r.date_retour_reelle is null
      and public.aujourdhui_las_terrenas() between r.date_debut and r.date_fin
  ) as loue_aujourd_hui
from public.vehicules v
join public.categories_vehicules c on c.id = v.categorie_id;

comment on view public.vehicules_disponibilite is
  'Statut "loué aujourd''hui" calculé depuis les réservations (jour de Las Terrenas, retour réel pris en compte) — jamais une colonne saisie à la main.';

commit;
