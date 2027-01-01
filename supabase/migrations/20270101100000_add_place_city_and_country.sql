-- Where a place is, apart from its address: "what did I have saved in Lisbon?"
-- can't be answered from `location`, which is free text or a pasted maps link.
--
-- Both nullable and independent of each other. Nothing can be backfilled from
-- `location`, so the rows saved before this stay empty until they are edited.
--
-- The country is an ISO 3166-1 alpha-2 code rather than a name, so it is
-- always written the same way and the app owns how it reads. The constraint
-- checks the shape only; the list itself lives in lib/country.ts.
alter table public.places
  add column city text,
  add column country text,
  add constraint places_city_length
    check (char_length(city) between 1 and 80),
  add constraint places_country_format
    check (country ~ '^[A-Z]{2}$');

comment on column public.places.city is 'Ciudad del sitio. Texto libre; la app sugiere las ya usadas.';
comment on column public.places.country is 'País del sitio, código ISO 3166-1 alfa-2.';

-- They travel on the share link for the same reason the address does: they say
-- where the place is, not what its owner thinks of it.
--
-- The return type can't be altered in place, so the function is replaced. What
-- 20260826161515 and 20260914100000 say about it still holds.
drop function public.get_shared_place(uuid);

create function public.get_shared_place(token uuid)
returns table (
  name text,
  category public.place_category,
  description text,
  city text,
  country text,
  location text,
  phone text,
  phone_secondary text,
  url text
)
language sql
security definer
set search_path = ''
stable
as $$
  select
    p.name,
    p.category,
    case when p.share_description then p.description end,
    p.city,
    p.country,
    p.location,
    p.phone,
    p.phone_secondary,
    p.url
  from public.places p
  where p.share_token = token;
$$;

comment on function public.get_shared_place(uuid) is 'Devuelve el sitio de un enlace compartido, o nada si el token no existe. Las notas solo si share_description.';

-- Dropping the function dropped its grants with it; same ones as before.
revoke execute on function public.get_shared_place(uuid) from public;
grant execute on function public.get_shared_place(uuid) to anon, authenticated;
