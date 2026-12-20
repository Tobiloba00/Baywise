-- Phase 5: appointments, inventory and the owner's report.
-- Only owners and service writers see these. Technicians see none of it (parts carry cost).

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  customer_id uuid not null,
  vehicle_id uuid not null,
  tech_id uuid,
  reason text not null check (char_length(btrim(reason)) between 1 and 300),
  starts_at timestamptz not null,
  minutes integer not null default 60 check (minutes between 15 and 600),
  confirmed boolean not null default false,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  constraint appointments_customer_fkey foreign key (shop_id, customer_id) references public.customers (shop_id, id),
  constraint appointments_vehicle_fkey foreign key (shop_id, vehicle_id) references public.vehicles (shop_id, id),
  constraint appointments_tech_fkey foreign key (shop_id, tech_id) references public.memberships (shop_id, user_id) on delete set null (tech_id)
);
create index appointments_by_day on public.appointments (shop_id, starts_at);
alter table public.appointments enable row level security;
create policy appointments_read on public.appointments for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));

create table public.parts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  sku text not null default '' check (char_length(sku) <= 60),
  location text not null default '' check (char_length(location) <= 60),
  on_hand integer not null default 0 check (on_hand between 0 and 1000000),
  reorder_at integer not null default 0 check (reorder_at between 0 and 1000000),
  cost_cents integer not null default 0 check (cost_cents between 0 and 10000000),
  price_cents integer not null default 0 check (price_cents between 0 and 10000000),
  created_at timestamptz not null default now(),
  unique (shop_id, id)
);
create unique index parts_sku on public.parts (shop_id, sku) where sku <> '';
alter table public.parts enable row level security;
create policy parts_read on public.parts for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));

revoke all on public.appointments, public.parts from anon, authenticated;
grant select on public.appointments, public.parts to authenticated;

