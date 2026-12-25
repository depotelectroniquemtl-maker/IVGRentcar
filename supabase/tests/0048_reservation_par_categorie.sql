-- Tests de la migration 0048 (réservation par catégorie, quads sans délai).
-- À lancer sur une base de TEST où toutes les migrations sont appliquées, 0049 comprise (jamais en prod) :
--   psql "$DATABASE_URL_TEST" -v ON_ERROR_STOP=1 -f supabase/tests/0048_reservation_par_categorie.sql
-- Tout se passe dans une transaction annulée à la fin : aucune donnée ne reste.
-- Chaque cas lève une erreur (« ÉCHEC … ») si le résultat n'est pas celui attendu.

begin;

set local client_min_messages = notice;

create temp table t_ids (cle text primary key, id uuid) on commit drop;
grant select on t_ids to anon, authenticated, service_role;

do $$
declare
  v_quad uuid;
  v_auto uuid;
  v_client uuid;
  v_unite uuid;
  i integer;
begin
  insert into public.categories_vehicules (nom, type, actif, marge_preparation_minutes) values ('Quad test', 'quad', true, 0) returning id into v_quad;
  insert into public.categories_vehicules (nom, type, actif) values ('Voiture test', 'voiture', true) returning id into v_auto;
  insert into public.tarifs (categorie_id, palier, prix_usd) values (v_quad, '1_3_jours', 50), (v_quad, '4_plus_jours', 45), (v_quad, '15_plus_jours', 40);
  insert into public.clients (nom) values ('Client test') returning id into v_client;
  insert into t_ids values ('quad', v_quad), ('auto', v_auto), ('client', v_client);

  -- 9 quads, créés à une seconde d'écart pour un ordre stable.
  for i in 1..9 loop
    insert into public.vehicules (categorie_id, plaque, actif, etat_operationnel, created_at)
    values (v_quad, 'TQ' || i, true, 'disponible', now() + make_interval(secs => i))
    returning id into v_unite;
    insert into t_ids values ('q' || i, v_unite);
  end loop;
  insert into public.vehicules (categorie_id, plaque, actif, etat_operationnel)
  values (v_auto, 'TV1', true, 'disponible') returning id into v_unite;
  insert into t_ids values ('v1', v_unite);
end;
$$;

-- Raccourcis : J = aujourd'hui + 30 à Las Terrenas.
create temp view t_j as select public.aujourdhui_las_terrenas() + 30 as j;
grant select on t_j to anon, authenticated, service_role;

do $$
declare
  j date := (select t_j.j from t_j);
  v_quad uuid := (select id from t_ids where cle = 'quad');
  v_auto uuid := (select id from t_ids where cle = 'auto');
  v_client uuid := (select id from t_ids where cle = 'client');
  v_resa uuid;
  ok boolean;
  i integer;
