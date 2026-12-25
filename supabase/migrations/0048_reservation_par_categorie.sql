-- Réservation publique par catégorie (sans choix d'unité) et quads sans délai de préparation.
--
-- Le client du site choisit une CATÉGORIE et une QUANTITÉ, puis ses dates : il ne choisit plus
-- d'unité. Le site demande seulement « au moins N unités libres ? » (oui / non) ; il ne voit
-- jamais une unité, une réservation, un blocage ni un nombre d'unités restantes. Le staff
-- choisit l'unité au moment de convertir la demande.
--
-- 1. Délai de préparation par catégorie (décision du client du 25 déc. 2026 : un quad peut
--    repartir le jour même, à l'heure où il est rendu ; les autres catégories gardent 2 h).
--    - categories_vehicules.marge_preparation_minutes (120 par défaut, 0 pour les quads) ;
--    - reservations.marge_preparation_minutes : copie, sur chaque réservation, du délai de la
--      catégorie de son véhicule (déclencheur appliquer_marge_preparation). Une contrainte
--      d'exclusion ne peut lire que la ligne elle-même : d'où cette copie ;
--    - la contrainte pas_de_chevauchement (0042) est recréée à l'identique, sauf le délai :
--      marge_preparation() (2 h fixe) devient le délai de la réservation.
--    Règle entre deux réservations actives du même véhicule (inchangée sur le fond) :
--      conflit si  début_A < fin_B + délai  ET  début_B < fin_A + délai
--    Heure absente : début à minuit, fin = tout le jour de fin sans délai (comme 0042).
--    Pour un quad (délai 0), deux locations dont les heures se chevauchent vraiment restent
--    refusées ; un départ à l'heure exacte du retour est accepté.
--    Réservation contre blocage : jours entiers, bornes incluses (0045), inchangé.
--
-- 2. Demandes par catégorie : demandes_reservation.categorie_id, quantite (1 par défaut) et
--    disponible_a_l_envoi (réponse de la vérification au moment de l'envoi, pour le staff).
--    La contrainte demandes_champs_requis accepte désormais, pour une demande du site, une
--    catégorie à la place d'une unité. Les demandes existantes (avec vehicule_id) ne changent
--    pas.
--
-- 3. reservations.demande_id n'est plus unique : une demande de 3 quads devient 3 réservations.
--
-- 4. Fonctions :
--    - unites_libres(...)            interne : unités libres d'une catégorie sur une période
--                                    (aucun droit pour anon / authenticated) ;
--    - categorie_disponible(...)     publique : oui / non pour N unités ;
--    - quantite_max_categorie(...)   publique : nombre d'unités actives (choix de quantité) ;
--    - jours_complets_categorie(...) publique : jours où un départ ou un retour à l'heure
--                                    fixe du site est impossible (pour griser le calendrier) ;
--    - unites_libres_categorie(...)  staff : identifiants des unités libres (conversion) ;
--    - creer_demande_publique_categorie(...) : enregistrement d'une demande par catégorie,
--      clé serveur uniquement, mêmes contrôles que creer_demande_publique (0034).
--    Toutes en security definer avec search_path vide. Aucune ne renvoie de réservation,
--    de client ni de blocage.
--
-- Index : la recherche des réservations en conflit reprend exactement l'expression de la
-- contrainte pas_de_chevauchement, dont l'index GiST (vehicule_id, tsrange) sert donc
-- directement ; les blocages utilisent l'index GiST pas_de_chevauchement_indispo (0012).
--
-- Rien n'est supprimé : les anciennes fonctions publiques (disponibilite_vehicule,
-- periodes_indisponibles_vehicule, vehicules_publics_par_categorie, disponibilite_categorie,
-- creer_demande_publique) restent en place pour les pages déjà ouvertes ; leur retrait aux
-- visiteurs est fait à part (0049), après le déploiement.
-- Données modifiées : uniquement la nouvelle colonne marge_preparation_minutes des
-- réservations de quads (0 au lieu de 120). Le journal d'activité et updated_at ne sont pas
-- touchés par ce remplissage technique (déclencheurs suspendus le temps de l'UPDATE, dans la
-- même transaction).
--
-- RETOUR ARRIÈRE (dans une transaction ; échoue si des quads ont été loués le même jour
-- entre-temps, comme le retour arrière de 0042) :
--   drop function public.creer_demande_publique_categorie(text, text, text, uuid, integer, date, date, time, time, text, text, text);
--   drop function public.unites_libres_categorie(uuid, date, date, time, time);
--   drop function public.quantite_max_categorie(uuid);
--   drop function public.jours_complets_categorie(uuid, integer, date, date, time);
--   drop function public.categorie_disponible(uuid, date, date, time, time, integer);
--   drop function public.unites_libres(uuid, date, date, time, time);
--   drop index public.idx_reservations_demande_id;
--   create unique index reservations_demande_id_unique on public.reservations (demande_id) where demande_id is not null;
--   (re-exécuter la fonction verifier_whatsapp_e164 de 0036)
--   alter table public.demandes_reservation drop constraint demandes_champs_requis;
--   alter table public.demandes_reservation add constraint demandes_champs_requis check (case when source = 'site'
--     then whatsapp is not null and vehicule_id is not null and date_debut is not null and date_fin is not null
--     else whatsapp is not null or nullif(btrim(email), '') is not null end);
--   alter table public.demandes_reservation drop column disponible_a_l_envoi, drop column quantite, drop column categorie_id;
--   alter table public.reservations drop constraint pas_de_chevauchement;
--   alter table public.reservations add constraint pas_de_chevauchement exclude using gist (vehicule_id with =,
--     tsrange(date_debut + coalesce(heure_debut, time '00:00'), case when heure_fin is null then (date_fin + 1)::timestamp
--     else date_fin + heure_fin + public.marge_preparation() end, '[)') with &&) where (statut <> 'annulee');
--   drop trigger trg_appliquer_marge_preparation on public.reservations;
--   drop function public.appliquer_marge_preparation();
--   alter table public.reservations drop column marge_preparation_minutes;
--   alter table public.categories_vehicules drop column marge_preparation_minutes;

begin;

-- ---------------------------------------------------------------------------------------
-- 1. Délai de préparation par catégorie
-- ---------------------------------------------------------------------------------------
alter table public.categories_vehicules
  add column marge_preparation_minutes integer not null default 120
    constraint marge_preparation_valide check (marge_preparation_minutes between 0 and 1440);

comment on column public.categories_vehicules.marge_preparation_minutes is
  'Délai minimum entre le retour d''une unité et sa livraison suivante, en minutes (120 par défaut, 0 pour les quads).';

alter table public.categories_vehicules disable trigger trg_journal_categories_vehicules;
alter table public.categories_vehicules disable trigger set_updated_at;
update public.categories_vehicules set marge_preparation_minutes = 0 where type = 'quad';
alter table public.categories_vehicules enable trigger set_updated_at;
alter table public.categories_vehicules enable trigger trg_journal_categories_vehicules;

alter table public.reservations
  add column marge_preparation_minutes integer not null default 120
    constraint marge_preparation_reservation_valide check (marge_preparation_minutes between 0 and 1440);

comment on column public.reservations.marge_preparation_minutes is
  'Copie du délai de préparation de la catégorie du véhicule, remplie automatiquement (déclencheur appliquer_marge_preparation). Utilisée par la contrainte pas_de_chevauchement.';

alter table public.reservations disable trigger trg_journal_reservations;
alter table public.reservations disable trigger set_updated_at;
alter table public.reservations disable trigger trg_verifier_reservation_disponible;
update public.reservations r
set marge_preparation_minutes = c.marge_preparation_minutes
from public.vehicules v
join public.categories_vehicules c on c.id = v.categorie_id
where v.id = r.vehicule_id
  and r.marge_preparation_minutes <> c.marge_preparation_minutes;
alter table public.reservations enable trigger trg_verifier_reservation_disponible;
alter table public.reservations enable trigger set_updated_at;
alter table public.reservations enable trigger trg_journal_reservations;

create or replace function public.appliquer_marge_preparation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.vehicule_id is distinct from old.vehicule_id then
    select c.marge_preparation_minutes into new.marge_preparation_minutes
    from public.vehicules v
    join public.categories_vehicules c on c.id = v.categorie_id
    where v.id = new.vehicule_id;
    new.marge_preparation_minutes := coalesce(new.marge_preparation_minutes, 120);
  else
    -- Jamais modifiable à la main : seul un changement de véhicule le recalcule.
    new.marge_preparation_minutes := old.marge_preparation_minutes;
  end if;
  return new;
end;
$$;

revoke execute on function public.appliquer_marge_preparation() from public, anon, authenticated;

create trigger trg_appliquer_marge_preparation
  before insert or update on public.reservations
  for each row execute function public.appliquer_marge_preparation();

alter table public.reservations drop constraint pas_de_chevauchement;

alter table public.reservations
  add constraint pas_de_chevauchement
  exclude using gist (
    vehicule_id with =,
    tsrange(
      date_debut + coalesce(heure_debut, time '00:00'),
      case
        when heure_fin is null then (date_fin + 1)::timestamp
        else date_fin + heure_fin + make_interval(mins => marge_preparation_minutes)
      end,
      '[)'
    ) with &&
  )
  where (statut <> 'annulee');

comment on function public.marge_preparation() is
  'Ancien délai fixe (2 h). Remplacé depuis 0048 par categories_vehicules.marge_preparation_minutes ; conservé pour compatibilité.';

-- ---------------------------------------------------------------------------------------
-- 2. Demandes par catégorie
-- ---------------------------------------------------------------------------------------
alter table public.demandes_reservation
  add column categorie_id uuid references public.categories_vehicules (id),
  add column quantite integer not null default 1
    constraint quantite_demande_valide check (quantite between 1 and 20),
  add column disponible_a_l_envoi boolean;

comment on column public.demandes_reservation.categorie_id is
  'Catégorie demandée sur le site (sans unité). Les anciennes demandes ont vehicule_id à la place.';
comment on column public.demandes_reservation.quantite is
  'Nombre d''unités demandées (1 par défaut).';
comment on column public.demandes_reservation.disponible_a_l_envoi is
  'Réponse de la vérification de disponibilité au moment de l''envoi (NULL pour les anciennes demandes).';

create index idx_demandes_reservation_categorie_id on public.demandes_reservation (categorie_id);

alter table public.demandes_reservation drop constraint demandes_champs_requis;
alter table public.demandes_reservation
  add constraint demandes_champs_requis check (
    case
      when source = 'site' then
        whatsapp is not null
        and (vehicule_id is not null or categorie_id is not null)
        and date_debut is not null
        and date_fin is not null
      else whatsapp is not null or nullif(btrim(email), '') is not null
    end
  );

-- Même fonction que 0036 (identique en prod, vérifié le 25 déc. 2026), sauf : une demande du
-- site peut porter une catégorie à la place d'une unité.
create or replace function public.verifier_whatsapp_e164()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.source = 'site' then
    -- Formulaire public : exigences inchangées.
    if new.whatsapp is null or new.whatsapp !~ '^\+[1-9][0-9]{6,14}$' then
      raise exception 'Numéro WhatsApp invalide : format E.164 requis (ex. +33665439979)'
        using errcode = '23514';
    end if;
    if (new.vehicule_id is null and new.categorie_id is null) or new.date_debut is null or new.date_fin is null then
      raise exception 'Demande du site : catégorie (ou véhicule) et dates obligatoires'
        using errcode = '23502';
    end if;
  else
    -- Saisie manuelle : nom complet + téléphone E.164 ou courriel.
    if new.nom is null or btrim(new.nom) = '' then
      raise exception 'Demande : nom obligatoire' using errcode = '23514';
    end if;
    if new.whatsapp is not null and new.whatsapp !~ '^\+[1-9][0-9]{6,14}$' then
      raise exception 'Numéro WhatsApp invalide : format E.164 requis (ex. +33665439979)'
        using errcode = '23514';
    end if;
    if new.whatsapp is null and (new.email is null or btrim(new.email) = '') then
      raise exception 'Demande : téléphone ou courriel obligatoire' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------
-- 3. Plusieurs réservations par demande
-- ---------------------------------------------------------------------------------------
drop index public.reservations_demande_id_unique;
create index idx_reservations_demande_id on public.reservations (demande_id) where demande_id is not null;

-- ---------------------------------------------------------------------------------------
-- 4. Disponibilité par catégorie
-- ---------------------------------------------------------------------------------------

-- Unités libres d'une catégorie sur la période demandée, dans l'ordre de création.
-- Une unité est libre si :
--   - elle est active et son état est « disponible » (ni maintenance, ni hors service) ;
--   - aucune réservation non annulée ne chevauche la période, avec la règle exacte de la
--     contrainte pas_de_chevauchement (dates + heures + délai de la catégorie) ;
--   - aucun blocage ne chevauche la période (jours entiers, bornes incluses, comme 0045).
-- Les demandes du site ne bloquent rien. Fonction interne : aucun droit pour le public.
create or replace function public.unites_libres(
  p_categorie_id uuid,
  p_date_debut date,
  p_date_fin date,
  p_heure_debut time,
  p_heure_fin time
)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select v.id
  from public.vehicules v
  join public.categories_vehicules c on c.id = v.categorie_id
  where v.categorie_id = p_categorie_id
    and v.actif
    and v.etat_operationnel = 'disponible'
    and not exists (
      select 1
      from public.reservations r
      where r.vehicule_id = v.id
        and r.statut <> 'annulee'
        and tsrange(
              r.date_debut + coalesce(r.heure_debut, time '00:00'),
              case
                when r.heure_fin is null then (r.date_fin + 1)::timestamp
                else r.date_fin + r.heure_fin + make_interval(mins => r.marge_preparation_minutes)
              end,
              '[)'
            )
            && tsrange(
              p_date_debut + coalesce(p_heure_debut, time '00:00'),
              case
                when p_heure_fin is null then (p_date_fin + 1)::timestamp
                else p_date_fin + p_heure_fin + make_interval(mins => c.marge_preparation_minutes)
              end,
              '[)'
            )
    )
    and not exists (
      select 1
      from public.indisponibilites_vehicule i
      where i.vehicule_id = v.id
        and daterange(i.date_debut, i.date_fin, '[]') && daterange(p_date_debut, p_date_fin, '[]')
    )
  order by v.created_at, v.id
$$;

revoke execute on function public.unites_libres(uuid, date, date, time, time) from public, anon, authenticated;

-- Contrôle des paramètres publics. Lève 'parametres_invalides' si la demande n'a pas de sens :
-- dates absentes, fin avant début, début passé (marge d'un jour), plus de 180 jours, début
-- à plus de 2 ans, retour avant le départ le même jour, quantité hors 1 à 20.
create or replace function public.verifier_periode_publique(
  p_date_debut date,
  p_date_fin date,
  p_heure_debut time,
  p_heure_fin time,
  p_quantite integer
)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  v_aujourdhui date := public.aujourdhui_las_terrenas();
begin
  if p_date_debut is null or p_date_fin is null
     or p_date_fin < p_date_debut
     or p_date_debut < v_aujourdhui - 1
     or p_date_debut > v_aujourdhui + 730
     or p_date_fin - p_date_debut > 180
     or (p_date_debut = p_date_fin and p_heure_debut is not null and p_heure_fin is not null
         and p_heure_fin < p_heure_debut)
     or p_quantite is null or p_quantite < 1 or p_quantite > 20 then
    raise exception 'parametres_invalides' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.verifier_periode_publique(date, date, time, time, integer) from public, anon, authenticated;

-- Publique : au moins p_quantite unités libres ? Renvoie seulement vrai ou faux.
create or replace function public.categorie_disponible(
  p_categorie_id uuid,
  p_date_debut date,
  p_date_fin date,
  p_heure_debut time,
  p_heure_fin time,
  p_quantite integer default 1
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.verifier_periode_publique(p_date_debut, p_date_fin, p_heure_debut, p_heure_fin, p_quantite);
  return (
    select count(*) >= p_quantite
    from (
      select 1
      from public.unites_libres(p_categorie_id, p_date_debut, p_date_fin, p_heure_debut, p_heure_fin)
      limit p_quantite
    ) libres
  );
end;
$$;

revoke execute on function public.categorie_disponible(uuid, date, date, time, time, integer) from public;
grant execute on function public.categorie_disponible(uuid, date, date, time, time, integer) to anon, authenticated;

-- Publique : jours du calendrier où il n'y a pas p_quantite unités pour un départ (depart =
-- false) ou un retour (retour = false) à l'heure fixe du site. Seuls ces jours sont renvoyés.
-- Départ le jour J : la minute qui suit l'heure fixe doit être libre (délai inclus).
-- Retour le jour J : la minute qui précède l'heure fixe doit être libre (délai inclus après).
-- Fenêtre limitée à 400 jours. Indicatif seulement : categorie_disponible tranche.
create or replace function public.jours_complets_categorie(
  p_categorie_id uuid,
  p_quantite integer,
  p_du date,
  p_au date,
  p_heure time default time '10:00'
)
returns table (jour date, depart boolean, retour boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_aujourdhui date := public.aujourdhui_las_terrenas();
begin
  if p_du is null or p_au is null or p_au < p_du or p_au - p_du > 400
     or p_du < v_aujourdhui - 31 or p_du > v_aujourdhui + 730
     or p_heure is null or p_heure < time '00:01' or p_heure > time '23:58'
     or p_quantite is null or p_quantite < 1 or p_quantite > 20 then
    raise exception 'parametres_invalides' using errcode = 'P0001';
  end if;

  return query
  select j.jour, j.depart, j.retour
  from (
    select
      d::date as jour,
      (select count(*) from (
         select 1 from public.unites_libres(p_categorie_id, d::date, d::date, p_heure, p_heure + interval '1 minute')
         limit p_quantite) x) >= p_quantite as depart,
      (select count(*) from (
         select 1 from public.unites_libres(p_categorie_id, d::date, d::date, p_heure - interval '1 minute', p_heure)
         limit p_quantite) x) >= p_quantite as retour
    from generate_series(p_du, p_au, interval '1 day') d
  ) j
  where not (j.depart and j.retour)
  order by j.jour;
end;
$$;

revoke execute on function public.jours_complets_categorie(uuid, integer, date, date, time) from public;
grant execute on function public.jours_complets_categorie(uuid, integer, date, date, time) to anon, authenticated;

-- Publique : quantité maximale proposée au client = nombre d'unités actives de la catégorie
-- (taille du parc, pas le nombre d'unités libres), plafonnée à 20.
create or replace function public.quantite_max_categorie(p_categorie_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select least(count(*), 20)::integer
  from public.vehicules v
  join public.categories_vehicules c on c.id = v.categorie_id
  where v.categorie_id = p_categorie_id and v.actif and c.actif
$$;

revoke execute on function public.quantite_max_categorie(uuid) from public;
grant execute on function public.quantite_max_categorie(uuid) to anon, authenticated;

-- Staff : identifiants des unités libres (pour convertir une demande). Aucun contrôle de
-- dates passées ici : le staff peut saisir une réservation rétroactive.
create or replace function public.unites_libres_categorie(
  p_categorie_id uuid,
  p_date_debut date,
  p_date_fin date,
  p_heure_debut time,
  p_heure_fin time
)
returns setof uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.est_staff() then
    raise exception 'acces_refuse' using errcode = '42501';
  end if;
  if p_date_debut is null or p_date_fin is null or p_date_fin < p_date_debut then
    raise exception 'parametres_invalides' using errcode = 'P0001';
  end if;
  return query
  select u from public.unites_libres(p_categorie_id, p_date_debut, p_date_fin, p_heure_debut, p_heure_fin) u;
end;
$$;

revoke execute on function public.unites_libres_categorie(uuid, date, date, time, time) from public, anon;
grant execute on function public.unites_libres_categorie(uuid, date, date, time, time) to authenticated;

-- ---------------------------------------------------------------------------------------
-- 5. Enregistrement d'une demande par catégorie (clé serveur uniquement)
-- ---------------------------------------------------------------------------------------
-- Mêmes contrôles que creer_demande_publique (0034) : champs, E.164, langue, dates, 5
-- demandes par heure et par numéro, statut forcé à « nouvelle », prix recalculé. Différences :
--   - catégorie + quantité, sans unité (vehicule_id reste NULL) ;
--   - la disponibilité est revérifiée et ENREGISTRÉE (disponible_a_l_envoi), mais une
--     demande non disponible n'est pas refusée : elle est traitée sous réserve ;
--   - prix estimé = tarif de la catégorie pour la durée × quantité.
create or replace function public.creer_demande_publique_categorie(
  p_nom text,
  p_whatsapp text,
  p_email text,
  p_categorie_id uuid,
  p_quantite integer,
  p_date_debut date,
  p_date_fin date,
  p_heure_debut time,
  p_heure_fin time,
  p_lieu_prise_en_charge text,
  p_notes text,
  p_langue text
)
returns table (demande_id uuid, prix_estime_usd numeric, categorie_nom text, disponible boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nom text := nullif(btrim(coalesce(p_nom, '')), '');
  v_email text := nullif(btrim(coalesce(p_email, '')), '');
  v_lieu text := nullif(btrim(coalesce(p_lieu_prise_en_charge, '')), '');
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
  v_categorie_nom text;
  v_actives integer;
  v_disponible boolean;
  v_prix numeric;
  v_id uuid;
begin
  if v_nom is null or length(v_nom) > 200
     or p_whatsapp is null or p_whatsapp !~ '^\+[1-9][0-9]{6,14}$'
     or (v_email is not null and length(v_email) > 254)
     or (v_lieu is not null and length(v_lieu) > 500)
     or (v_notes is not null and length(v_notes) > 2000)
     or (p_langue is not null and p_langue not in ('fr', 'en', 'es'))
     or p_categorie_id is null then
    raise exception 'demande_champ_invalide' using errcode = 'P0001';
  end if;

  begin
    perform public.verifier_periode_publique(p_date_debut, p_date_fin, p_heure_debut, p_heure_fin, p_quantite);
  exception when sqlstate 'P0001' then
    raise exception 'demande_dates_invalides' using errcode = 'P0001';
  end;

  -- Catégorie existante et active, quantité au plus égale au nombre d'unités actives.
  select c.nom,
         (select count(*) from public.vehicules v where v.categorie_id = c.id and v.actif)
    into v_categorie_nom, v_actives
  from public.categories_vehicules c
  where c.id = p_categorie_id and c.actif;
  if v_categorie_nom is null or v_actives = 0 or p_quantite > v_actives then
    raise exception 'demande_champ_invalide' using errcode = 'P0001';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('demande:' || p_whatsapp, 0));
  if (
    select count(*) from public.demandes_reservation d
    where d.whatsapp = p_whatsapp and d.created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'demande_trop_de_demandes' using errcode = 'P0001';
  end if;

  v_disponible := (
    select count(*) >= p_quantite
    from (
      select 1
      from public.unites_libres(p_categorie_id, p_date_debut, p_date_fin, p_heure_debut, p_heure_fin)
      limit p_quantite
    ) libres
  );

  v_prix := public.calculer_prix_total(p_categorie_id, p_date_debut, p_date_fin) * p_quantite;

  insert into public.demandes_reservation (
    nom, whatsapp, email, vehicule_id, categorie_id, quantite, disponible_a_l_envoi,
    date_debut, date_fin, heure_debut, heure_fin, lieu_prise_en_charge, notes,
    prix_estime_usd, langue, statut
  ) values (
    v_nom, p_whatsapp, v_email, null, p_categorie_id, p_quantite, v_disponible,
    p_date_debut, p_date_fin, p_heure_debut, p_heure_fin, v_lieu, v_notes,
    v_prix, p_langue, 'nouvelle'
  )
  returning id into v_id;

  return query select v_id, v_prix, v_categorie_nom, v_disponible;
end;
$$;

revoke all on function public.creer_demande_publique_categorie(
  text, text, text, uuid, integer, date, date, time, time, text, text, text
) from public, anon, authenticated;
grant execute on function public.creer_demande_publique_categorie(
  text, text, text, uuid, integer, date, date, time, time, text, text, text
) to service_role;

commit;
