-- Réservation par catégorie — ÉTAPE RESTRICTIVE.
--
-- À appliquer UNIQUEMENT après le déploiement du formulaire /reservar par catégorie (0047),
-- quand plus aucune page ouverte n'utilise les anciennes fonctions.
--
-- Avant : n'importe quel visiteur pouvait appeler des fonctions qui donnaient, unité par
-- unité, les dates réservées ou bloquées (periodes_indisponibles_vehicule), la disponibilité
-- d'une unité précise (disponibilite_vehicule), la liste des unités d'une catégorie
-- (vehicules_publics_par_categorie) et une ancienne vérification par catégorie qui ignorait
-- les blocages (disponibilite_categorie).
-- Après : le site public ne peut plus qu'appeler categorie_disponible et
-- jours_complets_categorie (oui / non, aucune unité, aucune réservation).
--
-- Les fonctions ne sont pas supprimées : seul le droit d'exécution des visiteurs (anon) est
-- retiré. Le staff connecté (authenticated) les garde. creer_demande_publique (0034, clé
-- serveur uniquement) reste en place pour les pages ouvertes avant le déploiement.
--
-- RETOUR ARRIÈRE :
--   grant execute on function public.periodes_indisponibles_vehicule(uuid) to anon;
--   grant execute on function public.disponibilite_vehicule(uuid, date, date) to anon;
--   grant execute on function public.vehicules_publics_par_categorie(uuid) to anon;
--   grant execute on function public.disponibilite_categorie(uuid, date, date) to anon;

revoke execute on function public.periodes_indisponibles_vehicule(uuid) from public, anon;
revoke execute on function public.disponibilite_vehicule(uuid, date, date) from public, anon;
revoke execute on function public.vehicules_publics_par_categorie(uuid) from public, anon;
revoke execute on function public.disponibilite_categorie(uuid, date, date) from public, anon;
