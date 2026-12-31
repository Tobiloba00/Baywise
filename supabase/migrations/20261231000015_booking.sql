-- Customer booking page: /book/<slug>, no sign-in. The owner turns it on and chooses what it shows.
-- A customer leaves a booking REQUEST; nothing is booked until the desk confirms it.
-- The signed-out (anon) role gets no table access: only the three booking functions below.

create table public.booking_settings (
  shop_id uuid primary key references public.shops (id) on delete cascade,
  enabled boolean not null default false,
  slug text not null check (slug ~ '^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$'),
  -- Opening hours by weekday, 0 is Sunday: {"1": [480, 1020], ...} in minutes after midnight; a missing day is closed.
  hours jsonb not null default '{"1": [480, 1020], "2": [480, 1020], "3": [480, 1020], "4": [480, 1020], "5": [480, 1020]}',
  -- [{"name": "Oil change", "minutes": 45, "priceCents": 5999}], priceCents shown only when show_prices.
  services jsonb not null default '[{"name": "Oil change", "minutes": 45}, {"name": "Brake check", "minutes": 60}, {"name": "Check engine light", "minutes": 60}, {"name": "Tire rotation", "minutes": 30}, {"name": "Something else", "minutes": 60}]',
  show_prices boolean not null default false,
  show_phone boolean not null default true,
  show_address boolean not null default true,
  min_notice_hours integer not null default 2 check (min_notice_hours between 0 and 168),
  max_days_ahead integer not null default 21 check (max_days_ahead between 1 and 90),
  capacity integer not null default 1 check (capacity between 1 and 20),
  updated_at timestamptz not null default now()
);
create unique index booking_settings_slug on public.booking_settings (slug);
alter table public.booking_settings enable row level security;
create policy booking_settings_read on public.booking_settings for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));

create table public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  service text not null check (char_length(service) between 1 and 80),
  minutes integer not null check (minutes between 15 and 600),
  starts_at timestamptz not null,
  suggested_at timestamptz,
  name text not null check (char_length(name) between 2 and 80),
  phone text not null check (char_length(phone) <= 20),
  phone_digits text not null check (phone_digits ~ '^[0-9]{10}$'),
  car_year integer not null check (car_year between 1950 and 2100),
  car_make text not null check (char_length(car_make) between 1 and 40),
  car_model text not null check (char_length(car_model) between 1 and 40),
  concern text not null default '' check (char_length(concern) <= 500),
  status text not null default 'new' check (status in ('new', 'suggested', 'confirmed', 'declined')),
  appointment_id uuid,
  client_key text not null default '' check (char_length(client_key) <= 64),
  decided_by_name text not null default '' check (char_length(decided_by_name) <= 120),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  constraint booking_requests_appointment_fkey foreign key (shop_id, appointment_id) references public.appointments (shop_id, id)
);
create index booking_requests_open on public.booking_requests (shop_id, status, starts_at);
create index booking_requests_phone on public.booking_requests (shop_id, phone_digits, created_at);
create index booking_requests_client on public.booking_requests (client_key, created_at);
alter table public.booking_requests enable row level security;
create policy booking_requests_read on public.booking_requests for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));

revoke all on public.booking_settings, public.booking_requests from anon, authenticated;
grant select on public.booking_settings, public.booking_requests to authenticated;

-- Every shop gets settings, switched off, with a web address made from its name.
create function private.booking_slug(shop_name text, shop uuid) returns text
language sql immutable set search_path = ''
as $$
  select left(coalesce(nullif(trim(both '-' from regexp_replace(lower(shop_name), '[^a-z0-9]+', '-', 'g')), ''), 'shop'), 30) || '-' || left(replace(shop::text, '-', ''), 6)
$$;
revoke execute on function private.booking_slug(text, uuid) from public;

insert into public.booking_settings (shop_id, slug)
select s.id, private.booking_slug(s.name, s.id) from public.shops s
on conflict (shop_id) do nothing;

create function private.new_shop_booking() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.booking_settings (shop_id, slug) values (new.id, private.booking_slug(new.name, new.id))
  on conflict (shop_id) do nothing;
  return new;
end
$$;
create trigger shops_default_booking after insert on public.shops
  for each row execute function private.new_shop_booking();

