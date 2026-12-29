-- AquaTrace: wells, water levels and water tests.
-- Every request from the website runs as app_user with app.user_id set, so the
-- rules below decide what each person can see and change.

create role app_user nologin;
grant app_user to current_user with set true;

create table public.districts (
  slug text primary key,
  name text not null,
  province text not null
);

create table public.admins (
  user_id text primary key
);

create table public.wells (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  name text not null check (length(name) between 1 and 60),
  district text not null references public.districts,
  lon double precision not null check (lon between 60 and 78),
  lat double precision not null check (lat between 23 and 38),
  public_lon double precision not null default 0,
  public_lat double precision not null default 0,
  depth_ft integer check (depth_ft between 5 and 2000),
  pump text check (pump in ('electric', 'diesel', 'solar', 'hand', 'other')),
  crop text check (length(crop) <= 40),
  is_example boolean not null default false,
  created_at timestamptz not null default now()
);
create index wells_owner on public.wells (owner_id);
create index wells_district on public.wells (district);

create table public.levels (
  id uuid primary key default gen_random_uuid(),
  well_id uuid not null references public.wells on delete cascade,
  measured_on date not null check (measured_on >= '1990-01-01'),
  level_ft numeric(6, 1) not null check (level_ft between 0 and 2000),
  photo text check (length(photo) <= 400000 and photo like 'data:image/jpeg;base64,%'),
  needs_check boolean not null default false,
  created_at timestamptz not null default now(),
  unique (well_id, measured_on)
);

create table public.quality (
  id uuid primary key default gen_random_uuid(),
  well_id uuid not null references public.wells on delete cascade,
  tested_on date not null check (tested_on >= '1990-01-01'),
  arsenic text check (arsenic in ('0-10', '10-25', '25-50', '50-100', '100-250', '250+')),
  tds integer check (tds between 0 and 50000),
  method text not null check (method in ('kit', 'meter', 'lab')),
  photo text check (length(photo) <= 400000 and photo like 'data:image/jpeg;base64,%'),
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  check (arsenic is not null or tds is not null)
);
create index quality_well on public.quality (well_id);

create function public.current_user_id() returns text
language sql stable set search_path = ''
as $$ select nullif(current_setting('app.user_id', true), '') $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = public.current_user_id()) $$;

-- The public position is moved 0.5 to 1 km in a random direction, once.
create function public.hide_location() returns trigger
language plpgsql set search_path = ''
as $$
declare
  angle double precision := random() * 2 * pi();
  km double precision := 0.5 + random() * 0.5;
begin
  if tg_op = 'UPDATE' then
    new.lon := old.lon; new.lat := old.lat;
    new.public_lon := old.public_lon; new.public_lat := old.public_lat;
    new.owner_id := old.owner_id; new.is_example := old.is_example;
    return new;
  end if;
  new.public_lat := round((new.lat + km * sin(angle) / 110.57)::numeric, 4);
  new.public_lon := round((new.lon + km * cos(angle) / (111.32 * cos(radians(new.lat))))::numeric, 4);
  return new;
end $$;
create trigger hide_location before insert or update on public.wells
  for each row execute function public.hide_location();

-- A jump of more than 50 ft from the nearest reading is kept but marked.
create function public.check_level() returns trigger
language plpgsql set search_path = ''
as $$
declare nearest numeric;
begin
  if new.measured_on > current_date + 1 then
    raise exception 'The date is in the future' using errcode = '23514';
  end if;
  select l.level_ft into nearest from public.levels l
   where l.well_id = new.well_id and l.id <> new.id
   order by abs(l.measured_on - new.measured_on) limit 1;
  new.needs_check := nearest is not null and abs(nearest - new.level_ft) > 50;
  return new;
end $$;
create trigger check_level before insert or update of level_ft, measured_on on public.levels
  for each row execute function public.check_level();

-- Only an admin can mark a result as checked, and only for a lab report.
create function public.check_quality() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.tested_on > current_date + 1 then
    raise exception 'The date is in the future' using errcode = '23514';
  end if;
  if new.verified and not (public.is_admin() and new.method = 'lab') then
    new.verified := false;
  end if;
  return new;
end $$;
create trigger check_quality before insert or update on public.quality
  for each row execute function public.check_quality();

alter table public.districts enable row level security;
alter table public.admins enable row level security;
alter table public.wells enable row level security;
alter table public.levels enable row level security;
alter table public.quality enable row level security;

create policy read_districts on public.districts for select to app_user using (true);

create policy own_wells_read on public.wells for select to app_user
  using (owner_id = (select public.current_user_id()) or (select public.is_admin()));
create policy own_wells_add on public.wells for insert to app_user
  with check (owner_id = (select public.current_user_id()) and not is_example);
create policy own_wells_change on public.wells for update to app_user
  using (owner_id = (select public.current_user_id()));
create policy own_wells_remove on public.wells for delete to app_user
  using (owner_id = (select public.current_user_id()));

create policy own_levels on public.levels for all to app_user
  using (exists (select 1 from public.wells w where w.id = well_id and w.owner_id = (select public.current_user_id())))
  with check (exists (select 1 from public.wells w where w.id = well_id and w.owner_id = (select public.current_user_id())));

create policy own_quality on public.quality for all to app_user
  using (exists (select 1 from public.wells w where w.id = well_id and w.owner_id = (select public.current_user_id())))
  with check (exists (select 1 from public.wells w where w.id = well_id and w.owner_id = (select public.current_user_id())));
create policy admin_quality_read on public.quality for select to app_user using ((select public.is_admin()));
create policy admin_quality_change on public.quality for update to app_user using ((select public.is_admin()));

grant usage on schema public to app_user;
grant select on public.districts to app_user;
grant select, insert, update, delete on public.wells, public.levels, public.quality to app_user;

-- What the public can see. These run with the owner's rights on purpose, and
-- leave out owners, names, exact positions and photos.
create view public.public_wells as
  select w.id, w.district, w.public_lon as lon, w.public_lat as lat, w.is_example,
    (select l.level_ft from public.levels l where l.well_id = w.id and not l.needs_check
      order by l.measured_on desc limit 1) as level_ft,
    q.arsenic, q.tds, q.method, q.verified
  from public.wells w
  left join lateral (select * from public.quality q where q.well_id = w.id
    order by q.verified desc, q.tested_on desc limit 1) q on true;

-- Yearly change per well needs readings at least 300 days apart. A district
-- figure needs at least 3 such wells. Example wells never count.
create view public.district_levels as
  with span as (
    select w.district, l.well_id,
      regr_slope(l.level_ft, (l.measured_on - date '2000-01-01') / 365.25) as ft_per_year
    from public.levels l join public.wells w on w.id = l.well_id
    where not w.is_example and not l.needs_check
    group by w.district, l.well_id
    having count(*) >= 2 and max(l.measured_on) - min(l.measured_on) >= 300
  )
  select district, count(*)::int as wells,
    round((percentile_cont(0.5) within group (order by ft_per_year))::numeric, 2) as ft_per_year
  from span group by district having count(*) >= 3;

grant select on public.public_wells, public.district_levels to app_user;
