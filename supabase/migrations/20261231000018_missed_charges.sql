-- 1. Time on the work log: a technician (or the desk) logs hours spent on an order.
alter table public.work_log add column hours_hundredths integer check (hours_hundredths is null or hours_hundredths between 1 and 2400);
alter table public.work_log drop constraint work_log_check;
alter table public.work_log add constraint work_log_check check (
  (kind = 'note' and char_length(btrim(body)) > 0)
  or (kind = 'part' and part_id is not null and qty is not null)
  or (kind = 'hours' and hours_hundredths is not null)
);

create function public.log_hours(target_order uuid, hours integer, what text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  found_order public.repair_orders := private.can_work(target_order);
  mine public.memberships;
  made uuid;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if hours is null or hours not between 1 and 2400 then raise exception 'Enter the time as hours, for example 1.5.'; end if;
  if char_length(coalesce(what, '')) > 900 then raise exception 'Keep it under 900 characters.'; end if;
  insert into public.work_log (shop_id, order_id, author_id, author_name, kind, body, hours_hundredths)
  values (found_order.shop_id, found_order.id, mine.user_id, mine.name, 'hours',
    trim(both ' ' from to_char(hours / 100.0, 'FM9990.99')) || ' h' || case when btrim(coalesce(what, '')) <> '' then ': ' || btrim(what) else '' end,
    hours)
  returning id into made;
  return made;
end
$$;
revoke execute on function public.log_hours(uuid, integer, text) from public, anon;
grant execute on function public.log_hours(uuid, integer, text) to authenticated;

-- 2. "Did you forget anything?" The suggestions are worked out from the shop's own history in the app;
--    the database records what the desk did with each one, adds the draft line, and never sets a price
--    except the shop's own labor rate for logged hours and the stock price for parts used from stock.
create table public.charge_log (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  order_id uuid not null,
  job_type text not null check (char_length(job_type) between 1 and 40),
  rule text not null check (rule in ('usual_line', 'diagnostic', 'stock_part', 'hours', 'inspection')),
  description text not null check (char_length(description) between 1 and 200),
  ref uuid,
  outcome text not null check (outcome in ('accepted', 'dismissed')),
  job_id uuid,
  line_id uuid,
  by_name text not null default '' check (char_length(by_name) <= 120),
  at timestamptz not null default now(),
  unique (shop_id, id),
  constraint charge_log_order_fkey foreign key (shop_id, order_id) references public.repair_orders (shop_id, id)
);
create index charge_log_by_type on public.charge_log (shop_id, job_type, rule, outcome);
create index charge_log_by_order on public.charge_log (shop_id, order_id);
alter table public.charge_log enable row level security;
create policy charge_log_read on public.charge_log for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));
revoke all on public.charge_log from anon, authenticated;
grant select on public.charge_log to authenticated;

