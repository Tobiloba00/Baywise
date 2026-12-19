-- Phase 4: jobs and line items, approvals, invoices and supplements, manual payments,
-- and the customer approval link.
-- Nothing here is written directly. Every change goes through a function that checks
-- the caller's role, and sent invoices are frozen by triggers.

create type public.approval_state as enum ('pending', 'approved', 'declined');
create type public.line_kind as enum ('labor', 'part', 'fee');
create type public.invoice_kind as enum ('invoice', 'supplement');
create type public.payment_method as enum ('Cash', 'Check', 'Bank transfer', 'Card on shop terminal');

-- Invoices are created whole, at the moment they are sent, from copies of the lines.
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  order_id uuid not null,
  number integer not null,
  kind public.invoice_kind not null,
  sent_at timestamptz not null default now(),
  sent_by uuid,
  tax_rate_bps integer not null check (tax_rate_bps between 0 and 3000),
  tax_parts boolean not null,
  tax_labor boolean not null,
  subtotal_cents bigint not null check (subtotal_cents >= 0),
  tax_cents bigint not null check (tax_cents >= 0),
  total_cents bigint not null check (total_cents = subtotal_cents + tax_cents),
  unique (shop_id, id),
  unique (shop_id, number),
  constraint invoices_order_fkey foreign key (shop_id, order_id) references public.repair_orders (shop_id, id)
);
create index invoices_by_order on public.invoices (shop_id, order_id);
alter table public.invoices enable row level security;

create table public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  invoice_id uuid not null,
  job_title text not null,
  kind public.line_kind not null,
  description text not null,
  qty_hundredths integer not null check (qty_hundredths > 0),
  unit_price_cents integer not null check (unit_price_cents >= 0),
  amount_cents bigint not null check (amount_cents >= 0),
  position integer not null,
  unique (shop_id, id),
  constraint invoice_lines_invoice_fkey foreign key (shop_id, invoice_id) references public.invoices (shop_id, id)
);
create index invoice_lines_by_invoice on public.invoice_lines (shop_id, invoice_id);
alter table public.invoice_lines enable row level security;

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  order_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  note text not null default '' check (char_length(note) <= 1000),
  approval public.approval_state not null default 'pending',
  decided_by text check (decided_by in ('customer', 'staff')),
  decided_at timestamptz,
  invoice_id uuid,
  position integer not null,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  constraint jobs_order_fkey foreign key (shop_id, order_id) references public.repair_orders (shop_id, id),
  constraint jobs_invoice_fkey foreign key (shop_id, invoice_id) references public.invoices (shop_id, id),
  check ((approval = 'pending') = (decided_at is null)),
  check (invoice_id is null or approval = 'approved')
);
create index jobs_by_order on public.jobs (shop_id, order_id);
alter table public.jobs enable row level security;

-- Cost and price are copied onto the line when it is added, so a later change to a
-- catalog or a labor rate never touches an old line.
create table public.line_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  job_id uuid not null,
  kind public.line_kind not null,
  description text not null check (char_length(btrim(description)) between 1 and 200),
  qty_hundredths integer not null check (qty_hundredths between 1 and 100000),
  unit_cost_cents integer not null check (unit_cost_cents between 0 and 10000000),
  unit_price_cents integer not null check (unit_price_cents between 0 and 10000000),
  position integer not null,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  constraint line_items_job_fkey foreign key (shop_id, job_id) references public.jobs (shop_id, id)
);
create index line_items_by_job on public.line_items (shop_id, job_id);
alter table public.line_items enable row level security;

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  invoice_id uuid not null,
  amount_cents bigint not null check (amount_cents > 0),
  method public.payment_method not null,
  received_on date not null,
  reference text not null default '' check (char_length(reference) <= 120),
  recorded_by uuid,
  voided_at timestamptz,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  constraint payments_invoice_fkey foreign key (shop_id, invoice_id) references public.invoices (shop_id, id)
);
create index payments_by_invoice on public.payments (shop_id, invoice_id);
alter table public.payments enable row level security;

