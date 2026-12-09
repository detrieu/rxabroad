-- Optional updates list: an email address and the day of consent (no exact time), never the search or the medicine.
-- confirmed_at is set by the alerts run after the confirmation email.
create table if not exists public.update_subscribers (
  id              uuid primary key default gen_random_uuid(),
  email           text not null unique check (char_length(email) between 3 and 254 and position('@' in email) > 0),
  consented_at    date not null default current_date,
  consent_version text not null,
  confirmed_at    timestamptz
);

grant select, insert on public.update_subscribers to rxabroad_app;