-- Add a suggested charge as a draft line. It goes on `prefer_job` while that job still waits for an answer;
-- otherwise on a new job of its own, which then needs the customer's approval like any other.
create function public.add_missed_charge(
  target_order uuid, prefer_job uuid, kind_of public.line_kind, line_description text, qty integer,
  of_type text, of_rule text, ref_id uuid
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  found_order public.repair_orders;
  target_job uuid;
  entry public.work_log;
  item public.inspection_items;
  line uuid;
  price integer := 0;
  cost integer := 0;
  description text := btrim(coalesce(line_description, ''));
begin
  select * into found_order from public.repair_orders where id = target_order and shop_id = mine.shop_id;
  if found_order.id is null or found_order.stage = 'closed' then raise exception 'That repair order was not found or is closed.'; end if;
  if of_rule not in ('usual_line', 'diagnostic', 'stock_part', 'hours', 'inspection') then raise exception 'That suggestion was not found.'; end if;
  if char_length(description) not between 1 and 200 then raise exception 'That suggestion was not found.'; end if;

  if of_rule = 'inspection' then
    select * into item from public.inspection_items ii
    where ii.id = ref_id and ii.shop_id = mine.shop_id and ii.job_id is null
      and exists (select 1 from public.inspections i where i.shop_id = ii.shop_id and i.id = ii.inspection_id and i.order_id = found_order.id);
    if item.id is null then raise exception 'That inspection item was not found or is already on the estimate.'; end if;
    target_job := public.add_job(found_order.id, item.name, item.note);
    update public.inspection_items set job_id = target_job where id = item.id;
    insert into public.charge_log (shop_id, order_id, job_type, rule, description, ref, outcome, job_id, by_name)
    values (mine.shop_id, found_order.id, left(coalesce(nullif(btrim(of_type), ''), 'other'), 40), of_rule, item.name, item.id, 'accepted', target_job, mine.name);
    return target_job;
  end if;

  if qty is null or qty not between 1 and 100000 then raise exception 'Check the quantity.'; end if;
  if of_rule = 'stock_part' then
    select * into entry from public.work_log w where w.id = ref_id and w.shop_id = mine.shop_id and w.order_id = found_order.id and w.kind = 'part' and w.billed_at is null for update;
    if entry.id is null then raise exception 'That part is already handled.'; end if;
    kind_of := 'part';
    description := entry.part_name;
    qty := entry.qty * 100;
    cost := entry.unit_cost_cents;
    price := entry.unit_price_cents;
  elsif of_rule = 'hours' then
    kind_of := 'labor';
    price := (select labor_rate_cents from public.shops where id = mine.shop_id);
  end if;

  select j.id into target_job from public.jobs j
  where j.id = prefer_job and j.shop_id = mine.shop_id and j.order_id = found_order.id and j.approval = 'pending' and j.invoice_id is null;
  if target_job is null then target_job := public.add_job(found_order.id, description, 'Added from Did you forget anything?'); end if;
  line := public.add_line(target_job, kind_of, description, qty, cost, price);
  if of_rule = 'stock_part' then update public.work_log set billed_at = now(), billed_line_id = line where id = entry.id; end if;

  insert into public.charge_log (shop_id, order_id, job_type, rule, description, ref, outcome, job_id, line_id, by_name)
  values (mine.shop_id, found_order.id, left(coalesce(nullif(btrim(of_type), ''), 'other'), 40), of_rule, description, ref_id, 'accepted', target_job, line, mine.name);
  return line;
end
$$;

-- Not this time. For the usual-line and diagnostic rules it is remembered for that kind of job;
-- for the others, for this order and item.
create function public.dismiss_missed_charge(target_order uuid, of_type text, of_rule text, line_description text, ref_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
begin
  if not exists (select 1 from public.repair_orders where id = target_order and shop_id = mine.shop_id) then raise exception 'That repair order was not found.'; end if;
  if of_rule not in ('usual_line', 'diagnostic', 'stock_part', 'hours', 'inspection') then raise exception 'That suggestion was not found.'; end if;
  insert into public.charge_log (shop_id, order_id, job_type, rule, description, ref, outcome, by_name)
  values (mine.shop_id, target_order, left(coalesce(nullif(btrim(of_type), ''), 'other'), 40), of_rule, left(btrim(coalesce(line_description, '')), 200), ref_id, 'dismissed', mine.name);
end
$$;

-- "Money left on the table": what accepted suggestions brought in, on invoices sent in the period. Owners only.
create function public.missed_money(from_day date, to_day date) returns bigint
language plpgsql stable security definer set search_path = ''
as $$
declare
  mine public.memberships;
  zone text;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is distinct from 'owner' then raise exception 'Only an owner can see reports.'; end if;
  zone := (select timezone from public.shops where id = mine.shop_id);
  return coalesce((
    select sum(round(l.qty_hundredths::numeric * l.unit_price_cents / 100))
    from public.charge_log c
    join public.line_items l on l.shop_id = c.shop_id and l.id = c.line_id
    join public.jobs j on j.shop_id = l.shop_id and j.id = l.job_id
    join public.invoices i on i.shop_id = j.shop_id and i.id = j.invoice_id
    where c.shop_id = mine.shop_id and c.outcome = 'accepted'
      and (i.sent_at at time zone zone)::date between from_day and to_day
  ), 0)::bigint;
end
$$;

revoke execute on function public.add_missed_charge(uuid, uuid, public.line_kind, text, integer, text, text, uuid),
  public.dismiss_missed_charge(uuid, text, text, text, uuid), public.missed_money(date, date) from public, anon;
grant execute on function public.add_missed_charge(uuid, uuid, public.line_kind, text, integer, text, text, uuid),
  public.dismiss_missed_charge(uuid, text, text, text, uuid), public.missed_money(date, date) to authenticated;