begin
  -- Délai copié depuis la catégorie.
  assert (select marge_preparation_minutes from public.categories_vehicules where id = v_quad) = 0,
    'ÉCHEC : délai des quads attendu à 0';
  assert (select marge_preparation_minutes from public.categories_vehicules where id = v_auto) = 120,
    'ÉCHEC : délai des voitures attendu à 120';

  -- Cas 1 : 8 quads sur 9 occupés du J 10 h au J+3 10 h => disponible pour 1, pas pour 2.
  for i in 1..8 loop
    insert into public.reservations (client_id, vehicule_id, date_debut, date_fin, heure_debut, heure_fin, statut)
    values (v_client, (select id from t_ids where cle = 'q' || i), j, j + 3, '10:00', '10:00', 'confirmee');
  end loop;
  assert (select marge_preparation_minutes from public.reservations where vehicule_id = (select id from t_ids where cle = 'q1')) = 0,
    'ÉCHEC : la réservation d''un quad doit copier le délai 0';
  assert public.categorie_disponible(v_quad, j + 1, j + 2, '10:00', '10:00', 1), 'ÉCHEC cas 1 : 1 libre sur 9 => disponible';
  assert not public.categorie_disponible(v_quad, j + 1, j + 2, '10:00', '10:00', 2), 'ÉCHEC cas 1b : quantité 2 avec 1 seule libre => non disponible';
  raise notice 'OK cas 1 : 8 occupés sur 9 => disponible ; quantité 2 => non disponible';

  -- Cas 2 : les 9 occupés => non disponible.
  insert into public.reservations (client_id, vehicule_id, date_debut, date_fin, heure_debut, heure_fin, statut)
  values (v_client, (select id from t_ids where cle = 'q9'), j, j + 3, '10:00', '10:00', 'en_attente')
  returning id into v_resa;
  assert not public.categorie_disponible(v_quad, j + 1, j + 2, '10:00', '10:00', 1), 'ÉCHEC cas 2 : tous occupés => non disponible';
  raise notice 'OK cas 2 : tous occupés (dont une en attente) => non disponible';

  -- Cas 3 : réservation annulée ignorée.
  update public.reservations set statut = 'annulee', motif_annulation = 'client_annule' where id = v_resa;
  assert public.categorie_disponible(v_quad, j + 1, j + 2, '10:00', '10:00', 1), 'ÉCHEC cas 3 : annulée ignorée';
  raise notice 'OK cas 3 : réservation annulée ignorée';

  -- Cas 4 : le seul libre passe en maintenance => exclu ; puis hors service ; puis inactif.
  update public.vehicules set etat_operationnel = 'maintenance' where id = (select id from t_ids where cle = 'q9');
  assert not public.categorie_disponible(v_quad, j + 1, j + 2, '10:00', '10:00', 1), 'ÉCHEC cas 4 : maintenance exclue';
  update public.vehicules set etat_operationnel = 'hors_service' where id = (select id from t_ids where cle = 'q9');
  assert not public.categorie_disponible(v_quad, j + 1, j + 2, '10:00', '10:00', 1), 'ÉCHEC cas 4b : hors service exclu';
  update public.vehicules set etat_operationnel = 'disponible', actif = false where id = (select id from t_ids where cle = 'q9');
  assert not public.categorie_disponible(v_quad, j + 1, j + 2, '10:00', '10:00', 1), 'ÉCHEC cas 4c : inactif exclu';
  update public.vehicules set actif = true where id = (select id from t_ids where cle = 'q9');
  raise notice 'OK cas 4 : maintenance, hors service et inactif exclus';

  -- Cas 5 : blocage manuel (jours entiers) => exclu, même s'il ne touche qu'un jour.
  insert into public.indisponibilites_vehicule (vehicule_id, date_debut, date_fin, motif)
  values ((select id from t_ids where cle = 'q9'), j + 2, j + 2, 'test');
  assert not public.categorie_disponible(v_quad, j + 1, j + 2, '10:00', '10:00', 1), 'ÉCHEC cas 5 : blocage exclu';
  assert public.categorie_disponible(v_quad, j + 3, j + 4, '10:00', '10:00', 1), 'ÉCHEC cas 5b : hors du blocage, libre';
  delete from public.indisponibilites_vehicule where vehicule_id = (select id from t_ids where cle = 'q9');
  raise notice 'OK cas 5 : blocage manuel exclu (jours entiers)';

  -- Cas 6 : demandes du site sans effet.
  insert into public.demandes_reservation (nom, whatsapp, categorie_id, quantite, date_debut, date_fin, heure_debut, heure_fin, statut)
  values ('Demande test', '+18095550000', v_quad, 1, j + 1, j + 2, '10:00', '10:00', 'nouvelle');
  assert public.categorie_disponible(v_quad, j + 1, j + 2, '10:00', '10:00', 1), 'ÉCHEC cas 6 : une demande ne bloque pas';
  raise notice 'OK cas 6 : une demande non convertie ne bloque rien';

  -- Cas 7 : quads, même jour. Les 8 quads sont rendus le J+3 à 10 h.
  -- Occuper q9 aussi pour que la réponse dépende des 8 premiers.
  insert into public.reservations (client_id, vehicule_id, date_debut, date_fin, heure_debut, heure_fin, statut)
  values (v_client, (select id from t_ids where cle = 'q9'), j, j + 3, '10:00', '10:00', 'confirmee');
  assert public.categorie_disponible(v_quad, j + 3, j + 4, '10:00', '10:00', 8),
    'ÉCHEC cas 7 : quad rendu à 10 h, départ à 10 h le même jour => accepté (délai 0)';
  assert not public.categorie_disponible(v_quad, j + 3, j + 4, '09:00', '10:00', 1),
    'ÉCHEC cas 7b : départ à 9 h avant le retour de 10 h => refusé';
  -- La base accepte réellement la réservation au même instant.
  insert into public.reservations (client_id, vehicule_id, date_debut, date_fin, heure_debut, heure_fin, statut)
  values (v_client, (select id from t_ids where cle = 'q1'), j + 3, j + 4, '10:00', '10:00', 'confirmee');
  ok := false;
  begin
    insert into public.reservations (client_id, vehicule_id, date_debut, date_fin, heure_debut, heure_fin, statut)
    values (v_client, (select id from t_ids where cle = 'q2'), j + 3, j + 4, '09:59', '10:00', 'confirmee');
  exception when exclusion_violation then ok := true;
  end;
  assert ok, 'ÉCHEC cas 7c : la base doit refuser un vrai chevauchement de quad (9 h 59 < 10 h)';
  raise notice 'OK cas 7 : quad rendu à 10 h peut repartir à 10 h ; un vrai chevauchement reste refusé (site et base)';

  -- Cas 8 : voitures, délai de 2 h conservé (même règle que le calendrier admin).
  insert into public.reservations (client_id, vehicule_id, date_debut, date_fin, heure_debut, heure_fin, statut)
  values (v_client, (select id from t_ids where cle = 'v1'), j, j + 3, '10:00', '10:00', 'confirmee');
  assert not public.categorie_disponible(v_auto, j + 3, j + 4, '10:00', '10:00', 1), 'ÉCHEC cas 8 : voiture rendue à 10 h, départ 10 h => refusé';
  assert not public.categorie_disponible(v_auto, j + 3, j + 4, '11:59', '12:00', 1), 'ÉCHEC cas 8b : départ 11 h 59 => refusé';
  assert public.categorie_disponible(v_auto, j + 3, j + 4, '12:00', '12:00', 1), 'ÉCHEC cas 8c : départ 12 h => accepté';
  ok := false;
  begin
    insert into public.reservations (client_id, vehicule_id, date_debut, date_fin, heure_debut, heure_fin, statut)
    values (v_client, (select id from t_ids where cle = 'v1'), j + 3, j + 4, '10:00', '10:00', 'confirmee');
  exception when exclusion_violation then ok := true;
  end;
  assert ok, 'ÉCHEC cas 8d : la base doit garder les 2 h pour une voiture';
  -- Retour le matin, départ l'après-midi du même jour : accepté.
  assert public.categorie_disponible(v_auto, j + 3, j + 5, '15:00', '15:00', 1), 'ÉCHEC cas 8e : retour 10 h, départ 15 h => accepté';
  raise notice 'OK cas 8 : voitures, délai de 2 h conservé ; retour le matin et départ l''après-midi acceptés';

  -- Cas 9 : réservation sans heure de retour = tout le jour de fin.
  update public.reservations set heure_fin = null where vehicule_id = (select id from t_ids where cle = 'v1') and date_debut = j;
  assert not public.categorie_disponible(v_auto, j + 3, j + 4, '15:00', '15:00', 1), 'ÉCHEC cas 9 : sans heure de retour, tout le jour est pris';
  assert public.categorie_disponible(v_auto, j + 4, j + 5, '10:00', '10:00', 1), 'ÉCHEC cas 9b : le lendemain est libre';
  raise notice 'OK cas 9 : sans heure de retour, le jour de fin entier est occupé';

  -- Cas 10 : paramètres invalides refusés.
  ok := false;
  begin perform public.categorie_disponible(v_quad, j + 2, j + 1, '10:00', '10:00', 1);
  exception when sqlstate 'P0001' then ok := true; end;
  assert ok, 'ÉCHEC cas 10 : fin avant début';
  ok := false;
  begin perform public.categorie_disponible(v_quad, j, j + 200, '10:00', '10:00', 1);
  exception when sqlstate 'P0001' then ok := true; end;
  assert ok, 'ÉCHEC cas 10b : plus de 180 jours';
  ok := false;
  begin perform public.categorie_disponible(v_quad, j - 60, j - 59, '10:00', '10:00', 1);
  exception when sqlstate 'P0001' then ok := true; end;
  assert ok, 'ÉCHEC cas 10c : date passée';
  ok := false;
  begin perform public.categorie_disponible(v_quad, j, j + 1, '10:00', '10:00', 0);
  exception when sqlstate 'P0001' then ok := true; end;
  assert ok, 'ÉCHEC cas 10d : quantité 0';
  raise notice 'OK cas 10 : paramètres invalides refusés';
