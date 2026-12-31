-- "Pending": a place saved to try some day, not visited yet.
--
-- A fourth value of would_return rather than a separate "visited" flag on
-- purpose: a place nobody has been to can't have a verdict, so the two never
-- apply at once, and a flag would allow rows like "not visited, would return".
-- Marking it as visited is just editing it and picking a verdict.
--
-- Existing rows are untouched. Must be live before the code that offers the
-- option, or saving a pending place is rejected by the enum.
alter type public.would_return add value if not exists 'pending';

comment on column public.places.would_return is 'Estado del sitio: el veredicto (yes, no, maybe), o pending si aún no se ha visitado.';
