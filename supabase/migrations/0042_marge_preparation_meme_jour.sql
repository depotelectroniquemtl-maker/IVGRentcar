-- Deux locations du même véhicule le même jour, avec 2 h de préparation entre le retour
-- et la livraison suivante.
--
-- Avant : la contrainte pas_de_chevauchement comparait des jours entiers
-- (daterange '[]') : un retour le 15 à 10 h empêchait toute livraison le 15, même à 18 h.
--
-- Après : la contrainte compare les dates ET heures complètes (heure locale de Las Terrenas,
-- America/Santo_Domingo, saisie telle quelle ; pas d'heure d'été en République dominicaine,
-- donc aucune conversion). Chaque réservation occupe l'intervalle
--   [date_debut + heure_debut, date_fin + heure_fin + marge)
-- Deux réservations actives du même véhicule sont en conflit si
--   début_A < fin_B + marge  ET  début_B < fin_A + marge.
-- Une livraison exactement 2 h après le retour est acceptée ; moins de 2 h est refusé.
--
-- Heure absente (comportement sûr, aucune heure inventée) :
--   - heure_debut absente : la réservation commence à minuit le jour de début ;
--   - heure_fin absente : elle occupe tout le jour de fin (jusqu'à minuit), sans marge,
--     comme avant : pas de deuxième location ce jour-là, le lendemain reste libre.
--
-- La marge est définie à un seul endroit côté base : public.marge_preparation().
-- Côté application, la même valeur : MARGE_PREPARATION_MINUTES (src/lib/disponibilite.ts).
--
-- Contrôle ajouté (nécessaire pour un intervalle valide) : pour une location sur une seule
-- journée, l'heure de retour ne peut pas précéder l'heure de prise en charge.
--
-- Inchangé : statuts, prix (calculer_prix_total compte des jours), blocages
-- (indisponibilites_vehicule et pas_de_chevauchement_indispo), fonctions publiques
-- disponibilite_vehicule / disponibilite_categorie / periodes_indisponibles_vehicule (le site
-- public impose 10 h → 10 h : elles restent plus strictes, donc sûres).
-- Aucune ligne existante n'est modifiée. Vérifié en lecture seule avant préparation :
-- 0 paire de réservations actives en conflit avec la nouvelle règle, 0 location d'une
-- journée avec retour avant la prise en charge.
--
-- RETOUR ARRIÈRE :
--   alter table public.reservations drop constraint pas_de_chevauchement;
--   alter table public.reservations drop constraint heures_valides_meme_jour;
--   alter table public.reservations add constraint pas_de_chevauchement
--     exclude using gist (vehicule_id with =, daterange(date_debut, date_fin, '[]') with &&)
--     where (statut <> 'annulee');
--   drop function public.marge_preparation();
--   (le retour arrière échoue si des locations le même jour ont été enregistrées entre-temps)

begin;

create or replace function public.marge_preparation()
returns interval
language sql
immutable
parallel safe
set search_path = ''
as $$ select interval '120 minutes' $$;

comment on function public.marge_preparation() is
  'Marge de préparation entre le retour d''un véhicule et la livraison suivante (2 h). Même valeur que MARGE_PREPARATION_MINUTES côté application.';

alter table public.reservations
  add constraint heures_valides_meme_jour
  check (date_debut <> date_fin or heure_debut is null or heure_fin is null or heure_fin >= heure_debut);

alter table public.reservations drop constraint pas_de_chevauchement;

alter table public.reservations
  add constraint pas_de_chevauchement
  exclude using gist (
    vehicule_id with =,
    tsrange(
      date_debut + coalesce(heure_debut, time '00:00'),
      case
        when heure_fin is null then (date_fin + 1)::timestamp
        else date_fin + heure_fin + public.marge_preparation()
      end,
      '[)'
    ) with &&
  )
  where (statut <> 'annulee');

commit;
