-- Favourites: the places the owner likes most, one tap away in the list.
--
-- A flag of its own rather than another would_return value: it goes on top of
-- the status ("would return" and also a favourite), it doesn't replace it.
--
-- Not null with a default, so existing rows start unmarked. No new grants or
-- policies: the table-level ones already cover the column. It stays private —
-- get_shared_place doesn't return it.
alter table public.places
  add column is_favorite boolean not null default false;

comment on column public.places.is_favorite is 'Si el usuario ha marcado el sitio como favorito. Independiente de would_return.';