-- Free start times for a service on a day, on the shop's clock, every 30 minutes inside opening hours.
-- A time is free while fewer than `capacity` live appointments and open requests overlap it, the same overlap rule
-- as the desk's booking form (two visits clash when one starts before the other ends).
create function private.free_slots(settings public.booking_settings, service_minutes integer, day date) returns setof time
language plpgsql stable security definer set search_path = ''
as $$
declare
  zone text := (select timezone from public.shops where id = settings.shop_id);
  local_now timestamp := now() at time zone zone;
  span jsonb := settings.hours -> extract(dow from day)::int::text;
  t integer;
  starts timestamptz;
  ends timestamptz;
begin
  if span is null or jsonb_typeof(span) <> 'array' then return; end if;
  if day < local_now::date or day > local_now::date + settings.max_days_ahead then return; end if;
  t := (span->>0)::integer;
  while t + service_minutes <= (span->>1)::integer loop
    if (day + make_interval(mins => t)) >= local_now + make_interval(hours => settings.min_notice_hours) then
      starts := (day + make_interval(mins => t)) at time zone zone;
      ends := starts + make_interval(mins => service_minutes);
      if (
        (select count(*) from public.appointments a
          where a.shop_id = settings.shop_id and a.cancelled_at is null
            and a.starts_at < ends and starts < a.starts_at + make_interval(mins => a.minutes))
        + (select count(*) from public.booking_requests r
          where r.shop_id = settings.shop_id and r.status in ('new', 'suggested')
            and coalesce(r.suggested_at, r.starts_at) < ends and starts < coalesce(r.suggested_at, r.starts_at) + make_interval(mins => r.minutes))
      ) < settings.capacity then
        return next make_time(t / 60, t % 60, 0);
      end if;
    end if;
    t := t + 30;
  end loop;
end
$$;
revoke execute on function private.free_slots(public.booking_settings, integer, date) from public;

create function private.live_booking(shop_slug text) returns public.booking_settings
language sql stable security definer set search_path = ''
as $$
  select b.* from public.booking_settings b where b.slug = lower(btrim(coalesce(shop_slug, ''))) and b.enabled
$$;
revoke execute on function private.live_booking(text) from public;

-- What the public page may show: the shop's name, and its phone and address only if the owner chose to.
create function public.booking_page(shop_slug text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  b public.booking_settings := private.live_booking(shop_slug);
  s public.shops;
  local_today date;
begin
  if b.shop_id is null then return null; end if;
  select * into s from public.shops where id = b.shop_id;
  local_today := (now() at time zone s.timezone)::date;
  return jsonb_build_object(
    'name', s.name,
    'phone', case when b.show_phone then s.phone end,
    'address', case when b.show_address then nullif(btrim(concat_ws(', ', nullif(s.address, ''), nullif(s.city, ''))), '') end,
    'today', local_today,
    'lastDay', local_today + b.max_days_ahead,
    'openDays', coalesce((select jsonb_agg(k::int order by k::int) from jsonb_object_keys(b.hours) k), '[]'::jsonb),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object('index', e.i - 1, 'name', e.v->>'name', 'minutes', (e.v->>'minutes')::int)
        || case when b.show_prices and (e.v->>'priceCents') is not null then jsonb_build_object('priceCents', (e.v->>'priceCents')::int) else '{}'::jsonb end
        order by e.i)
      from jsonb_array_elements(b.services) with ordinality e(v, i)
    ), '[]'::jsonb)
  );
end
$$;

create function public.booking_slots(shop_slug text, service_index integer, day date) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  b public.booking_settings := private.live_booking(shop_slug);
  service jsonb;
begin
  if b.shop_id is null then return null; end if;
  service := b.services -> service_index;
  if service is null then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(to_char(f, 'HH24:MI') order by f) from private.free_slots(b, (service->>'minutes')::int, day) f), '[]'::jsonb);
end
$$;

