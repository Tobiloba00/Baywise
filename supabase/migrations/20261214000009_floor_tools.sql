-- Phase 7: front desk access for a trusted technician, staff accounts with a temporary
-- password, a technician's work log (notes and parts used from stock), editable draft lines,
-- one-step intake of a customer with a car and a problem, per-person screen preferences,
-- guided tours, and live updates.

-- People ------------------------------------------------------------------------------

alter table public.memberships
  add column desk_access boolean not null default false,
  add column must_change_password boolean not null default false,
  add column login text unique,
  add column prefs jsonb not null default '{}' check (jsonb_typeof(prefs) = 'object' and pg_column_size(prefs) < 4000),
  add column tours_seen text[] not null default '{}';

grant update (desk_access) on public.memberships to authenticated;

-- A technician the owner trusts with the front desk counts as a service writer everywhere.
create or replace function private.role_in(target uuid) returns public.staff_role
language sql stable security definer set search_path = ''
as $$
  select case when role = 'technician' and desk_access then 'service_writer'::public.staff_role else role end
  from public.memberships where shop_id = target and user_id = (select auth.uid())
$$;

create or replace function private.desk() returns public.memberships
language plpgsql stable security definer set search_path = ''
as $$
declare
  mine public.memberships;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is null or (mine.role = 'technician' and not mine.desk_access) then
    raise exception 'Only an owner or service writer can do that.';
  end if;
  return mine;
end
$$;

do $patch$
declare
  def text;
begin
  select pg_get_functiondef('public.move_order(uuid, public.order_stage)'::regprocedure) into def;
  def := replace(def, 'mine.role = ''technician''', '(mine.role = ''technician'' and not mine.desk_access)');
  execute def;
end
$patch$;

