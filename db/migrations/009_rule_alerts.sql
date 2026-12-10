-- What each medicine/country pair tells travelers, hashed, so the rule-alert job can see when it changes. Data facts only, no user data.
create table if not exists public.rule_fingerprints (
  drug_id     text not null,
  country     text not null,
  fingerprint text not null,
  changed_on  date not null default current_date,
  primary key (drug_id, country)
);
grant select, insert, update, delete on public.rule_fingerprints to rxabroad_app;