-- A customer's booking request. Strict checks, a re-check that the time is still free, and rate limits:
-- per phone number (2 open, 3 a day at this shop), per client (5 an hour, anywhere), per shop (40 a day).
create function public.request_booking(
  shop_slug text, service_index integer, day date, at_time text,
  person_name text, person_phone text, year integer, make text, model text, problem text, client_ref text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  b public.booking_settings := private.live_booking(shop_slug);
  zone text;
  service jsonb;
  digits text := regexp_replace(coalesce(person_phone, ''), '\D', '', 'g');
  clean_name text := btrim(regexp_replace(coalesce(person_name, ''), '\s+', ' ', 'g'));
  clean_make text := btrim(coalesce(make, ''));
  clean_model text := btrim(coalesce(model, ''));
  clean_problem text := btrim(coalesce(problem, ''));
  wanted time;
begin
  if b.shop_id is null then raise exception 'Online booking is not available for this shop.'; end if;
  zone := (select timezone from public.shops where id = b.shop_id);
  if length(digits) = 11 and left(digits, 1) = '1' then digits := substr(digits, 2); end if;
  service := b.services -> service_index;
  if service is null then raise exception 'Choose a service.'; end if;
  if char_length(clean_name) not between 2 and 80 then raise exception 'Enter your name.'; end if;
  if digits !~ '^[2-9][0-9]{2}[2-9][0-9]{6}$' then raise exception 'Enter a 10-digit US phone number.'; end if;
  if year is null or year < 1950 or year > extract(year from now())::int + 2 then raise exception 'Enter the car''s year.'; end if;
  if char_length(clean_make) not between 1 and 40 or char_length(clean_model) not between 1 and 40 then raise exception 'Enter the car''s make and model.'; end if;
  if char_length(clean_problem) > 500 then raise exception 'Keep the description under 500 characters.'; end if;
  if coalesce(client_ref, '') !~ '^[0-9a-f]{64}$' then raise exception 'Please reload the page and try again.'; end if;
  if coalesce(at_time, '') !~ '^[0-2][0-9]:[0-5][0-9]$' then raise exception 'Choose a time.'; end if;
  wanted := at_time::time;

  if (select count(*) from public.booking_requests where booking_requests.client_key = client_ref and created_at > now() - interval '1 hour') >= 5
    or (select count(*) from public.booking_requests where shop_id = b.shop_id and phone_digits = digits and status in ('new', 'suggested')) >= 2
    or (select count(*) from public.booking_requests where shop_id = b.shop_id and phone_digits = digits and created_at > now() - interval '1 day') >= 3
    or (select count(*) from public.booking_requests where shop_id = b.shop_id and created_at > now() - interval '1 day') >= 40 then
    raise exception 'Too many requests. Please call the shop instead.';
  end if;
  if not exists (select 1 from private.free_slots(b, (service->>'minutes')::int, day) f where f = wanted) then
    raise exception 'That time was just taken. Please pick another.';
  end if;

  insert into public.booking_requests (shop_id, service, minutes, starts_at, name, phone, phone_digits, car_year, car_make, car_model, concern, client_key)
  values (b.shop_id, service->>'name', (service->>'minutes')::int, (day + wanted) at time zone zone, clean_name,
    '(' || substr(digits, 1, 3) || ') ' || substr(digits, 4, 3) || '-' || substr(digits, 7), digits,
    year, clean_make, clean_model, clean_problem, client_ref);
  return jsonb_build_object('service', service->>'name', 'day', day, 'time', to_char(wanted, 'HH24:MI'));
end
$$;

revoke execute on function public.booking_page(text), public.booking_slots(text, integer, date),
  public.request_booking(text, integer, date, text, text, text, integer, text, text, text, text) from public;
grant execute on function public.booking_page(text), public.booking_slots(text, integer, date),
  public.request_booking(text, integer, date, text, text, text, integer, text, text, text, text) to anon, authenticated;

-- The owner's settings for the page.
create function public.save_booking_settings(
  is_enabled boolean, new_slug text, new_hours jsonb, new_services jsonb,
  prices boolean, phone boolean, address boolean, notice_hours integer, days_ahead integer, cars_at_once integer
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships;
  clean_slug text := lower(btrim(coalesce(new_slug, '')));
  k text;
  service jsonb;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is distinct from 'owner' then raise exception 'Only an owner can change online booking.'; end if;
  if clean_slug !~ '^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$' then raise exception 'Use 3 to 40 lowercase letters, numbers and dashes for the web address.'; end if;
  if exists (select 1 from public.booking_settings where slug = clean_slug and shop_id <> mine.shop_id) then raise exception 'That web address is taken. Try another.'; end if;
  if jsonb_typeof(new_hours) is distinct from 'object' then raise exception 'Check the opening hours.'; end if;
  for k in select jsonb_object_keys(new_hours) loop
    if k !~ '^[0-6]$' or jsonb_typeof(new_hours->k) <> 'array' or jsonb_array_length(new_hours->k) <> 2
      or (new_hours->k->>0)::int < 0 or (new_hours->k->>1)::int > 1440 or (new_hours->k->>0)::int + 15 > (new_hours->k->>1)::int then
      raise exception 'Check the opening hours: each open day needs an opening time before its closing time.';
    end if;
  end loop;
  if jsonb_typeof(new_services) is distinct from 'array' or jsonb_array_length(new_services) not between 1 and 20 then
    raise exception 'Offer between 1 and 20 services.';
  end if;
  for service in select * from jsonb_array_elements(new_services) loop
    if char_length(btrim(coalesce(service->>'name', ''))) not between 1 and 80
      or coalesce((service->>'minutes')::int, 0) not between 15 and 600
      or ((service->>'priceCents') is not null and (service->>'priceCents')::int not between 0 and 10000000) then
      raise exception 'Each service needs a name and a time between 15 and 600 minutes.';
    end if;
  end loop;
  update public.booking_settings set enabled = coalesce(is_enabled, false), slug = clean_slug, hours = new_hours, services = new_services,
    show_prices = coalesce(prices, false), show_phone = coalesce(phone, true), show_address = coalesce(address, true),
    min_notice_hours = notice_hours, max_days_ahead = days_ahead, capacity = cars_at_once, updated_at = now()
  where shop_id = mine.shop_id;
end
$$;

-- The desk's answers. Confirm books it in, reusing the customer (same phone) and car (same year, make, model).
create function public.confirm_booking(target_request uuid, technician uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  r public.booking_requests;
  person uuid;
  car uuid;
  visit uuid;
begin
  select * into r from public.booking_requests where id = target_request and shop_id = mine.shop_id for update;
  if r.id is null then raise exception 'That booking request was not found.'; end if;
  if r.status not in ('new', 'suggested') then raise exception 'That request was already answered.'; end if;
  if technician is not null and not exists (select 1 from public.memberships where shop_id = mine.shop_id and user_id = technician) then
    raise exception 'That person is not on your staff.';
  end if;

  select c.id into person from public.customers c
  where c.shop_id = mine.shop_id and right(regexp_replace(c.phone, '\D', '', 'g'), 10) = r.phone_digits
  order by c.created_at limit 1;
  if person is null then
    insert into public.customers (shop_id, name, phone, contact) values (mine.shop_id, r.name, r.phone, 'Text') returning id into person;
  end if;

  select v.id into car from public.vehicle_ownership o join public.vehicles v on v.shop_id = o.shop_id and v.id = o.vehicle_id
  where o.shop_id = mine.shop_id and o.customer_id = person and o.ended_on is null
    and v.year = r.car_year and lower(v.make) = lower(r.car_make) and lower(v.model) = lower(r.car_model)
  order by v.created_at limit 1;
  if car is null then
    insert into public.vehicles (shop_id, year, make, model) values (mine.shop_id, r.car_year, r.car_make, r.car_model) returning id into car;
    insert into public.vehicle_ownership (shop_id, vehicle_id, customer_id, started_on)
    select mine.shop_id, car, person, (now() at time zone s.timezone)::date from public.shops s where s.id = mine.shop_id;
  end if;

  insert into public.appointments (shop_id, customer_id, vehicle_id, tech_id, reason, starts_at, minutes, confirmed)
  values (mine.shop_id, person, car, technician, left(r.service || case when r.concern <> '' then ': ' || r.concern else '' end, 300),
    coalesce(r.suggested_at, r.starts_at), r.minutes, true)
  returning id into visit;
  update public.booking_requests set status = 'confirmed', appointment_id = visit, decided_by_name = mine.name, decided_at = now()
  where id = r.id;
  return visit;
end
$$;

create function public.decline_booking(target_request uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
begin
  update public.booking_requests set status = 'declined', decided_by_name = mine.name, decided_at = now()
  where id = target_request and shop_id = mine.shop_id and status in ('new', 'suggested');
  if not found then raise exception 'That booking request was not found or was already answered.'; end if;
end
$$;

-- The desk offers another time (and texts the customer about it). Confirming later books the offered time.
create function public.suggest_booking_time(target_request uuid, new_start timestamp) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
begin
  update public.booking_requests set status = 'suggested',
    suggested_at = new_start at time zone (select timezone from public.shops where id = mine.shop_id)
  where id = target_request and shop_id = mine.shop_id and status in ('new', 'suggested');
  if not found then raise exception 'That booking request was not found or was already answered.'; end if;
end
$$;

revoke execute on function public.save_booking_settings(boolean, text, jsonb, jsonb, boolean, boolean, boolean, integer, integer, integer),
  public.confirm_booking(uuid, uuid), public.decline_booking(uuid), public.suggest_booking_time(uuid, timestamp) from public, anon;
grant execute on function public.save_booking_settings(boolean, text, jsonb, jsonb, boolean, boolean, boolean, integer, integer, integer),
  public.confirm_booking(uuid, uuid), public.decline_booking(uuid), public.suggest_booking_time(uuid, timestamp) to authenticated;
