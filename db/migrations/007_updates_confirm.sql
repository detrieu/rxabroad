-- The day the last confirmation email went out, so an address gets at most one a day.
alter table public.update_subscribers add column if not exists confirm_sent_on date;
grant update, delete on public.update_subscribers to rxabroad_app;