-- Called by server code with the service role after it has created the sign-in.
create function public.attach_staff(target_user uuid, target_shop uuid, person_name text, staff_role public.staff_role, login_id text, login_email text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.memberships (shop_id, user_id, role, name, email, login, must_change_password)
  values (target_shop, target_user, staff_role, btrim(person_name), login_email, login_id, true);
end
$$;
revoke execute on function public.attach_staff(uuid, uuid, text, public.staff_role, text, text) from public, anon, authenticated;
grant execute on function public.attach_staff(uuid, uuid, text, public.staff_role, text, text) to service_role;

create function public.password_changed() returns void
language sql security definer set search_path = ''
as $$ update public.memberships set must_change_password = false where user_id = auth.uid() $$;

create function public.save_prefs(new_prefs jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if jsonb_typeof(new_prefs) is distinct from 'object' or pg_column_size(new_prefs) >= 4000 then
    raise exception 'Those settings could not be saved.';
  end if;
  update public.memberships set prefs = new_prefs where user_id = auth.uid();
end
$$;

create function public.mark_tour(tour text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if char_length(tour) not between 1 and 40 then raise exception 'Unknown tour.'; end if;
  update public.memberships set tours_seen = (select coalesce(array_agg(distinct t), '{}') from unnest(tours_seen || tour) t)
  where user_id = auth.uid();
end
$$;

create function public.reset_tours() returns void
language sql security definer set search_path = ''
as $$ update public.memberships set tours_seen = '{}' where user_id = auth.uid() $$;

-- Stock a technician may pick from. No cost or price.
create function public.stock_list()
returns table (id uuid, name text, sku text, location text, on_hand integer)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.name, p.sku, p.location, p.on_hand from public.parts p
  where p.shop_id = (select shop_id from public.memberships where user_id = auth.uid())
  order by p.name
$$;

-- Work log -----------------------------------------------------------------------------

create type public.log_kind as enum ('note', 'part');

create table public.work_log (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  order_id uuid not null,
  author_id uuid,
  author_name text not null,
  kind public.log_kind not null,
  body text not null default '' check (char_length(body) <= 1000),
  part_id uuid,
  part_name text,
  qty integer check (qty is null or qty between 1 and 1000),
  unit_cost_cents integer check (unit_cost_cents is null or unit_cost_cents >= 0),
  unit_price_cents integer check (unit_price_cents is null or unit_price_cents >= 0),
  billed_at timestamptz,
  billed_line_id uuid,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  constraint work_log_order_fkey foreign key (shop_id, order_id) references public.repair_orders (shop_id, id),
  constraint work_log_part_fkey foreign key (shop_id, part_id) references public.parts (shop_id, id),
  constraint work_log_author_fkey foreign key (shop_id, author_id) references public.memberships (shop_id, user_id) on delete set null (author_id),
  check ((kind = 'note' and char_length(btrim(body)) > 0) or (kind = 'part' and part_id is not null and qty is not null))
);
create index work_log_by_order on public.work_log (shop_id, order_id, created_at);
alter table public.work_log enable row level security;
create policy work_log_read on public.work_log for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));
revoke all on public.work_log from anon, authenticated;
grant select on public.work_log to authenticated;

-- The caller may work on an order if they run the desk or it is assigned to them.
create function private.can_work(target_order uuid) returns public.repair_orders
language plpgsql stable security definer set search_path = ''
as $$
declare
  mine public.memberships;
  found_order public.repair_orders;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.user_id is null then raise exception 'That repair order was not found.'; end if;
  select * into found_order from public.repair_orders where id = target_order and shop_id = mine.shop_id;
  if found_order.id is null or (mine.role = 'technician' and not mine.desk_access and found_order.tech_id is distinct from mine.user_id) then
    raise exception 'That repair order was not found.';
  end if;
  if found_order.stage = 'closed' then raise exception 'This order is closed.'; end if;
  return found_order;
end
$$;
revoke execute on function private.can_work(uuid) from public;

create function public.log_note(target_order uuid, note_text text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  found_order public.repair_orders := private.can_work(target_order);
  mine public.memberships;
  made uuid;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if char_length(btrim(note_text)) not between 1 and 1000 then raise exception 'Write what you did.'; end if;
  insert into public.work_log (shop_id, order_id, author_id, author_name, kind, body)
  values (found_order.shop_id, found_order.id, mine.user_id, mine.name, 'note', btrim(note_text))
  returning id into made;
  return made;
end
$$;

create function public.log_part(target_order uuid, target_part uuid, used integer) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  found_order public.repair_orders := private.can_work(target_order);
  mine public.memberships;
  stock public.parts;
  made uuid;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if used is null or used < 1 then raise exception 'Choose how many were used.'; end if;
  select * into stock from public.parts where id = target_part and shop_id = found_order.shop_id for update;
  if stock.id is null then raise exception 'That part was not found.'; end if;
  if stock.on_hand < used then raise exception 'Only % on the shelf.', stock.on_hand; end if;
  update public.parts set on_hand = on_hand - used where id = stock.id;
  insert into public.work_log (shop_id, order_id, author_id, author_name, kind, part_id, part_name, qty, unit_cost_cents, unit_price_cents)
  values (found_order.shop_id, found_order.id, mine.user_id, mine.name, 'part', stock.id,
    stock.name || case when stock.sku <> '' then ' (' || stock.sku || ')' else '' end, used, stock.cost_cents, stock.price_cents)
  returning id into made;
  return made;
end
$$;

-- What was done on an order, without any money. For the technician and the desk alike.
create function public.my_work_log(target_order uuid)
returns table (id uuid, kind public.log_kind, body text, part_name text, qty integer, author_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare
  mine public.memberships;
  found_order public.repair_orders;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  select * into found_order from public.repair_orders where repair_orders.id = target_order and shop_id = mine.shop_id;
  if found_order.id is null or (mine.role = 'technician' and not mine.desk_access and found_order.tech_id is distinct from mine.user_id) then
    raise exception 'That repair order was not found.';
  end if;
  return query
    select w.id, w.kind, w.body, w.part_name, w.qty, w.author_name, w.created_at
    from public.work_log w where w.shop_id = mine.shop_id and w.order_id = target_order order by w.created_at;
end
$$;

-- The desk turns a used part into a line on a job still waiting for an answer, or waives it.
create function public.bill_log_part(target_log uuid, target_job uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  entry public.work_log;
  line uuid;
begin
  select * into entry from public.work_log where id = target_log and shop_id = mine.shop_id and kind = 'part' for update;
  if entry.id is null then raise exception 'That entry was not found.'; end if;
  if entry.billed_at is not null then raise exception 'That part is already handled.'; end if;
  if not exists (select 1 from public.jobs where id = target_job and shop_id = mine.shop_id and order_id = entry.order_id) then
    raise exception 'That job was not found on this order.';
  end if;
  line := public.add_line(target_job, 'part', entry.part_name, entry.qty * 100, entry.unit_cost_cents, entry.unit_price_cents);
  update public.work_log set billed_at = now(), billed_line_id = line where id = entry.id;
end
$$;

create function public.waive_log_part(target_log uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare mine public.memberships := private.desk();
begin
  update public.work_log set billed_at = now() where id = target_log and shop_id = mine.shop_id and kind = 'part' and billed_at is null;
  if not found then raise exception 'That entry was not found.'; end if;
end
$$;

-- Draft lines ---------------------------------------------------------------------------

create function public.update_line(line_id uuid, line_description text, qty integer, cost_cents integer, price_cents integer)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  old public.line_items;
  made uuid;
begin
  select * into old from public.line_items where id = line_id and shop_id = mine.shop_id;
  if old.id is null then raise exception 'That line was not found.'; end if;
  delete from public.line_items where id = old.id; -- refused if the job has been answered
  insert into public.line_items (shop_id, job_id, kind, description, qty_hundredths, unit_cost_cents, unit_price_cents, position)
  values (old.shop_id, old.job_id, old.kind, btrim(line_description), qty, cost_cents, price_cents, old.position)
  returning id into made;
  return made;
end
$$;

-- One step: a customer, optionally their car, optionally what is wrong with it -----------

create function public.intake(
  cust_name text, cust_phone text, cust_email text, cust_contact text,
  car_year integer, car_make text, car_model text, car_trim text, car_vin text, car_plate text, car_mileage integer,
  concern_text text, promised timestamp
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  customer uuid;
  vehicle uuid;
  order_id uuid;
begin
  if char_length(btrim(cust_name)) not between 1 and 120 then raise exception 'Enter the customer''s name.'; end if;
  insert into public.customers (shop_id, name, phone, email, contact)
  values (mine.shop_id, btrim(cust_name), btrim(cust_phone), btrim(cust_email), cust_contact)
  returning id into customer;
  if btrim(coalesce(car_make, '')) <> '' then
    vehicle := public.add_vehicle(customer, car_year, car_make, car_model, coalesce(car_trim, ''), coalesce(car_vin, ''), coalesce(car_plate, ''), coalesce(car_mileage, 0));
    if btrim(coalesce(concern_text, '')) <> '' then
      order_id := public.create_order(vehicle, concern_text, coalesce(car_mileage, 0), promised);
    end if;
  end if;
  return jsonb_build_object('customer', customer, 'vehicle', vehicle, 'order', order_id);
end
$$;

revoke execute on function
  public.password_changed(), public.save_prefs(jsonb), public.mark_tour(text), public.reset_tours(), public.stock_list(),
  public.log_note(uuid, text), public.log_part(uuid, uuid, integer), public.my_work_log(uuid),
  public.bill_log_part(uuid, uuid), public.waive_log_part(uuid), public.update_line(uuid, text, integer, integer, integer),
  public.intake(text, text, text, text, integer, text, text, text, text, text, integer, text, timestamp)
  from public, anon;
grant execute on function
  public.password_changed(), public.save_prefs(jsonb), public.mark_tour(text), public.reset_tours(), public.stock_list(),
  public.log_note(uuid, text), public.log_part(uuid, uuid, integer), public.my_work_log(uuid),
  public.bill_log_part(uuid, uuid), public.waive_log_part(uuid), public.update_line(uuid, text, integer, integer, integer),
  public.intake(text, text, text, text, integer, text, text, text, text, text, integer, text, timestamp)
  to authenticated;

-- Live updates: what a person may read, they hear about when it changes ---------------------

alter publication supabase_realtime add table
  public.repair_orders, public.jobs, public.line_items, public.invoices, public.payments,
  public.appointments, public.parts, public.work_log, public.customers, public.vehicles, public.memberships;
