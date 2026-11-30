-- The app connects as rxabroad_app, which can only read and write the rows it needs. The owner role is kept
-- for migrations. The role and its password are created once in the Neon console or by SQL outside this repo.

grant usage on schema public to rxabroad_app;
grant select, insert, update, delete on public.trips to rxabroad_app;
grant insert on public.feedback to rxabroad_app;
grant select, insert, update on public.search_misses to rxabroad_app;
