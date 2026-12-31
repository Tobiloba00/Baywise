-- 1. Technicians see what to do on each job (line description and quantity), never cost, price or totals.
--    They still cannot read line_items itself; this function returns an explicit list of columns.
create function public.job_lines_for_work(target_order uuid)
returns table (id uuid, job_id uuid, job_title text, kind public.line_kind, description text, qty_hundredths integer, job_position integer, line_position integer)
language plpgsql stable security definer set search_path = ''
as $$
declare
  mine public.memberships;
  found_order public.repair_orders;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  select * into found_order from public.repair_orders o where o.id = target_order and o.shop_id = mine.shop_id;
  if mine.user_id is null or found_order.id is null or (mine.role = 'technician' and not mine.desk_access and found_order.tech_id is distinct from mine.user_id) then
    raise exception 'That repair order was not found.';
  end if;
  return query
    select l.id, j.id, j.title, l.kind, l.description, l.qty_hundredths, j.position, l.position
    from public.jobs j
    join public.line_items l on l.shop_id = j.shop_id and l.job_id = j.id
    where j.shop_id = found_order.shop_id and j.order_id = found_order.id
    order by j.position, l.position;
end
$$;
revoke execute on function public.job_lines_for_work(uuid) from public, anon;
grant execute on function public.job_lines_for_work(uuid) to authenticated;

-- 2. A shop's own photo of a vehicle, in private storage, one folder per shop: <shop id>/<vehicle id>/<file>.
alter table public.vehicles add column photo_path text check (photo_path is null or char_length(photo_path) <= 300);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vehicle-photos', 'vehicle-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- The shop a storage path belongs to, or null when the path is not one of ours.
create function private.photo_shop(object_name text) returns uuid
language sql immutable set search_path = ''
as $$
  select case when object_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$' then split_part(object_name, '/', 1)::uuid end
$$;
revoke execute on function private.photo_shop(text) from public;
grant execute on function private.photo_shop(text) to authenticated;

create policy vehicle_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'vehicle-photos' and private.role_in(private.photo_shop(name)) is not null);
create policy vehicle_photos_add on storage.objects for insert to authenticated
  with check (bucket_id = 'vehicle-photos' and private.role_in(private.photo_shop(name)) in ('owner', 'service_writer'));
create policy vehicle_photos_change on storage.objects for update to authenticated
  using (bucket_id = 'vehicle-photos' and private.role_in(private.photo_shop(name)) in ('owner', 'service_writer'))
  with check (bucket_id = 'vehicle-photos' and private.role_in(private.photo_shop(name)) in ('owner', 'service_writer'));
create policy vehicle_photos_remove on storage.objects for delete to authenticated
  using (bucket_id = 'vehicle-photos' and private.role_in(private.photo_shop(name)) in ('owner', 'service_writer'));

-- Point a vehicle at its photo (or clear it). The path must sit in this shop's folder for this vehicle.
create function public.set_vehicle_photo(target_vehicle uuid, photo text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
begin
  if not exists (select 1 from public.vehicles v where v.id = target_vehicle and v.shop_id = mine.shop_id) then
    raise exception 'That vehicle was not found.';
  end if;
  if photo is not null and (private.photo_shop(photo) is distinct from mine.shop_id or split_part(photo, '/', 2) <> target_vehicle::text) then
    raise exception 'That photo does not belong to this vehicle.';
  end if;
  update public.vehicles set photo_path = photo where id = target_vehicle and shop_id = mine.shop_id;
end
$$;
revoke execute on function public.set_vehicle_photo(uuid, text) from public, anon;
grant execute on function public.set_vehicle_photo(uuid, text) to authenticated;
