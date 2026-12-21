-- Phase 1 (second round): a reason for every stock adjustment, an "Other" way to be paid,
-- and the invoices on the customer link (totals only: no cost, no lines).

alter type public.payment_method add value if not exists 'Other';

-- Stock moves -------------------------------------------------------------------------

create table public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  part_id uuid not null,
  change integer not null check (change <> 0 and change between -1000000 and 1000000),
  reason text not null check (char_length(btrim(reason)) between 1 and 200),
  by_id uuid,
  by_name text not null default '',
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  constraint stock_moves_part_fkey foreign key (shop_id, part_id) references public.parts (shop_id, id),
  constraint stock_moves_by_fkey foreign key (shop_id, by_id) references public.memberships (shop_id, user_id) on delete set null (by_id)
);
create index stock_moves_by_part on public.stock_moves (shop_id, part_id, created_at desc);
alter table public.stock_moves enable row level security;
create policy stock_moves_read on public.stock_moves for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));
revoke all on public.stock_moves from anon, authenticated;
grant select on public.stock_moves to authenticated;

drop function public.adjust_stock(uuid, integer);
create function public.adjust_stock(target_part uuid, change integer, reason text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  current_qty integer;
begin
  if change = 0 then raise exception 'Choose how many to add or remove.'; end if;
  if char_length(btrim(coalesce(reason, ''))) = 0 then raise exception 'Say why the count changed.'; end if;
  select on_hand into current_qty from public.parts where id = target_part and shop_id = mine.shop_id for update;
  if current_qty is null then raise exception 'That part was not found.'; end if;
  if current_qty + change < 0 then raise exception 'There are only % on the shelf.', current_qty; end if;
  update public.parts set on_hand = current_qty + change where id = target_part;
  insert into public.stock_moves (shop_id, part_id, change, reason, by_id, by_name)
  values (mine.shop_id, target_part, change, left(btrim(reason), 200), mine.user_id, mine.name);
end
$$;
revoke execute on function public.adjust_stock(uuid, integer, text) from public, anon;
grant execute on function public.adjust_stock(uuid, integer, text) to authenticated;

-- The customer link also shows what has been invoiced and paid (totals only) ----------------

create or replace function public.customer_estimate(link_token text) returns jsonb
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
    'shop', jsonb_build_object('name', s.name, 'phone', s.phone, 'address', concat_ws(', ', nullif(btrim(s.address), ''), nullif(btrim(s.city), ''))),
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
        and exists (select 1 from public.line_items x where x.job_id = j.id)
    ), '[]'::jsonb),
    'invoices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'number', i.number, 'kind', i.kind,
        'sentOn', to_char(i.sent_at at time zone s.timezone, 'YYYY-MM-DD'),
        'totalCents', i.total_cents,
        'paidCents', coalesce((select sum(p.amount_cents) from public.payments p where p.invoice_id = i.id and p.voided_at is null), 0)
      ) order by i.number)
      from public.invoices i where i.shop_id = o.shop_id and i.order_id = o.id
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
