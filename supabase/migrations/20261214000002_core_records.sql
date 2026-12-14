-- Phase 3: customers, vehicles with ownership history and repair orders.
-- Owners and service writers work with all of a shop's records. A technician sees
-- only the orders assigned to them and the vehicles on those orders.

create type public.order_stage as enum ('estimate', 'approval', 'approved', 'in_progress', 'parts', 'ready', 'closed');

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  phone text not null default '' check (char_length(phone) <= 40),
  email text not null default '' check (char_length(email) <= 200),
  contact text not null default 'Call' check (contact in ('Text', 'Call', 'Email')),
  created_at timestamptz not null default now(),
  unique (shop_id, id)
);
alter table public.customers enable row level security;

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  year integer not null check (year between 1900 and 2100),
  make text not null check (char_length(btrim(make)) between 1 and 60),
  model text not null check (char_length(btrim(model)) between 1 and 60),
  trim text not null default '' check (char_length(trim) <= 60),
  vin text not null default '' check (vin = upper(vin) and char_length(vin) <= 17),
  plate text not null default '' check (char_length(plate) <= 20),
  mileage integer not null default 0 check (mileage between 0 and 9999999),
  created_at timestamptz not null default now(),
  unique (shop_id, id)
);
create unique index vehicles_vin on public.vehicles (shop_id, vin) where vin <> '';
alter table public.vehicles enable row level security;

create table public.vehicle_ownership (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  vehicle_id uuid not null,
  customer_id uuid not null,
  started_on date not null,
  ended_on date check (ended_on >= started_on),
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  constraint ownership_vehicle_fkey foreign key (shop_id, vehicle_id) references public.vehicles (shop_id, id) on delete cascade,
  constraint ownership_customer_fkey foreign key (shop_id, customer_id) references public.customers (shop_id, id)
);
create unique index one_current_owner on public.vehicle_ownership (vehicle_id) where ended_on is null;
create index ownership_customer on public.vehicle_ownership (shop_id, customer_id);
alter table public.vehicle_ownership enable row level security;

create table public.repair_orders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  number integer not null,
  customer_id uuid not null,
  vehicle_id uuid not null,
  stage public.order_stage not null default 'estimate',
  writer_id uuid,
  tech_id uuid,
  bay smallint check (bay between 1 and 4),
  opened_on date not null,
  promised_at timestamptz not null,
  concern text not null check (char_length(btrim(concern)) between 1 and 2000),
  internal_note text not null default '' check (char_length(internal_note) <= 2000),
  hold_note text not null default '' check (char_length(hold_note) <= 300),
  mileage_in integer not null check (mileage_in between 0 and 9999999),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, number),
  constraint orders_customer_fkey foreign key (shop_id, customer_id) references public.customers (shop_id, id),
  constraint orders_vehicle_fkey foreign key (shop_id, vehicle_id) references public.vehicles (shop_id, id),
  constraint orders_writer_fkey foreign key (shop_id, writer_id) references public.memberships (shop_id, user_id) on delete set null (writer_id),
  constraint orders_tech_fkey foreign key (shop_id, tech_id) references public.memberships (shop_id, user_id) on delete set null (tech_id)
);
create unique index one_car_per_bay on public.repair_orders (shop_id, bay) where bay is not null;
create index orders_by_customer on public.repair_orders (shop_id, customer_id);
create index orders_by_vehicle on public.repair_orders (shop_id, vehicle_id);
alter table public.repair_orders enable row level security;

-- A finished car leaves its bay, and a note about what held it goes out of date.
create function private.tidy_order() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.stage in ('ready', 'closed') then new.bay := null; end if;
  if new.stage = 'closed' then new.closed_at := coalesce(new.closed_at, now());
  else new.closed_at := null;
  end if;
  if tg_op = 'UPDATE' and new.stage <> old.stage and new.hold_note = old.hold_note then new.hold_note := ''; end if;
  return new;
end
$$;
create trigger repair_orders_tidy before insert or update on public.repair_orders
  for each row execute function private.tidy_order();

