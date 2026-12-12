-- Option par réservation : masquer la ligne « Prix par jour » sur le contrat imprimable.
--
-- Le prix par jour du contrat n'est pas stocké : il est calculé à l'affichage
-- (prix_total_usd ÷ jours). Pour certaines locations à prix convenu, ce quotient ne
-- correspond à rien de négocié et ne doit pas apparaître. Cette case permet de l'enlever
-- réservation par réservation ; le prix total et le nombre de jours restent affichés.
--
-- Valeur par défaut false : aucun contrat existant ne change tant que la case n'est pas cochée.

alter table public.reservations
  add column if not exists masquer_prix_jour boolean not null default false;

comment on column public.reservations.masquer_prix_jour is
  'Si vrai, le contrat imprimable n''affiche pas la ligne « Prix par jour ».';
