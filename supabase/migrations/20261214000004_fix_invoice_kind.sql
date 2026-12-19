-- send_invoice named the invoice kind as text; cast it to the enum.
create or replace function public.send_invoice(target_order uuid) returns uuid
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
    (case when exists (select 1 from public.invoices i where i.order_id = ro.id) then 'supplement' else 'invoice' end)::public.invoice_kind,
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