-- The customer link. Only a hash of the token is stored.
create table public.approval_links (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  order_id uuid not null,
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  constraint approval_links_order_fkey foreign key (shop_id, order_id) references public.repair_orders (shop_id, id)
);
create index approval_links_by_order on public.approval_links (shop_id, order_id);
alter table public.approval_links enable row level security;

-- Frozen records ---------------------------------------------------------------

create function private.frozen() returns trigger
language plpgsql set search_path = ''
as $$
begin
  raise exception 'A sent invoice cannot be changed. Add a supplement instead.';
end
$$;
create trigger invoices_frozen before update or delete on public.invoices
  for each row execute function private.frozen();
create trigger invoice_lines_frozen before update or delete on public.invoice_lines
  for each row execute function private.frozen();
create trigger invoices_no_truncate before truncate on public.invoices
  for each statement execute function private.frozen();
create trigger invoice_lines_no_truncate before truncate on public.invoice_lines
  for each statement execute function private.frozen();

-- A payment can be voided but never edited or removed.
create function private.guard_payment() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then raise exception 'A payment cannot be deleted. Void it instead.'; end if;
  if old.voided_at is not null
     or new.voided_at is null
     or (to_jsonb(new) - 'voided_at') <> (to_jsonb(old) - 'voided_at') then
    raise exception 'A payment cannot be edited. Void it and record it again.';
  end if;
  return new;
end
$$;
create trigger payments_guard before update or delete on public.payments
  for each row execute function private.guard_payment();

create function private.guard_job() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.invoice_id is not null then
    raise exception 'That job is on a sent invoice and cannot change.';
  end if;
  if new.order_id <> old.order_id or new.shop_id <> old.shop_id or new.title <> old.title or new.note <> old.note then
    raise exception 'A job cannot be moved or renamed.';
  end if;
  return new;
end
$$;
create trigger jobs_guard before update on public.jobs
  for each row execute function private.guard_job();

-- Lines can change only while their job is still waiting for an answer, so the
-- amount a customer approved can never move under them.
create function private.guard_line() returns trigger
language plpgsql set search_path = ''
as $$
declare
  job public.jobs;
begin
  if tg_op = 'UPDATE' then raise exception 'A line cannot be edited. Remove it and add it again.'; end if;
  if tg_op = 'DELETE' then
    select * into job from public.jobs where shop_id = old.shop_id and id = old.job_id;
  else
    select * into job from public.jobs where shop_id = new.shop_id and id = new.job_id;
  end if;
  if job.approval <> 'pending' or job.invoice_id is not null then
    raise exception 'This job has been answered. Reopen it before changing its lines.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;
create trigger line_items_guard before insert or update or delete on public.line_items
  for each row execute function private.guard_line();

-- Reading --------------------------------------------------------------------

create policy invoices_read on public.invoices for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));
create policy invoice_lines_read on public.invoice_lines for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));
create policy line_items_read on public.line_items for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));
create policy payments_read on public.payments for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));
create policy approval_links_read on public.approval_links for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));
-- A technician sees the approved work on their own orders, with no prices.
create policy jobs_read on public.jobs for select to authenticated
  using (
    private.role_in(shop_id) in ('owner', 'service_writer')
    or (private.role_in(shop_id) = 'technician' and approval = 'approved' and exists (
      select 1 from public.repair_orders o
      where o.shop_id = jobs.shop_id and o.id = jobs.order_id and o.tech_id = (select auth.uid())
    ))
  );

revoke all on public.invoices, public.invoice_lines, public.jobs, public.line_items,
  public.payments, public.approval_links from anon, authenticated;
grant select on public.invoices, public.invoice_lines, public.jobs, public.line_items, public.payments to authenticated;
grant select (id, shop_id, order_id, expires_at, revoked_at, created_by, created_at) on public.approval_links to authenticated;

-- Staff functions --------------------------------------------------------------

