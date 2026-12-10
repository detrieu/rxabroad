-- Trip dates saved with the trip, what the reminder job has sent, and one shared daily email count.
alter table public.trips add column if not exists depart_on date;
alter table public.trips add column if not exists days integer check (days between 1 and 365);
create table if not exists public.trip_reminders_sent (
  trip_id uuid not null references public.trips(id) on delete cascade,
  kind    text not null,
  sent_on date not null default current_date,
  primary key (trip_id, kind)
);
create table if not exists public.email_daily (
  day   date primary key,
  count integer not null default 0
);
grant select, insert, update, delete on public.trip_reminders_sent to rxabroad_app;
grant select, insert, update, delete on public.email_daily to rxabroad_app;
