-- The customer page needs to know if the promised time has already passed, without any other new data.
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
    'promisedPassed', o.promised_at < now(),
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

grant execute on function public.customer_estimate(text) to anon, authenticated;
