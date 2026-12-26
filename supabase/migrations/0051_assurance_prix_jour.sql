-- Prix de l'assurance par jour, saisi dans la réservation.
--
-- Jusqu'ici la case « Assurance » n'acceptait que du texte (n° de police, assureur) et la
-- ligne « Seguro » du contrat restait sans montant. Cette colonne garde le prix par jour de
-- l'assurance (ex. 15 US$). Le montant de l'assurance = prix par jour × jours loués ; il est
-- imprimé sur la ligne « Seguro » et compté dans le solde à payer, sans changer
-- prix_total_usd, qui reste le prix de la location seule (ligne « Precio total (alquiler) »).
--
-- Valeur par défaut null : aucune réservation ni aucun contrat existant ne change.
-- La copie figée à la signature (migration 0046) inclut désormais ce prix.

begin;

alter table public.reservations
  add column if not exists assurance_prix_jour_usd numeric(10, 2)
    check (assurance_prix_jour_usd is null or assurance_prix_jour_usd >= 0);

comment on column public.reservations.assurance_prix_jour_usd is
  'Prix de l''assurance par jour (US$). Montant de l''assurance = ce prix × jours loués, imprimé sur la ligne « Seguro » du contrat et ajouté au solde à payer. Non compris dans prix_total_usd.';

-- Signature : même fonction que la migration 0046, avec le prix de l'assurance dans la copie.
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
      'assurance_prix_jour_usd', r.assurance_prix_jour_usd,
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

revoke execute on function public.figer_contrat_signe() from public, anon, authenticated;

commit;
