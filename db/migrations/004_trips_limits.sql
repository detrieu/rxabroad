-- The first limits (14 destinations, 50 medicines) were set when the app had 14 countries and 50 medicines.
-- It now has more of both, so bigger trips failed with a database error. These leave room to grow;
-- src/lib/trips.ts caps input at the same numbers.

alter table public.trips drop constraint if exists trips_destinations_check;
alter table public.trips drop constraint if exists trips_meds_check;
alter table public.trips add constraint trips_destinations_check check (cardinality(destinations) <= 30);
alter table public.trips add constraint trips_meds_check check (cardinality(meds) <= 150);