end;
$$;

-- Cas 11 : calendrier. J+1 : aucun quad pour partir ni rentrer ; J+3 : départ possible à 10 h.
do $$
declare
  j date := (select t_j.j from t_j);
  v_quad uuid := (select id from t_ids where cle = 'quad');
begin
  assert exists (select 1 from public.jours_complets_categorie(v_quad, 1, j, j + 10) c where c.jour = j + 1 and not c.depart and not c.retour),
    'ÉCHEC cas 11 : J+1 complet';
  assert not exists (select 1 from public.jours_complets_categorie(v_quad, 1, j, j + 10) c where c.jour = j + 6),
    'ÉCHEC cas 11b : J+6 libre';
  raise notice 'OK cas 11 : calendrier, jours complets seulement';
end;
$$;

-- Cas 12 : visiteur anonyme.
set local role anon;
do $$
declare
  j date := (select t_j.j from t_j);
  v_quad uuid := (select id from t_ids where cle = 'quad');
  ok boolean;
  n integer;
begin
  -- Lecture des tables : aucune ligne (RLS) ou refus.
  begin select count(*) into n from public.reservations; exception when insufficient_privilege then n := 0; end;
  assert n = 0, 'ÉCHEC cas 12 : anon lit des réservations';
  begin select count(*) into n from public.clients; exception when insufficient_privilege then n := 0; end;
  assert n = 0, 'ÉCHEC cas 12b : anon lit des clients';
  begin select count(*) into n from public.indisponibilites_vehicule; exception when insufficient_privilege then n := 0; end;
  assert n = 0, 'ÉCHEC cas 12c : anon lit des blocages';
  begin select count(*) into n from public.demandes_reservation; exception when insufficient_privilege then n := 0; end;
  assert n = 0, 'ÉCHEC cas 12d : anon lit des demandes';

  -- Fonctions internes ou staff : refusées.
  ok := false;
  begin perform public.unites_libres(v_quad, j, j + 1, '10:00', '10:00');
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'ÉCHEC cas 12e : anon appelle unites_libres';
  ok := false;
  begin perform public.unites_libres_categorie(v_quad, j, j + 1, '10:00', '10:00');
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'ÉCHEC cas 12f : anon appelle unites_libres_categorie';
  ok := false;
  begin perform public.creer_demande_publique_categorie('x', '+18095550001', null, v_quad, 1, j, j + 1, '10:00', '10:00', null, null, 'fr');
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'ÉCHEC cas 12g : anon appelle creer_demande_publique_categorie';
  ok := false;
  begin insert into public.demandes_reservation (nom, whatsapp, categorie_id, date_debut, date_fin) values ('x', '+18095550002', v_quad, j, j + 1);
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'ÉCHEC cas 12h : anon insère directement une demande';

  -- Anciennes fonctions par unité (après 0049) : refusées.
  ok := false;
  begin perform public.periodes_indisponibles_vehicule((select id from t_ids where cle = 'q1'));
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'ÉCHEC cas 12j : anon lit les périodes d''une unité (0049 appliquée ?)';
  ok := false;
  begin perform public.vehicules_publics_par_categorie(v_quad);
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'ÉCHEC cas 12k : anon liste les unités (0049 appliquée ?)';

  -- Seule réponse possible : vrai / faux.
  assert public.categorie_disponible(v_quad, j + 6, j + 7, '10:00', '10:00', 1) is true, 'ÉCHEC cas 12i : anon doit obtenir oui / non';
  raise notice 'OK cas 12 : anonyme, aucune lecture de réservation, client, blocage ni demande ; seulement oui / non';