create function public.book_appointment(
  car_id uuid, visit_reason text, starts timestamp, visit_minutes integer, technician uuid
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  owner_id uuid;
  made uuid;
begin
  select customer_id into owner_id from public.vehicle_ownership
  where shop_id = mine.shop_id and vehicle_id = car_id and ended_on is null;
  if owner_id is null then raise exception 'That vehicle was not found.'; end if;
  if technician is not null and not exists (
    select 1 from public.memberships where shop_id = mine.shop_id and user_id = technician
  ) then
    raise exception 'That person is not on your staff.';
  end if;
  insert into public.appointments (shop_id, customer_id, vehicle_id, tech_id, reason, starts_at, minutes)
  values (mine.shop_id, owner_id, car_id, technician, btrim(visit_reason),
    starts at time zone (select timezone from public.shops where id = mine.shop_id), visit_minutes)
  returning id into made;
  return made;
end
$$;

create function public.confirm_appointment(target_visit uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare mine public.memberships := private.desk();
begin
  update public.appointments set confirmed = true
  where id = target_visit and shop_id = mine.shop_id and cancelled_at is null;
  if not found then raise exception 'That appointment was not found.'; end if;
end
$$;

create function public.cancel_appointment(target_visit uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare mine public.memberships := private.desk();
begin
  update public.appointments set cancelled_at = now()
  where id = target_visit and shop_id = mine.shop_id and cancelled_at is null;
  if not found then raise exception 'That appointment was not found.'; end if;
end
$$;

create function public.add_part(
  part_name text, part_sku text, part_location text, qty integer, reorder integer, cost integer, price integer
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  made uuid;
begin
  if btrim(part_sku) <> '' and exists (select 1 from public.parts where shop_id = mine.shop_id and sku = btrim(part_sku)) then
    raise exception 'A part with that number is already on file.';
  end if;
  insert into public.parts (shop_id, name, sku, location, on_hand, reorder_at, cost_cents, price_cents)
  values (mine.shop_id, btrim(part_name), btrim(part_sku), btrim(part_location), qty, reorder, cost, price)
  returning id into made;
  return made;
end
$$;

create function public.adjust_stock(target_part uuid, change integer) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  current_qty integer;
begin
  select on_hand into current_qty from public.parts where id = target_part and shop_id = mine.shop_id for update;
  if current_qty is null then raise exception 'That part was not found.'; end if;
  if current_qty + change < 0 then raise exception 'There are only % on the shelf.', current_qty; end if;
  update public.parts set on_hand = current_qty + change where id = target_part;
end
$$;

create function public.update_part(
  target_part uuid, part_name text, part_location text, reorder integer, cost integer, price integer
) returns void
language plpgsql security definer set search_path = ''
as $$
declare mine public.memberships := private.desk();
begin
  update public.parts set name = btrim(part_name), location = btrim(part_location),
    reorder_at = reorder, cost_cents = cost, price_cents = price
  where id = target_part and shop_id = mine.shop_id;
  if not found then raise exception 'That part was not found.'; end if;
end
$$;

-- The owner's numbers for invoices sent between two days (shop time). Cost comes from the
-- cost copied onto each line when it was added, so later catalog changes never move it.
create function public.shop_report(from_day date, to_day date) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  mine public.memberships;
  zone text;
  result jsonb;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is distinct from 'owner' then raise exception 'Only an owner can see reports.'; end if;
  select timezone into zone from public.shops where id = mine.shop_id;

  with sent as (
    select i.* from public.invoices i
    where i.shop_id = mine.shop_id
      and (i.sent_at at time zone zone)::date between from_day and to_day
  ), kinds as (
    select l.kind, sum(l.amount_cents)::bigint as cents
    from public.invoice_lines l join sent s on s.id = l.invoice_id and s.shop_id = l.shop_id
    group by l.kind
  ), costs as (
    select coalesce(sum(round(li.qty_hundredths::numeric * li.unit_cost_cents / 100)), 0)::bigint as cents
    from public.line_items li join public.jobs j on j.id = li.job_id and j.shop_id = li.shop_id
    join sent s on s.id = j.invoice_id and s.shop_id = j.shop_id
  ), techs as (
    select m.name, sum(l.qty_hundredths)::bigint as hundredths
    from public.invoice_lines l
    join sent s on s.id = l.invoice_id and s.shop_id = l.shop_id
    join public.repair_orders o on o.id = s.order_id and o.shop_id = s.shop_id
    join public.memberships m on m.user_id = o.tech_id and m.shop_id = o.shop_id
    where l.kind = 'labor' group by m.name
  ), listed as (
    select s.number, s.kind, c.name as customer, s.sent_at, s.subtotal_cents, s.total_cents,
      coalesce((select sum(p.amount_cents) from public.payments p where p.invoice_id = s.id and p.shop_id = s.shop_id and p.voided_at is null), 0)::bigint as paid
    from sent s
    join public.repair_orders o on o.id = s.order_id and o.shop_id = s.shop_id
    join public.customers c on c.id = o.customer_id and c.shop_id = o.shop_id
  )
  select jsonb_build_object(
    'sales', coalesce((select sum(subtotal_cents) from sent), 0),
    'tax', coalesce((select sum(tax_cents) from sent), 0),
    'cost', (select cents from costs),
    'labor', coalesce((select cents from kinds where kind = 'labor'), 0),
    'parts', coalesce((select cents from kinds where kind = 'part'), 0),
    'fees', coalesce((select cents from kinds where kind = 'fee'), 0),
    'technicians', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'hundredths', hundredths) order by name) from techs), '[]'::jsonb),
    'invoices', coalesce((select jsonb_agg(jsonb_build_object('number', number, 'kind', kind, 'customer', customer, 'sent_at', sent_at, 'total', total_cents, 'paid', paid) order by number desc) from listed), '[]'::jsonb)
  ) into result;
  return result;
end
$$;

revoke execute on function public.book_appointment, public.confirm_appointment, public.cancel_appointment,
  public.add_part, public.adjust_stock, public.update_part, public.shop_report from public, anon;
grant execute on function public.book_appointment, public.confirm_appointment, public.cancel_appointment,
  public.add_part, public.adjust_stock, public.update_part, public.shop_report to authenticated;
