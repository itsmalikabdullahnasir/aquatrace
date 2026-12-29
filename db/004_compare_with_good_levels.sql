-- Compare a new level with the nearest reading that is not itself marked,
-- so one bad value does not make the good ones after it look wrong.
create or replace function public.check_level() returns trigger
language plpgsql set search_path = ''
as $$
declare nearest numeric;
begin
  if new.measured_on > current_date + 1 then
    raise exception 'The date is in the future' using errcode = '23514';
  end if;
  select l.level_ft into nearest from public.levels l
   where l.well_id = new.well_id and l.id <> new.id and not l.needs_check
   order by abs(l.measured_on - new.measured_on) limit 1;
  new.needs_check := nearest is not null and abs(nearest - new.level_ft) > 50;
  return new;
end $$;
