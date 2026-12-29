-- Made-up wells that show what the map looks like. is_example keeps them out of
-- every real figure, and the website labels each one "Example well (not real)".
select setseed(0.42);

insert into public.wells (owner_id, name, district, lon, lat, depth_ft, pump, crop, is_example)
select 'example', 'Example ' || row_number() over (), d.slug,
  d.lon + (random() - 0.5) * 0.36, d.lat + (random() - 0.5) * 0.24,
  120 + (random() * 200)::int, 'electric', 'wheat', true
from (values ('okara', 73.55, 30.72), ('pakpattan', 73.32, 30.32), ('sahiwal', 73.02, 30.62)) as d (slug, lon, lat),
  generate_series(1, 14);

insert into public.levels (well_id, measured_on, level_ft)
select w.id, date '2024-01-15' + (n * 120), round((62 + random() * 8 + n * 0.55)::numeric, 1)
from public.wells w, generate_series(0, 8) n where w.is_example;

insert into public.quality (well_id, tested_on, arsenic, tds, method)
select w.id, date '2026-05-10', (array['0-10', '0-10', '10-25', '25-50', '50-100'])[1 + floor(random() * 5)::int],
  600 + (random() * 1800)::int, 'kit'
from public.wells w where w.is_example and random() < 0.8;
