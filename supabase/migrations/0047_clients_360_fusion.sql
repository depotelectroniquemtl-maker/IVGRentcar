-- Phase 2 du CRM : fiche client 360° et fusion des doublons.
--
-- 1. clients.etiquettes : liste fermée (vip, recurrent, a_eviter, agence), vide par défaut.
-- 2. clients.source : d'où vient le client, facultatif. Mêmes valeurs que
--    demandes_reservation.source, plus recommandation, agence et reseaux_sociaux.
-- 3. fusionner_clients(p_garder, p_supprimer) : réservée aux admins (contrôlé dans la
--    fonction). Elle déplace les réservations et les demandes de la fiche supprimée vers la
--    fiche gardée (les paiements et contrats suivent leur réservation), complète les champs
--    vides de la fiche gardée avec ceux de l'autre, réunit les étiquettes, ajoute une ligne de
--    trace dans les notes, puis supprime l'autre fiche. Tout se passe dans une seule
--    transaction ; chaque modification est inscrite au journal d'activité par les
--    déclencheurs existants (la fiche supprimée y est conservée en entier).
--    Une fusion est irréversible depuis l'application.
--
-- Aucune ligne existante n'est modifiée par cette migration (colonnes ajoutées vides).
--
-- RETOUR ARRIÈRE (dans une transaction). Les fusions déjà faites ne sont pas défaites : la
-- fiche supprimée reste lisible dans journal_activite (opération DELETE sur clients).
--   drop function public.fusionner_clients(uuid, uuid);
--   alter table public.clients drop constraint etiquettes_valides, drop constraint source_valide;
--   alter table public.clients drop column etiquettes, drop column source;

begin;

alter table public.clients
  add column etiquettes text[] not null default '{}',
  add column source text;

alter table public.clients
  add constraint etiquettes_valides check (
    etiquettes <@ array['vip', 'recurrent', 'a_eviter', 'agence']::text[]
  ),
  add constraint source_valide check (
    source is null
    or source in ('site', 'whatsapp', 'courriel', 'telephone', 'comptoir', 'recommandation', 'agence', 'reseaux_sociaux', 'autre')
  );

comment on column public.clients.etiquettes is 'Étiquettes de la fiche (vip, recurrent, a_eviter, agence).';
comment on column public.clients.source is 'Origine du client : mêmes valeurs que demandes_reservation.source (site, whatsapp, courriel, telephone, comptoir, autre), plus recommandation, agence, reseaux_sociaux.';

create or replace function public.fusionner_clients(p_garder uuid, p_supprimer uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.clients%rowtype;
  s public.clients%rowtype;
begin
  if not public.est_admin() then
    raise exception using errcode = '42501', message = 'Fusion réservée aux administrateurs.';
  end if;
  if p_garder is null or p_supprimer is null or p_garder = p_supprimer then
    raise exception using errcode = '22023', message = 'Choisissez deux fiches différentes.';
  end if;

  -- Verrou des deux fiches, toujours dans le même ordre (pas d'interblocage).
  perform 1 from public.clients where id in (p_garder, p_supprimer) order by id for update;
  select * into g from public.clients where id = p_garder;
  select * into s from public.clients where id = p_supprimer;
  if g.id is null or s.id is null then
    raise exception using errcode = 'P0002', message = 'Fiche introuvable.';
  end if;

  update public.reservations set client_id = p_garder where client_id = p_supprimer;
  update public.demandes_reservation set client_id = p_garder where client_id = p_supprimer;

  update public.clients set
    -- Téléphone : celui de la fiche gardée, sinon celui de l'autre (avec son marqueur).
    telephone = coalesce(g.telephone, s.telephone),
    telephone_original = case when g.telephone is null then s.telephone_original else g.telephone_original end,
    telephone_a_verifier = case when g.telephone is null then s.telephone_a_verifier else g.telephone_a_verifier end,
    email = coalesce(nullif(trim(g.email), ''), s.email),
    numero_permis = coalesce(nullif(trim(g.numero_permis), ''), s.numero_permis),
    permis_expiration = coalesce(g.permis_expiration, s.permis_expiration),
    cedula = coalesce(nullif(trim(g.cedula), ''), s.cedula),
    passeport = coalesce(nullif(trim(g.passeport), ''), s.passeport),
    passeport_expiration = coalesce(g.passeport_expiration, s.passeport_expiration),
    nationalite = coalesce(nullif(trim(g.nationalite), ''), s.nationalite),
    adresse = coalesce(nullif(trim(g.adresse), ''), s.adresse),
    residencia = coalesce(nullif(trim(g.residencia), ''), s.residencia),
    langue = coalesce(g.langue, s.langue),
    source = coalesce(g.source, s.source),
    etiquettes = array(select distinct e from unnest(g.etiquettes || s.etiquettes) e order by e),
    notes = concat_ws(
      E'\n',
      nullif(trim(g.notes), ''),
      nullif(trim(s.notes), ''),
      format('[%s] Fiche fusionnée : %s', public.aujourdhui_las_terrenas(), s.nom)
    )
  where id = p_garder;

  delete from public.clients where id = p_supprimer;
end;
$$;

comment on function public.fusionner_clients(uuid, uuid) is
  'Fusionne deux fiches clients (admin) : déplace réservations et demandes, complète la fiche gardée, supprime l''autre.';

revoke execute on function public.fusionner_clients(uuid, uuid) from public, anon;
grant execute on function public.fusionner_clients(uuid, uuid) to authenticated;

commit;