end;
$$;
reset role;

-- Cas 13 : enregistrement d'une demande par catégorie (clé serveur).
set local role service_role;
do $$
declare
  j date := (select t_j.j from t_j);
  v_quad uuid := (select id from t_ids where cle = 'quad');
  r record;
begin
  select * into r from public.creer_demande_publique_categorie('Client site', '+18095550003', null, v_quad, 2, j + 1, j + 2, '10:00', '10:00', null, null, 'fr');
  assert r.disponible is false, 'ÉCHEC cas 13 : tout est pris, disponible doit être faux';
  assert r.prix_estime_usd = 100, 'ÉCHEC cas 13b : prix = 50 × 1 jour × 2 quads';
  assert (select vehicule_id is null and quantite = 2 and disponible_a_l_envoi = false
          from public.demandes_reservation where id = r.demande_id), 'ÉCHEC cas 13c : demande enregistrée sans unité, quantité 2';
  select * into r from public.creer_demande_publique_categorie('Client site', '+18095550003', null, v_quad, 2, j + 6, j + 7, '10:00', '10:00', null, null, 'fr');
  assert r.disponible is true, 'ÉCHEC cas 13d : libre, disponible doit être vrai';
  raise notice 'OK cas 13 : demande enregistrée avec catégorie et quantité, sous réserve si non disponible';
end;
$$;
reset role;

-- Cas 14 : staff, unités libres pour la conversion (ordre de création, sans q1 pris à J+3).
do $$
declare
  j date := (select t_j.j from t_j);
  v_quad uuid := (select id from t_ids where cle = 'quad');
  v_user uuid := gen_random_uuid();
  n integer;
begin
  -- Le déclencheur handle_new_user crée le profil (employé).
  insert into auth.users (id, email) values (v_user, 'staff-test@example.invalid');
  perform set_config('request.jwt.claim.sub', v_user::text, true);
  select count(*) into n from public.unites_libres_categorie(v_quad, j + 3, j + 4, '10:00', '10:00');
  assert n = 8, format('ÉCHEC cas 14 : 8 quads libres attendus le J+3 à 10 h, obtenu %s', n);
  raise notice 'OK cas 14 : le staff obtient les unités libres pour convertir';
end;
$$;

rollback;