create policy customers_read on public.customers for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));
create policy customers_add on public.customers for insert to authenticated
  with check (private.role_in(shop_id) in ('owner', 'service_writer'));
create policy customers_edit on public.customers for update to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'))
  with check (private.role_in(shop_id) in ('owner', 'service_writer'));

create policy orders_read on public.repair_orders for select to authenticated
  using (
    private.role_in(shop_id) in ('owner', 'service_writer')
    or (private.role_in(shop_id) = 'technician' and tech_id = (select auth.uid()))
  );

create policy vehicles_read on public.vehicles for select to authenticated
  using (
    private.role_in(shop_id) in ('owner', 'service_writer')
    or (private.role_in(shop_id) = 'technician' and exists (
      select 1 from public.repair_orders o
      where o.shop_id = vehicles.shop_id and o.vehicle_id = vehicles.id and o.tech_id = (select auth.uid())
    ))
  );
create policy vehicles_edit on public.vehicles for update to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'))
  with check (private.role_in(shop_id) in ('owner', 'service_writer'));

create policy ownership_read on public.vehicle_ownership for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));

-- Records are never deleted through the API, and orders and ownership change only
-- through the functions below.
revoke all on public.customers, public.vehicles, public.vehicle_ownership, public.repair_orders from anon, authenticated;
grant select on public.customers, public.vehicles, public.vehicle_ownership, public.repair_orders to authenticated;
grant insert (shop_id, name, phone, email, contact) on public.customers to authenticated;
grant update (name, phone, email, contact) on public.customers to authenticated;
grant update (year, make, model, trim, vin, plate, mileage) on public.vehicles to authenticated;

-- The caller's membership, if they run the desk. Raises otherwise.
create function private.desk() returns public.memberships
language plpgsql stable security definer set search_path = ''
as $$
declare
  mine public.memberships;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is null or mine.role = 'technician' then
    raise exception 'Only an owner or service writer can do that.';
  end if;
  return mine;
end
$$;
revoke execute on function private.desk() from public;

