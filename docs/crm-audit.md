# Audit CRM du panneau admin d'IVJ Rentcar (phase 0, lecture seule)

- **Date :** 24 décembre 2026.
- **Version auditée :** branche `master` au commit `cfee879` (migrations du dépôt jusqu'à `0044_contrats_vierges.sql`).
- **Production :** examinée en lecture seule (projet Supabase de production). Aucune écriture, aucune migration.
- **Contenu :** uniquement des chiffres agrégés, sans aucune donnée personnelle.

Légende des grilles : ✅ présent · 🟡 partiel · ❌ absent.

---

## 1. Inventaire écran par écran

Toutes les pages sont sous `src/app/admin/(protected)/`.

**Contrôle d'accès commun.** Le fichier `layout.tsx` renvoie vers `/admin/login` toute personne sans profil. Les pages réservées aux admins le vérifient aussi côté serveur (Utilisateurs, Journal, Rentabilité, création de véhicule).

**Données de référence en production :**

| Élément | Valeur |
|---|---|
| Réservations | 85, toutes au statut `confirmee` |
| Demandes | 24 au total : 11 `convertie`, 12 `rejetee`, 1 `contactee` |
| Véhicules | 18, tous `disponible` |
| Blocages | 0 |
| Fiches de contrat | 3 (4 créées, 1 supprimée), **aucune signée** |
| Comptes staff | 3, **tous `admin`** |

| Écran | Fichiers principaux | Ce qu'il fait aujourd'hui | Tables et champs utilisés |
|---|---|---|---|
| **Tableau de bord** (`/admin`) | `page.tsx` | 3 compteurs (en cours, à venir, disponibles aujourd'hui), 2 raccourcis (nouvelle réservation, nouveau client), liste des retours d'aujourd'hui et de demain, et des retards | vues `reservations_avec_phase` (`phase`) et `vehicules_disponibilite` (`loue_aujourd_hui`, `etat_operationnel`) ; `reservations` (`date_fin`, `date_retour_reelle`, `statut`) |
| **Demandes** (`/admin/demandes`) | `demandes/page.tsx`, `DemandesSuivi.tsx`, `PanneauDemande.tsx`, `NouvelleDemande.tsx`, `ConvertirDemandeButton.tsx`, `src/lib/demandes/*` | 4 onglets (À traiter, En discussion, Converties, Sans suite). Alertes « retard » (plus de 24 h sans contact) et « à relancer » (3 jours). Panneau latéral avec WhatsApp et courriel préremplis en 3 langues. « Marquer contactée », « Relance faite », relance prévue datée, motif obligatoire pour « Sans suite ». Saisie manuelle avec source. Recherche d'une fiche client existante par téléphone ou courriel, puis conversion en réservation | `demandes_reservation` (`statut`, `source`, `langue`, `whatsapp`, `whatsapp_a_verifier`, `contacte_le`, `derniere_relance_le`, `prochaine_relance_le`, `motif_sans_suite`, `notes_internes`, `prix_estime_usd`, `client_id`, `vehicule_id`, dates et heures) ; `clients` ; `reservations` (`demande_id`) |
| **Clients** (`/admin/clients`, `/clients/[id]`, `/clients/nuevo`) | `ClienteForm.tsx`, `DeleteClientButton.tsx` | Liste avec recherche (nom, téléphone, courriel, permis). Fiche d'identité (permis, cédula, passeport et dates d'expiration, nationalité, adresse, résidence, langue, notes). Liste des réservations du client. Suppression réservée aux admins | `clients` (tous les champs, dont `telephone_a_verifier` et `langue`) ; `reservations` (`client_id`) |
| **Garants** (`/admin/garantes`) | `GaranteForm.tsx` | Fiches de garants réutilisables dans les contrats | `garants` |
| **Réservations** (`/admin/reservations`, `/[id]`, `/nueva`) | `reservations/page.tsx`, `ReservationForm.tsx`, `DeleteReservationButton.tsx`, `MarcarDevueltoButton.tsx`, `RetournerReservationButton.tsx` | Liste paginée avec recherche (n°, client, véhicule, plaque) et compteurs. Phase calculée à l'heure de Las Terrenas en tenant compte du retour réel (`calcularFase`). Formulaire avec heures, lieu, prix convenu (`prix-reservation.ts`), assurance, caution, statut. Contrôle de chevauchement avec la marge de 2 h (`disponibilite.ts`). « Marquer rendu ». **Suppression définitive** (admin) | `reservations` (`statut`, `date_retour_reelle`, `prix_total_usd`, `caution_usd`, `assurance`, `masquer_prix_jour`, `numero`, `demande_id`) ; contrainte `pas_de_chevauchement` |
| **Contrats** (`/reservations/[id]/contrat`, `/editar`, `/firmar`, `/contrats/vierge/[numero]`) | `ContratForm.tsx`, `FirmarContratForm.tsx`, `SignaturePad.tsx`, `ContratPrintable.tsx`, `ContratViergeBouton.tsx` | Fiche contrat : heure de remise, couleur, franchise, acompte, solde, moyen de paiement, devise, carburant, accessoires, garant. Signature électronique du client. Impression. Contrats vierges numérotés | `contrats_location` (`abono_usd`, `solde_usd`, `moyen_paiement`, `devise_recue`, `niveau_essence`, `accessoires`, `signature_client`, `signe_a`, champs garant) ; `contrats_vierges` |
| **Calendrier** (`/admin/calendrier`) | `calendrier/page.tsx`, `CalendrierGrid.tsx` | Vue mensuelle de la flotte (réservations et blocages), compteur « libres » par groupe, jour de rotation partagé | `vehicules`, `reservations`, `indisponibilites_vehicule` |
| **Blocages** (`/admin/blocages/nuevo`, `/[id]`) | `BlocageForm.tsx` | Indisponibilités datées d'un véhicule, avec motif. Ouvertes depuis le calendrier ou la fiche véhicule ; pas d'entrée dans le menu | `indisponibilites_vehicule` (contrainte `pas_de_chevauchement_indispo`, entre blocages seulement) |
| **Véhicules** (`/admin/vehicules`) | `VehiculeForm.tsx`, `VehiculeRowActions.tsx`, `ActifCategorieButton.tsx`, `OrdreCategorieButtons.tsx` | Flotte, état opérationnel, photo, couleur, solde d'achat, retrait avec raison, ordre des catégories, historique d'entretien et blocages sur la fiche | `vehicules`, `categories_vehicules`, `entretiens`, `indisponibilites_vehicule`, vue `vehicules_disponibilite` |
| **Tarifs** (`/admin/tarifs`) | `tarifs/page.tsx`, `TarifaInput.tsx` | Grille par catégorie et par palier de durée (1-3 j, 4 j et plus, 15 j et plus). Modification réservée aux admins | `tarifs` (`palier`, `prix_usd`) ; fonction `calculer_prix_total` |
| **Entretiens** (`/admin/entretiens/voitures`, `/quads`) | `EntretiensListe.tsx`, `EntretienForm.tsx` | Historique d'entretien, coût, prochain entretien (alerte à 30 jours, calculée en UTC) | `entretiens` |
| **Rentabilité** (admin, `/rentabilite/voitures`, `/quads`) | `RentabiliteVue.tsx`, `RentabiliteClientsListe.tsx` | Revenus (prix des réservations) moins entretiens, solde d'achat, par véhicule et par période, plus une liste des clients | `reservations`, `contrats_location` (`solde_usd`), `entretiens`, `vehicules` |
| **Journal** (admin, `/admin/journal`) | `journal/page.tsx` | Historique des insertions, modifications et suppressions, alimenté par déclencheurs sur 11 tables | `journal_activite` (`operation`, `table_cible`, `anciennes_valeurs`, `nouvelles_valeurs`) |
| **Utilisateurs** (admin, `/admin/utilisateurs`) | `UsuarioForm.tsx`, `UsuarioEditForm.tsx` | Création de comptes et choix du rôle admin ou employé | `profiles` (`role`) |
| **Aide** (`/admin/aide`) | `aide/page.tsx`, `AideTabs.tsx` | Mode d'emploi intégré | — |

**Côté serveur :** `src/app/api/demandes/route.ts` enregistre une demande web avec `creer_demande_publique`, puis envoie un courriel **interne** via Resend (`src/lib/demandes/notification.ts`).

---

## 2. Grille de comparaison

| Fonction | IVJ | Preuve et commentaire |
|---|---|---|
| Fiche client 360° (demandes, réservations, contrats, paiements, notes, relances sur une page) | 🟡 | `clients/[id]/page.tsx` : identité, notes libres et liste des réservations seulement. Pas de demandes, contrats, paiements ni chronologie. |
| Pipeline des demandes en colonnes avec glisser-déposer | 🟡 | `DemandesSuivi.tsx` : 4 **onglets** (liste), pas de colonnes ni de glisser-déposer. Les statuts sont `nouvelle`, `contactee`, `convertie`, `rejetee` ; il n'existe pas d'étape « devis envoyé ». |
| Tâches et rappels (date, responsable, vue « à faire aujourd'hui ») | 🟡 | `prochaine_relance_le` et les alertes retard/relance existent pour les **demandes** (`src/lib/demandes/suivi.ts`). Il n'existe ni table de tâches, ni responsable, ni page « Aujourd'hui ». |
| Responsable assigné à une demande ou une réservation | ❌ | Seul `created_by` existe (auteur de la saisie), aucun champ « responsable ». |
| Modèles de messages WhatsApp et courriel en 3 langues, préremplis | 🟡 | `src/lib/contact-messages.ts` : **un seul** message (premier contact ou relance), en fr/en/es, avec nom, véhicule, dates et prix estimé recalculé en base. Non modifiable par l'équipe ; pas de modèle pour confirmation, rappel de livraison, retour ou avis. |
| Accusé de réception automatique après une demande web | ❌ | `notification.ts` envoie le courriel **à l'entreprise** seulement. Le client ne reçoit rien. |
| Détection et fusion des doublons clients | 🟡 | Détection : `src/lib/demandes/correspondance.ts` (téléphone E.164 normalisé, courriel en minuscules) lors du traitement d'une demande ; téléphones normalisés en base (0030, 0031). **Pas de fusion**, pas d'alerte dans `ClienteForm` à la création manuelle. |
| Étiquettes clients et source d'acquisition | 🟡 | `demandes_reservation.source` (site, WhatsApp, courriel, téléphone, comptoir, autre) existe sur la **demande**. Pas d'étiquettes ni de source sur la fiche client. |
| Registre des paiements (acompte, solde, caution versée et rendue, moyen, devise, reçu) | 🟡 | Un seul enregistrement par contrat dans `contrats_location` (`abono_usd`, `solde_usd`, `moyen_paiement` espèces/carte, `devise_recue`). Pas d'historique de versements, pas de suivi caution rendue, pas de reçu. |
| Check-in / check-out (photos, kilométrage, carburant, dommages, signature) | 🟡 | Au départ seulement : carburant (`niveau_essence`), accessoires et signature (`contrats_location`). Pas de kilométrage, photos d'état ni dommages ; rien au retour, à part `date_retour_reelle`. |
| Calendrier des tarifs par saison et par catégorie | 🟡 | `tarifs` : par catégorie et par palier de durée, **sans saison**. |
| Tableau de bord (occupation, encaissé vs à venir, conversion, délai de 1re réponse, retards) | 🟡 | `page.tsx` : 3 compteurs et liste des retours et retards. La Rentabilité donne des revenus par période. Pas de taux d'occupation, de conversion ni de délai de réponse, alors que `contacte_le` et `created_at` permettraient de le calculer. |
| Export CSV (clients, réservations, paiements) | ❌ | Aucun export dans `src/`. |
| Rôles admin et employé appliqués (RLS et interface) | 🟡 | Le mécanisme existe : `est_admin()` et `est_staff()`, suppressions réservées aux admins en base, menu filtré dans `Sidebar.tsx`, pages admin vérifiées côté serveur. Mais **les 3 comptes sont admin**. Un employé pourrait lire les données de rentabilité directement par l'API (RLS `select` ouverte à tout le staff sur `reservations` et `entretiens`). |
| Recherche globale (nom, téléphone, plaque, n° de réservation) | 🟡 | Recherche **par écran** : Clients (nom, téléphone, courriel, permis), Réservations (n°, client, véhicule, plaque). Pas de recherche unique dans l'en-tête. |
| Demande d'avis Google après le retour | ❌ | Rien dans `src/`. |

---

## 3. Défauts connus (audit du 23 déc. 2026) : revérification

| # | Défaut | Toujours présent ? | Constat |
|---|---|---|---|
| 1 | **P0 : réservation admin possible sur un véhicule bloqué ou en maintenance** | **Oui** | `ReservationForm.tsx` ne lit que `reservations`. Il ne consulte ni `indisponibilites_vehicule` ni `etat_operationnel`, et la liste des véhicules ne filtre que sur `actif`. La contrainte `pas_de_chevauchement` (0042) ne porte que sur les réservations entre elles. Constat de plus : la fonction publique `disponibilite_categorie` ignore aussi les blocages (`disponibilite_vehicule` et `periodes_indisponibles_vehicule`, elles, en tiennent compte). Aucun impact aujourd'hui (0 blocage, 18 véhicules `disponible`), mais la faille est réelle. |
| 2 | Pas de registre des paiements | **Oui** | Voir la grille : un seul enregistrement par contrat. |
| 3 | Contrat non figé après signature | **Oui** | `contrat/editar/page.tsx` et `ContratForm.tsx` ne testent pas `signe_a`. La RLS `contrats_update_staff` autorise toute modification. Aucune copie figée. (0 contrat signé en production pour l'instant.) |
| 4 | Annulations par suppression | **Oui, en partie** | Le statut `annulee` existe et le panneau des demandes l'utilise. Mais `DeleteReservationButton.tsx` fait un `delete()` définitif, et il n'y a pas de champ motif. Production : 0 réservation `annulee`, alors que le journal compte 11 suppressions de réservations. |
| 5 | Tous les comptes sont admin | **Oui** | 3 profils, tous `admin`. |
| 6 | Pas d'accusé de réception | **Oui** | Courriel interne seulement. |
| 7 | Vues du tableau de bord qui ignorent `date_retour_reelle` et utilisent l'heure UTC | **Oui** | `reservations_avec_phase` et `vehicules_disponibilite` utilisent `CURRENT_DATE`, en UTC (fuseau de la base : UTC), sans `date_retour_reelle`. Dans `page.tsx`, « aujourd'hui » et « demain » viennent de `toISOString()`, donc de l'UTC. Résultat : entre 20 h et minuit à Las Terrenas, le tableau de bord est déjà au lendemain, et ses compteurs peuvent contredire la liste des réservations (qui utilise `calcularFase` et `aujourdhui()`). Même défaut UTC dans `EntretiensListe.tsx` et `EntretienForm.tsx`. |

---

## 4. Plan en phases (ajusté)

Ajustements principaux par rapport au plan proposé :
- **Phase 4 (paiements et contrat figé) avant la phase 2 :** l'en-tête de la fiche 360° affiche le « total encaissé », qui doit venir du registre des paiements et non d'une approximation.
- **Phase 7 (rôles) en dernier :** comme tous les comptes sont admin, elle n'est urgente que si vous créez des comptes employés avant. Dans ce cas, la remonter juste après la phase 1.
- **Un ajout au P0 :** la fonction publique `disponibilite_categorie` doit aussi tenir compte des blocages. Comme elle concerne le site public, elle demande votre accord explicite.

Ordre recommandé : **1 → 4 → 2 → 3 → 5 → 6 → 7**.

### Phase 1 : fiabilité (prérequis). Effort **M**

- **Migration `0045_…`, contrôles en base :**
  - un déclencheur sur `reservations` qui refuse toute réservation non annulée qui chevauche un blocage du même véhicule, ou dont le véhicule est en `maintenance` ou `hors_service` ;
  - la même vérification, dans l'autre sens, sur `indisponibilites_vehicule` (un blocage ne peut pas couvrir une réservation existante).

  Une contrainte d'exclusion entre deux tables n'existe pas, d'où le déclencheur, avec un verrou par véhicule contre les doubles saisies simultanées.
- **Migration `0045_…`, annulation :** colonnes `motif_annulation` et `annulee_le` ; la RLS `delete` sur `reservations` est retirée (ou limitée aux réservations sans contrat).
- **Migration `0045_…`, tableau de bord :** les vues sont recréées avec la date de Las Terrenas (`(now() at time zone 'America/Santo_Domingo')::date`) et `date_retour_reelle`. Les colonnes existantes restent identiques, seul le calcul change.
- **Formulaire de réservation :** même vérification avant enregistrement, message clair en 3 langues. La logique se range à côté de `disponibilite.ts`, sans créer une deuxième règle de chevauchement.
- **Annulation :** le bouton « Supprimer » devient « Annuler la réservation », avec un motif obligatoire.
- **Tableau de bord et entretiens :** « aujourd'hui » vient de `aujourdhui()`.
- **Optionnel, site public :** `disponibilite_categorie` tient compte des blocages.
- **Avant d'appliquer :** une requête en lecture seule vérifie qu'aucune donnée existante ne viole les nouvelles règles (aujourd'hui : 0 blocage, donc aucun conflit attendu).
- **Risques :** le déclencheur refuse des saisies qui passaient avant (c'est le but) ; les messages d'erreur doivent être compréhensibles.

### Phase 4 : paiements et contrat figé. Effort **L**

- **Migration :** table `paiements` (réservation, type acompte/solde/caution/caution rendue/remboursement, montant, devise USD/DOP, moyen espèces/carte/virement, date, reçu par, note) avec RLS. Elle peut être alimentée par une reprise, **non appliquée sans votre accord**, des acomptes déjà saisis dans `contrats_location.abono_usd` (3 fiches).
- **Migration :** colonne `contenu_fige jsonb` sur `contrats_location`, remplie à la signature, plus un déclencheur qui refuse toute modification d'un contrat signé.
- **Écrans :**
  - bloc « Paiements » sur la réservation, avec le solde restant (prix convenu moins encaissements) ;
  - reçu imprimable en 3 langues ;
  - contrat signé en lecture seule.
- **Risques :**
  - choisir le taux de change pour les DOP. Proposition : enregistrer le montant dans la devise reçue, sans conversion automatique ;
  - ne pas toucher au contrat imprimable, sauf pour afficher la copie figée.

### Phase 2 : fiche client 360° et doublons. Effort **M à L**

- **Migration :**
  - colonnes `etiquettes text[]` (liste fermée : VIP, récurrent, à éviter, agence…) et `source` sur `clients` ;
  - fonction de fusion réservée aux admins : elle déplace réservations, demandes et paiements vers la fiche gardée, puis supprime l'autre fiche, le tout journalisé.
- **Écran :**
  - en-tête : nombre de locations, total encaissé (phase 4), dernière visite, langue, étiquettes ;
  - une chronologie unique tirée de `demandes_reservation`, `reservations`, `contrats_location`, `paiements` et `journal_activite`.
- **Doublons :** alerte « client probablement déjà existant » dans `ClienteForm.tsx`, en réutilisant `correspondance.ts`.
- **Risques :**
  - `journal_activite` n'est lisible que par les admins (RLS) : pour un employé, la chronologie ne montrera pas les changements de statut ;
  - une fusion est irréversible : il faut une confirmation et une trace dans le journal.

### Phase 3 : pipeline et tâches. Effort **L**

- **Migration :**
  - `responsable_id` sur `demandes_reservation` et `reservations` ;
  - table `taches` (titre, échéance, responsable, lien vers demande, réservation ou client, `faite_le`) avec RLS ;
  - un statut `devis_envoye` à ajouter **si vous le voulez**. Il modifie la contrainte `statut`, donc il faut votre accord.
- **Écrans :**
  - vue en colonnes des demandes, glisser-déposer qui écrit les dates de contact existantes (`contacte_le`, `derniere_relance_le`), avec les onglets actuels conservés en vue liste ;
  - page « Aujourd'hui » : livraisons, retours, relances dues, tâches en retard, toutes calculées avec `aujourdhui()`.
- **Risques :** le glisser-déposer sur téléphone (390 px) demande une alternative au toucher (menu « Déplacer vers… »).

### Phase 5 : check-in / check-out. Effort **L**

- **Migration :**
  - table `etats_vehicule` (réservation, moment départ/retour, kilométrage, carburant, dommages en JSON, signature, fait par) ;
  - un bucket Supabase Storage **privé** pour les photos, avec règles d'accès réservées au staff. Le bucket des photos de flotte (0018) est distinct et reste tel quel.
- **Écrans :** saisie au départ et au retour, schéma simple des dommages, comparaison des deux côte à côte sur la réservation.
- **Risques :**
  - taille des photos prises au téléphone (à compresser avant l'envoi) ;
  - le carburant existe déjà dans `contrats_location.niveau_essence` : il faut décider s'il est repris ou gardé à côté.

### Phase 6 : modèles de messages et automatisations sûres. Effort **M à L**

- **Migration :** table `modeles_messages` (clé, langue, texte avec variables), modifiable par les admins.
- **Messages :** les messages de `contact-messages.ts` deviennent les modèles par défaut. Boutons `wa.me` préremplis pour confirmation, rappel de livraison, retour et demande d'avis Google.
- **Accusé de réception automatique :** courriel au client **sans prix ni disponibilité**, avec Resend, déjà en place. Il ne touche que les demandes qui ont un courriel ; beaucoup arrivent par WhatsApp seulement.
- **Rapport quotidien interne à 7 h, heure de Las Terrenas :** nécessite une tâche planifiée Vercel Cron, une nouvelle configuration, donc votre accord.
- **Règle respectée :** aucun message avec prix, disponibilité ou remboursement n'est envoyé automatiquement ; ces messages restent des brouillons.
- **Risques :** réputation de l'adresse d'envoi (SPF et DKIM déjà configurés pour Resend ?) ; consentement du client pour le courriel.

### Phase 7 : pilotage et rôles. Effort **M à L**

- **Indicateurs :** occupation (jours loués sur jours disponibles, blocages exclus), encaissé (phase 4), à venir, conversion des demandes, délai de première réponse (`contacte_le - created_at`), retards.
- **Exports CSV :** clients, réservations, paiements.
- **Rôles :**
  - un employé ne voit ni la rentabilité, ni le journal, ni les utilisateurs. C'est déjà le cas dans l'interface ;
  - en base, il faut passer par des vues ou fonctions réservées aux admins pour les montants agrégés. Masquer `prix_total_usd` à un employé casserait son formulaire de réservation : c'est à arbitrer.
- **Risques :** sans compte employé réel, les tests se font sur une base locale avec un faux compte.

---

## 5. Points sur lesquels j'ai besoin de votre décision avant la phase 1

1. Valider l'ordre **1 → 4 → 2 → 3 → 5 → 6 → 7**.
2. Phase 1 : faut-il **aussi** corriger `disponibilite_categorie` (site public) pour qu'elle tienne compte des blocages ?
3. Phase 1 : suppression d'une réservation **interdite à tous**, ou permise aux admins seulement pour une réservation sans contrat ?
4. Phase 1 : quels **motifs d'annulation** proposer ? Par exemple : client annulé, non présenté, véhicule indisponible, doublon, autre.