-- After an answer, a fully answered estimate with something approved is ready to work on.
create function private.settle_order(target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (select 1 from public.jobs where order_id = target and approval = 'pending') then return; end if;
  if not exists (select 1 from public.jobs where order_id = target and approval = 'approved') then return; end if;
  update public.repair_orders set stage = 'approved' where id = target and stage in ('estimate', 'approval');
end
$$;
revoke execute on function private.settle_order(uuid) from public;

create function public.add_job(target_order uuid, job_title text, job_note text default '') returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  created uuid;
begin
  if not exists (select 1 from public.repair_orders where id = target_order and shop_id = mine.shop_id and stage <> 'closed') then
    raise exception 'That repair order was not found or is closed.';
  end if;
  insert into public.jobs (shop_id, order_id, title, note, position)
  values (mine.shop_id, target_order, btrim(job_title), btrim(job_note),
    (select coalesce(max(position), 0) + 1 from public.jobs j where j.order_id = target_order))
  returning id into created;
  return created;
end
$$;

create function public.add_line(
  target_job uuid, kind_of public.line_kind, line_description text,
  qty integer, cost_cents integer, price_cents integer
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  created uuid;
begin
  if not exists (select 1 from public.jobs where id = target_job and shop_id = mine.shop_id) then
    raise exception 'That job was not found.';
  end if;
  insert into public.line_items (shop_id, job_id, kind, description, qty_hundredths, unit_cost_cents, unit_price_cents, position)
  values (mine.shop_id, target_job, kind_of, btrim(line_description), qty, cost_cents, price_cents,
    (select coalesce(max(position), 0) + 1 from public.line_items l where l.job_id = target_job))
  returning id into created;
  return created;
end
$$;

create function public.remove_line(line_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
begin
  delete from public.line_items where id = line_id and shop_id = mine.shop_id;
  if not found then raise exception 'That line was not found.'; end if;
end
$$;

-- The front desk records an answer given by phone or in person, or reopens one.
create function public.decide_job(target_job uuid, answer public.approval_state) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  current public.jobs;
begin
  select * into current from public.jobs where id = target_job and shop_id = mine.shop_id for update;
  if current.id is null then raise exception 'That job was not found.'; end if;
  if answer = 'approved' and not exists (select 1 from public.line_items l where l.job_id = current.id) then
    raise exception 'Add at least one line before approving this job.';
  end if;
  update public.jobs set
    approval = answer,
    decided_by = case when answer = 'pending' then null else 'staff' end,
    decided_at = case when answer = 'pending' then null else now() end
  where id = current.id;
  perform private.settle_order(current.order_id);
end
$$;

-- Totals are computed here, in whole cents, with the same rounding as src/lib/money.ts:
-- each line is rounded once, tax is rounded once on the taxable subtotal, fees are untaxed.
create function public.send_invoice(target_order uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  shop public.shops;
  ro public.repair_orders;
  created uuid;
  labor bigint; parts bigint; fees bigint; taxable bigint; tax bigint;
begin
  select * into shop from public.shops where id = mine.shop_id for update;
  select * into ro from public.repair_orders where id = target_order and shop_id = mine.shop_id;
  if ro.id is null then raise exception 'That repair order was not found.'; end if;
  if not exists (
    select 1 from public.jobs j join public.line_items l on l.job_id = j.id
    where j.order_id = ro.id and j.approval = 'approved' and j.invoice_id is null
  ) then
    raise exception 'There is no approved work waiting to be invoiced.';
  end if;

  select
    coalesce(sum((l.qty_hundredths::bigint * l.unit_price_cents + 50) / 100) filter (where l.kind = 'labor'), 0),
    coalesce(sum((l.qty_hundredths::bigint * l.unit_price_cents + 50) / 100) filter (where l.kind = 'part'), 0),
    coalesce(sum((l.qty_hundredths::bigint * l.unit_price_cents + 50) / 100) filter (where l.kind = 'fee'), 0)
  into labor, parts, fees
  from public.jobs j join public.line_items l on l.job_id = j.id
  where j.order_id = ro.id and j.approval = 'approved' and j.invoice_id is null;

  taxable := (case when shop.tax_parts then parts else 0 end) + (case when shop.tax_labor then labor else 0 end);
  tax := (taxable * shop.tax_rate_bps + 5000) / 10000;

  insert into public.invoices (shop_id, order_id, number, kind, sent_by, tax_rate_bps, tax_parts, tax_labor,
    subtotal_cents, tax_cents, total_cents)
  values (
    mine.shop_id, ro.id,
    (select coalesce(max(number), 2000) + 1 from public.invoices where shop_id = mine.shop_id),
    case when exists (select 1 from public.invoices i where i.order_id = ro.id) then 'supplement' else 'invoice' end,
    mine.user_id, shop.tax_rate_bps, shop.tax_parts, shop.tax_labor,
    labor + parts + fees, tax, labor + parts + fees + tax
  ) returning id into created;

  insert into public.invoice_lines (shop_id, invoice_id, job_title, kind, description, qty_hundredths, unit_price_cents, amount_cents, position)
  select mine.shop_id, created, j.title, l.kind, l.description, l.qty_hundredths, l.unit_price_cents,
    (l.qty_hundredths::bigint * l.unit_price_cents + 50) / 100,
    row_number() over (order by j.position, l.position)
  from public.jobs j join public.line_items l on l.job_id = j.id
  where j.order_id = ro.id and j.approval = 'approved' and j.invoice_id is null;

  update public.jobs j set invoice_id = created
  where j.order_id = ro.id and j.approval = 'approved' and j.invoice_id is null;
  return created;
end
$$;

create function public.record_payment(
  invoice uuid, amount bigint, how public.payment_method, received date, note text default ''
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  inv public.invoices;
  today date;
  paid bigint;
  created uuid;
begin
  select * into inv from public.invoices where id = invoice and shop_id = mine.shop_id;
  if inv.id is null then raise exception 'That invoice was not found.'; end if;
  -- Payments on one invoice are taken one at a time, so two clerks cannot overpay it.
  perform 1 from public.shops where id = mine.shop_id for update;
  select (now() at time zone timezone)::date into today from public.shops where id = mine.shop_id;
  if received > today then raise exception 'The date received cannot be in the future.'; end if;
  if received < (inv.sent_at at time zone (select timezone from public.shops where id = mine.shop_id))::date then
    raise exception 'The date received cannot be before the invoice was sent.';
  end if;
  select coalesce(sum(amount_cents), 0) into paid from public.payments where invoice_id = inv.id and voided_at is null;
  if amount > inv.total_cents - paid then raise exception 'That is more than the amount still owed.'; end if;
  insert into public.payments (shop_id, invoice_id, amount_cents, method, received_on, reference, recorded_by)
  values (mine.shop_id, inv.id, amount, how, received, btrim(note), mine.user_id)
  returning id into created;
  return created;
end
$$;

create function public.void_payment(payment_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is distinct from 'owner' then raise exception 'Only an owner can void a payment.'; end if;
  update public.payments set voided_at = now() where id = payment_id and shop_id = mine.shop_id and voided_at is null;
  if not found then raise exception 'That payment was not found.'; end if;
end
$$;

-- The customer link --------------------------------------------------------------

-- Returns the token once. Only its hash is kept. An order has one live link at a time.
create function public.create_approval_link(target_order uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if not exists (select 1 from public.repair_orders where id = target_order and shop_id = mine.shop_id and stage <> 'closed') then
    raise exception 'That repair order was not found or is closed.';
  end if;
  if not exists (select 1 from public.jobs j where j.order_id = target_order and j.approval = 'pending') then
    raise exception 'There is no job waiting for an answer.';
  end if;
  update public.approval_links a set revoked_at = now()
  where a.order_id = target_order and a.revoked_at is null;
  insert into public.approval_links (shop_id, order_id, token_hash, expires_at, created_by)
  values (mine.shop_id, target_order, sha256(convert_to(token, 'UTF8')), now() + interval '7 days', mine.user_id);
  update public.repair_orders set stage = 'approval' where id = target_order and stage = 'estimate';
  return token;
end
$$;

create function public.revoke_approval_link(target_order uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
begin
  update public.approval_links a set revoked_at = now()
  where a.order_id = target_order and a.shop_id = mine.shop_id and a.revoked_at is null;
end
$$;

-- What the customer page may see. Built field by field: no cost, no internal or hold
-- notes, no phone or email, no other orders. Null when the link is wrong, expired or revoked.
create function public.customer_estimate(link_token text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  link public.approval_links;
  result jsonb;
begin
  select * into link from public.approval_links
  where token_hash = sha256(convert_to(coalesce(link_token, ''), 'UTF8'))
    and revoked_at is null and expires_at > now();
  if link.id is null then return null; end if;
  select jsonb_build_object(
    'shop', jsonb_build_object('name', s.name, 'phone', s.phone, 'address', s.address || ', ' || s.city),
    'tax', jsonb_build_object('taxRateBps', s.tax_rate_bps, 'taxParts', s.tax_parts, 'taxLabor', s.tax_labor),
    'number', o.number,
    'firstName', split_part(btrim(c.name), ' ', 1),
    'vehicle', v.year || ' ' || v.make || ' ' || v.model,
    'concern', o.concern,
    'promised', to_char(o.promised_at at time zone s.timezone, 'YYYY-MM-DD"T"HH24:MI'),
    'expiresAt', link.expires_at,
    'jobs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', j.id, 'title', j.title, 'note', j.note, 'approval', j.approval,
        'lines', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', l.id, 'kind', l.kind, 'description', l.description,
            'qtyHundredths', l.qty_hundredths, 'unitPriceCents', l.unit_price_cents
          ) order by l.position)
          from public.line_items l where l.job_id = j.id
        ), '[]'::jsonb)
      ) order by j.position)
      from public.jobs j where j.order_id = o.id
    ), '[]'::jsonb)
  ) into result
  from public.repair_orders o
  join public.shops s on s.id = o.shop_id
  join public.customers c on c.shop_id = o.shop_id and c.id = o.customer_id
  join public.vehicles v on v.shop_id = o.shop_id and v.id = o.vehicle_id
  where o.shop_id = link.shop_id and o.id = link.order_id;
  return result;
end
$$;

-- `answers` maps a job id to 'approved' or 'declined'. Only jobs on this link's order
-- that are still waiting can be answered, and an answer cannot be changed afterwards.
create function public.customer_answer(link_token text, answers jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  link public.approval_links;
  item record;
begin
  select * into link from public.approval_links
  where token_hash = sha256(convert_to(coalesce(link_token, ''), 'UTF8'))
    and revoked_at is null and expires_at > now();
  if link.id is null then raise exception 'This link is no longer valid. Please call the shop.'; end if;
  if jsonb_typeof(answers) is distinct from 'object' or answers = '{}'::jsonb then
    raise exception 'Choose an answer for each item.';
  end if;
  for item in select key, value from jsonb_each_text(answers) loop
    if item.value not in ('approved', 'declined') then raise exception 'Choose approve or not now.'; end if;
    update public.jobs set
      approval = item.value::public.approval_state, decided_by = 'customer', decided_at = now()
    where id = item.key::uuid and shop_id = link.shop_id and order_id = link.order_id
      and approval = 'pending'
      and exists (select 1 from public.line_items l where l.job_id = jobs.id);
    if not found then raise exception 'One of those items was already answered. Please reload the page.'; end if;
  end loop;
  perform private.settle_order(link.order_id);
end
$$;

revoke execute on function
  public.add_job(uuid, text, text),
  public.add_line(uuid, public.line_kind, text, integer, integer, integer),
  public.remove_line(uuid),
  public.decide_job(uuid, public.approval_state),
  public.send_invoice(uuid),
  public.record_payment(uuid, bigint, public.payment_method, date, text),
  public.void_payment(uuid),
  public.create_approval_link(uuid),
  public.revoke_approval_link(uuid),
  public.customer_estimate(text),
  public.customer_answer(text, jsonb)
from public, anon, authenticated;
grant execute on function
  public.add_job(uuid, text, text),
  public.add_line(uuid, public.line_kind, text, integer, integer, integer),
  public.remove_line(uuid),
  public.decide_job(uuid, public.approval_state),
  public.send_invoice(uuid),
  public.record_payment(uuid, bigint, public.payment_method, date, text),
  public.void_payment(uuid),
  public.create_approval_link(uuid),
  public.revoke_approval_link(uuid)
to authenticated;
grant execute on function public.customer_estimate(text), public.customer_answer(text, jsonb) to anon, authenticated;