create function public.add_vehicle(
  owner_id uuid, car_year integer, car_make text, car_model text,
  car_trim text default '', car_vin text default '', car_plate text default '', car_mileage integer default 0
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  vehicle uuid;
  clean_vin text := upper(btrim(car_vin));
begin
  if not exists (select 1 from public.customers where id = owner_id and shop_id = mine.shop_id) then
    raise exception 'That customer was not found.';
  end if;
  if clean_vin <> '' and exists (select 1 from public.vehicles where shop_id = mine.shop_id and vin = clean_vin) then
    raise exception 'A vehicle with that VIN is already on file.';
  end if;
  insert into public.vehicles (shop_id, year, make, model, trim, vin, plate, mileage)
  values (mine.shop_id, car_year, btrim(car_make), btrim(car_model), btrim(car_trim), clean_vin, upper(btrim(car_plate)), car_mileage)
  returning id into vehicle;
  insert into public.vehicle_ownership (shop_id, vehicle_id, customer_id, started_on)
  select mine.shop_id, vehicle, owner_id, (now() at time zone s.timezone)::date
  from public.shops s where s.id = mine.shop_id;
  return vehicle;
end
$$;

create function public.transfer_vehicle(car_id uuid, new_owner_id uuid, transferred_on date) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  current public.vehicle_ownership;
  today date;
begin
  select * into current from public.vehicle_ownership
  where vehicle_id = car_id and shop_id = mine.shop_id and ended_on is null
  for update;
  if current.id is null then raise exception 'That vehicle was not found.'; end if;
  if not exists (select 1 from public.customers where id = new_owner_id and shop_id = mine.shop_id) then
    raise exception 'That customer was not found.';
  end if;
  if current.customer_id = new_owner_id then raise exception 'That customer already owns this vehicle.'; end if;
  select (now() at time zone timezone)::date into today from public.shops where id = mine.shop_id;
  if transferred_on > today then raise exception 'The transfer date cannot be in the future.'; end if;
  if transferred_on < current.started_on then
    raise exception 'The transfer date cannot be before the current owner''s start date.';
  end if;
  update public.vehicle_ownership set ended_on = transferred_on where id = current.id;
  insert into public.vehicle_ownership (shop_id, vehicle_id, customer_id, started_on)
  values (mine.shop_id, car_id, new_owner_id, transferred_on);
end
$$;

-- `promised` is wall-clock time in the shop's time zone.
create function public.create_order(
  car_id uuid, concern_text text, mileage integer, promised timestamp
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  shop public.shops;
  owner_id uuid;
  new_order uuid;
begin
  -- The lock keeps two people from taking the same order number.
  select * into shop from public.shops where id = mine.shop_id for update;
  select customer_id into owner_id from public.vehicle_ownership
  where vehicle_id = car_id and shop_id = mine.shop_id and ended_on is null;
  if owner_id is null then raise exception 'That vehicle was not found.'; end if;
  insert into public.repair_orders
    (shop_id, number, customer_id, vehicle_id, writer_id, opened_on, promised_at, concern, mileage_in)
  values (
    mine.shop_id,
    (select coalesce(max(number), 1000) + 1 from public.repair_orders where shop_id = mine.shop_id),
    owner_id, car_id, mine.user_id,
    (now() at time zone shop.timezone)::date,
    promised at time zone shop.timezone,
    btrim(concern_text), mileage
  )
  returning id into new_order;
  update public.vehicles v set mileage = greatest(v.mileage, create_order.mileage) where v.id = car_id;
  return new_order;
end
$$;

create function public.update_order(
  order_id uuid, technician uuid, bay_number integer, promised timestamp,
  concern_text text, internal_text text, hold_text text
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  existing public.repair_orders;
begin
  select * into existing from public.repair_orders where id = order_id and shop_id = mine.shop_id for update;
  if existing.id is null then raise exception 'That repair order was not found.'; end if;
  if technician is not null and not exists (
    select 1 from public.memberships where shop_id = mine.shop_id and user_id = technician
  ) then
    raise exception 'That person is not on your staff.';
  end if;
  if bay_number is not null and existing.stage in ('ready', 'closed') then
    raise exception 'A finished car does not take a bay.';
  end if;
  if bay_number is not null and exists (
    select 1 from public.repair_orders where shop_id = mine.shop_id and bay = bay_number and id <> order_id
  ) then
    raise exception 'Bay % already has a car in it.', bay_number;
  end if;
  update public.repair_orders o set
    tech_id = technician,
    bay = bay_number,
    promised_at = promised at time zone (select timezone from public.shops where id = mine.shop_id),
    concern = btrim(concern_text),
    internal_note = btrim(internal_text),
    hold_note = btrim(hold_text)
  where o.id = order_id;
end
$$;

create function public.move_order(order_id uuid, new_stage public.order_stage) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships;
  existing public.repair_orders;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  select * into existing from public.repair_orders where id = order_id and shop_id = mine.shop_id for update;
  if existing.id is null or (mine.role = 'technician' and existing.tech_id is distinct from mine.user_id) then
    raise exception 'That repair order was not found.';
  end if;
  -- A technician moves work along, but cannot start what is not approved or hand a car back.
  if mine.role = 'technician' and (
    existing.stage not in ('approved', 'in_progress', 'parts', 'ready')
    or new_stage not in ('in_progress', 'parts', 'ready')
  ) then
    raise exception 'Ask the front desk to make that change.';
  end if;
  update public.repair_orders set stage = new_stage where id = order_id;
end
$$;

revoke execute on function
  public.add_vehicle(uuid, integer, text, text, text, text, text, integer),
  public.transfer_vehicle(uuid, uuid, date),
  public.create_order(uuid, text, integer, timestamp),
  public.update_order(uuid, uuid, integer, timestamp, text, text, text),
  public.move_order(uuid, public.order_stage)
from public, anon, authenticated;
grant execute on function
  public.add_vehicle(uuid, integer, text, text, text, text, text, integer),
  public.transfer_vehicle(uuid, uuid, date),
  public.create_order(uuid, text, integer, timestamp),
  public.update_order(uuid, uuid, integer, timestamp, text, text, text),
  public.move_order(uuid, public.order_stage)
to authenticated;
