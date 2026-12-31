-- "Your car" on the customer link: this car's visits with this shop for this customer, what was done,
-- the shop's service intervals (to work out what is due next) and the booking page if it is on.
-- Built field by field: no prices or costs, no internal notes, no other customers or cars.
create function public.customer_car(link_token text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  link public.approval_links;
  o public.repair_orders;
  v public.vehicles;
  s public.shops;
begin
  select * into link from public.approval_links
  where token_hash = sha256(convert_to(coalesce(link_token, ''), 'UTF8'))
    and revoked_at is null and expires_at > now();
  if link.id is null then return null; end if;
  select * into o from public.repair_orders where shop_id = link.shop_id and id = link.order_id;
  select * into v from public.vehicles where shop_id = o.shop_id and id = o.vehicle_id;
  select * into s from public.shops where id = o.shop_id;
  return jsonb_build_object(
    'shop', jsonb_build_object('name', s.name, 'phone', s.phone, 'address', nullif(btrim(concat_ws(', ', nullif(s.address, ''), nullif(s.city, ''))), '')),
    'firstName', (select split_part(btrim(c.name), ' ', 1) from public.customers c where c.shop_id = o.shop_id and c.id = o.customer_id),
    'vehicle', jsonb_build_object('year', v.year, 'make', v.make, 'model', v.model, 'trim', v.trim,
      'mileage', greatest(v.mileage, coalesce((select max(r.mileage_in) from public.repair_orders r where r.shop_id = o.shop_id and r.vehicle_id = v.id and r.customer_id = o.customer_id), 0))),
    'today', (now() at time zone s.timezone)::date,
    'visits', coalesce((
      select jsonb_agg(jsonb_build_object(
        'number', r.number, 'date', r.opened_on, 'mileage', r.mileage_in, 'concern', r.concern, 'stage', r.stage,
        'work', coalesce((select jsonb_agg(jsonb_build_object('title', j.title, 'note', j.note) order by j.position)
          from public.jobs j where j.shop_id = r.shop_id and j.order_id = r.id and j.approval = 'approved'), '[]'::jsonb)
      ) order by r.opened_on desc, r.number desc)
      from public.repair_orders r where r.shop_id = o.shop_id and r.vehicle_id = v.id and r.customer_id = o.customer_id
    ), '[]'::jsonb),
    'intervals', coalesce((select jsonb_agg(jsonb_build_object('name', i.name, 'match', i.match, 'months', i.months, 'miles', i.miles) order by i.position)
      from public.service_intervals i where i.shop_id = o.shop_id), '[]'::jsonb),
    'bookSlug', (select b.slug from public.booking_settings b where b.shop_id = o.shop_id and b.enabled)
  );
end
$$;
revoke execute on function public.customer_car(text) from public;
grant execute on function public.customer_car(text) to anon, authenticated;
