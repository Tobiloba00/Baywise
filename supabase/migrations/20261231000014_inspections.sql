-- Digital inspection. The owner keeps templates; a technician (or the desk) fills one in on a repair order:
-- each item Good, Watch or Needs work, an optional note and up to 3 photos. No money lives here.
-- The customer sees a read-only copy on their link, through functions that use the link's token hash.

create type public.inspection_status as enum ('good', 'watch', 'needs_work');

create table public.inspection_templates (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  sections jsonb not null check (jsonb_typeof(sections) = 'array'),
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, name)
);
alter table public.inspection_templates enable row level security;
create policy inspection_templates_read on public.inspection_templates for select to authenticated
  using (private.role_in(shop_id) is not null);

create table public.inspections (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  order_id uuid not null,
  template_name text not null check (char_length(template_name) <= 80),
  started_by uuid,
  started_by_name text not null default '' check (char_length(started_by_name) <= 120),
  started_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, order_id),
  constraint inspections_order_fkey foreign key (shop_id, order_id) references public.repair_orders (shop_id, id) on delete cascade
);
alter table public.inspections enable row level security;
-- Whoever can see the order can see its inspection (repair_orders' own rules keep technicians to their orders).
create policy inspections_read on public.inspections for select to authenticated
  using (private.role_in(shop_id) is not null
    and exists (select 1 from public.repair_orders o where o.shop_id = inspections.shop_id and o.id = inspections.order_id));

create table public.inspection_items (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  inspection_id uuid not null,
  section text not null check (char_length(section) between 1 and 80),
  name text not null check (char_length(name) between 1 and 80),
  position integer not null,
  status public.inspection_status,
  note text not null default '' check (char_length(note) <= 500),
  photos text[] not null default '{}' check (cardinality(photos) <= 3),
  job_id uuid,
  updated_by_name text not null default '' check (char_length(updated_by_name) <= 120),
  updated_at timestamptz,
  unique (shop_id, id),
  constraint inspection_items_inspection_fkey foreign key (shop_id, inspection_id) references public.inspections (shop_id, id) on delete cascade,
  constraint inspection_items_job_fkey foreign key (shop_id, job_id) references public.jobs (shop_id, id) on delete set null (job_id)
);
create index inspection_items_by_inspection on public.inspection_items (shop_id, inspection_id, position);
alter table public.inspection_items enable row level security;
create policy inspection_items_read on public.inspection_items for select to authenticated
  using (private.role_in(shop_id) is not null
    and exists (select 1 from public.inspections i where i.shop_id = inspection_items.shop_id and i.id = inspection_items.inspection_id));

revoke all on public.inspection_templates, public.inspections, public.inspection_items from anon, authenticated;
grant select on public.inspection_templates, public.inspections, public.inspection_items to authenticated;

-- Nothing on an inspection changes once its order is closed, whoever asks.
create function private.guard_inspection() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  target_inspection uuid := case when tg_table_name = 'inspection_items' then coalesce(new.inspection_id, old.inspection_id) else coalesce(new.id, old.id) end;
begin
  if exists (
    select 1 from public.inspections i join public.repair_orders o on o.shop_id = i.shop_id and o.id = i.order_id
    where i.id = target_inspection and o.stage = 'closed'
  ) then
    raise exception 'This order is closed, so its inspection cannot change.';
  end if;
  return coalesce(new, old);
end
$$;
create trigger inspection_items_guard before update or delete on public.inspection_items
  for each row execute function private.guard_inspection();
create trigger inspections_guard before update on public.inspections
  for each row execute function private.guard_inspection();

-- The template every shop starts with.
create function private.default_inspection_sections() returns jsonb
language sql immutable set search_path = ''
as $$
  select '[
    {"name": "Brakes", "items": ["Front pads", "Rear pads or shoes", "Rotors and drums", "Brake fluid", "Brake lines and hoses"]},
    {"name": "Tires", "items": ["Tread depth", "Tire pressure", "Sidewalls and wear pattern", "Spare tire"]},
    {"name": "Fluids", "items": ["Engine oil", "Coolant", "Transmission fluid", "Power steering fluid", "Washer fluid"]},
    {"name": "Battery", "items": ["Battery test", "Terminals and cables"]},
    {"name": "Lights", "items": ["Headlights", "Brake lights", "Turn signals", "Reverse and plate lights"]},
    {"name": "Suspension", "items": ["Shocks and struts", "Ball joints", "Tie rod ends", "CV boots"]},
    {"name": "Under the hood", "items": ["Drive belts", "Hoses", "Engine air filter", "Cabin air filter", "Leaks"]}
  ]'::jsonb
$$;
revoke execute on function private.default_inspection_sections() from public;

insert into public.inspection_templates (shop_id, name, sections)
select s.id, 'Multi-point inspection', private.default_inspection_sections() from public.shops s
on conflict (shop_id, name) do nothing;

create function private.new_shop_inspection() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.inspection_templates (shop_id, name, sections) values (new.id, 'Multi-point inspection', private.default_inspection_sections())
  on conflict (shop_id, name) do nothing;
  return new;
end
$$;
create trigger shops_default_inspection after insert on public.shops
  for each row execute function private.new_shop_inspection();

-- Owners keep templates. `sections` is [{"name": "...", "items": ["...", ...]}, ...].
create function public.save_inspection_template(target uuid, template_name text, template_sections jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships;
  section jsonb;
  item jsonb;
  saved uuid;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is distinct from 'owner' then raise exception 'Only an owner can change inspection templates.'; end if;
  if template_name is null or char_length(btrim(template_name)) not between 1 and 80 then raise exception 'Give the template a name (up to 80 characters).'; end if;
  if jsonb_typeof(template_sections) is distinct from 'array' or jsonb_array_length(template_sections) not between 1 and 20 then
    raise exception 'A template needs between 1 and 20 sections.';
  end if;
  for section in select * from jsonb_array_elements(template_sections) loop
    if jsonb_typeof(section->'name') is distinct from 'string' or char_length(btrim(section->>'name')) not between 1 and 80
      or jsonb_typeof(section->'items') is distinct from 'array' or jsonb_array_length(section->'items') not between 1 and 40 then
      raise exception 'Each section needs a name and between 1 and 40 items.';
    end if;
    for item in select * from jsonb_array_elements(section->'items') loop
      if jsonb_typeof(item) is distinct from 'string' or char_length(btrim(item #>> '{}')) not between 1 and 80 then
        raise exception 'Each item needs a name of up to 80 characters.';
      end if;
    end loop;
  end loop;
  if target is null then
    insert into public.inspection_templates (shop_id, name, sections) values (mine.shop_id, btrim(template_name), template_sections) returning id into saved;
  else
    update public.inspection_templates set name = btrim(template_name), sections = template_sections
    where id = target and shop_id = mine.shop_id returning id into saved;
    if saved is null then raise exception 'That template was not found.'; end if;
  end if;
  return saved;
end
$$;

create function public.remove_inspection_template(target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is distinct from 'owner' then raise exception 'Only an owner can change inspection templates.'; end if;
  delete from public.inspection_templates where id = target and shop_id = mine.shop_id;
  if not found then raise exception 'That template was not found.'; end if;
end
$$;

-- Start an inspection on an order from a template. The desk, or the technician on the order; not once it is closed.
create function public.start_inspection(target_order uuid, target_template uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  found_order public.repair_orders := private.can_work(target_order);
  mine public.memberships;
  template public.inspection_templates;
  made uuid;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  select * into template from public.inspection_templates where id = target_template and shop_id = found_order.shop_id;
  if template.id is null then raise exception 'That inspection template was not found.'; end if;
  if exists (select 1 from public.inspections where shop_id = found_order.shop_id and order_id = found_order.id) then
    raise exception 'This order already has an inspection.';
  end if;
  insert into public.inspections (shop_id, order_id, template_name, started_by, started_by_name)
  values (found_order.shop_id, found_order.id, template.name, mine.user_id, mine.name) returning id into made;
  insert into public.inspection_items (shop_id, inspection_id, section, name, position)
  select found_order.shop_id, made, btrim(s.value->>'name'), btrim(i.value #>> '{}'), (s.ordinality * 100 + i.ordinality)::integer
  from jsonb_array_elements(template.sections) with ordinality s
  cross join lateral jsonb_array_elements(s.value->'items') with ordinality i;
  return made;
end
$$;

-- The inspection item, if the caller may work on its order (desk, or the technician on it) and the order is open.
create function private.workable_item(target_item uuid) returns public.inspection_items
language plpgsql stable security definer set search_path = ''
as $$
declare
  item public.inspection_items;
  the_order uuid;
begin
  select ii.* into item from public.inspection_items ii
  where ii.id = target_item and ii.shop_id = (select shop_id from public.memberships where user_id = auth.uid());
  if item.id is null then raise exception 'That inspection item was not found.'; end if;
  select i.order_id into the_order from public.inspections i where i.shop_id = item.shop_id and i.id = item.inspection_id;
  perform private.can_work(the_order);
  return item;
end
$$;
revoke execute on function private.workable_item(uuid) from public;

create function public.set_inspection_item(target_item uuid, new_status public.inspection_status, new_note text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  item public.inspection_items := private.workable_item(target_item);
begin
  if char_length(coalesce(new_note, '')) > 500 then raise exception 'Keep a note under 500 characters.'; end if;
  update public.inspection_items set status = new_status, note = btrim(coalesce(new_note, '')),
    updated_by_name = (select name from public.memberships where user_id = auth.uid()), updated_at = now()
  where id = item.id and shop_id = item.shop_id;
end
$$;

-- Photos sit in private storage at <shop id>/<order id>/<file>.
create function private.inspection_photo_order(object_name text) returns uuid
language sql immutable set search_path = ''
as $$
  select case when object_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9._-]{1,80}$' then split_part(object_name, '/', 2)::uuid end
$$;
revoke execute on function private.inspection_photo_order(text) from public;
grant execute on function private.inspection_photo_order(text) to authenticated;

create function public.set_inspection_photos(target_item uuid, new_photos text[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  item public.inspection_items := private.workable_item(target_item);
  the_order uuid := (select i.order_id from public.inspections i where i.shop_id = item.shop_id and i.id = item.inspection_id);
  photo text;
begin
  if cardinality(coalesce(new_photos, '{}')) > 3 then raise exception 'Up to 3 photos per item.'; end if;
  foreach photo in array coalesce(new_photos, '{}') loop
    if private.photo_shop(photo) is distinct from item.shop_id or private.inspection_photo_order(photo) is distinct from the_order then
      raise exception 'That photo does not belong to this order.';
    end if;
  end loop;
  update public.inspection_items set photos = coalesce(new_photos, '{}'),
    updated_by_name = (select name from public.memberships where user_id = auth.uid()), updated_at = now()
  where id = item.id and shop_id = item.shop_id;
end
$$;

-- After the desk turns an item into an estimate job, remember which job it became.
create function public.link_inspection_job(target_item uuid, target_job uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  item public.inspection_items;
begin
  select * into item from public.inspection_items where id = target_item and shop_id = mine.shop_id;
  if item.id is null then raise exception 'That inspection item was not found.'; end if;
  if not exists (
    select 1 from public.jobs j join public.inspections i on i.shop_id = j.shop_id and i.order_id = j.order_id
    where j.id = target_job and j.shop_id = mine.shop_id and i.id = item.inspection_id
  ) then
    raise exception 'That job is not on this order.';
  end if;
  update public.inspection_items set job_id = target_job where id = item.id and shop_id = mine.shop_id;
end
$$;

-- Who may touch an inspection photo: the desk of that shop, or the technician on that order while it is open.
create function private.inspection_photo_ok(object_name text, writing boolean) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  mine public.memberships;
  found_order public.repair_orders;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.user_id is null or private.photo_shop(object_name) is distinct from mine.shop_id then return false; end if;
  select * into found_order from public.repair_orders where shop_id = mine.shop_id and id = private.inspection_photo_order(object_name);
  if found_order.id is null then return false; end if;
  if mine.role = 'technician' and not mine.desk_access and found_order.tech_id is distinct from mine.user_id then return false; end if;
  if writing and found_order.stage = 'closed' then return false; end if;
  return true;
end
$$;
revoke execute on function private.inspection_photo_ok(text, boolean) from public;
grant execute on function private.inspection_photo_ok(text, boolean) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('inspection-photos', 'inspection-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy inspection_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'inspection-photos' and private.inspection_photo_ok(name, false));
create policy inspection_photos_add on storage.objects for insert to authenticated
  with check (bucket_id = 'inspection-photos' and private.inspection_photo_ok(name, true));
create policy inspection_photos_change on storage.objects for update to authenticated
  using (bucket_id = 'inspection-photos' and private.inspection_photo_ok(name, true))
  with check (bucket_id = 'inspection-photos' and private.inspection_photo_ok(name, true));
create policy inspection_photos_remove on storage.objects for delete to authenticated
  using (bucket_id = 'inspection-photos' and private.inspection_photo_ok(name, true));

-- The customer's read-only copy: items that were checked, with notes, how many photos, and the estimate job
-- an item became. No shop id, no storage paths, nothing about money or other customers.
create function public.customer_inspection(link_token text) returns jsonb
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
    'name', i.template_name,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', ii.id, 'section', ii.section, 'name', ii.name, 'status', ii.status, 'note', ii.note,
        'photos', cardinality(ii.photos), 'jobId', ii.job_id
      ) order by ii.position)
      from public.inspection_items ii where ii.shop_id = i.shop_id and ii.inspection_id = i.id and ii.status is not null
    ), '[]'::jsonb)
  ) into result
  from public.inspections i where i.shop_id = link.shop_id and i.order_id = link.order_id;
  return result;
end
$$;

revoke execute on function public.save_inspection_template(uuid, text, jsonb), public.remove_inspection_template(uuid),
  public.start_inspection(uuid, uuid), public.set_inspection_item(uuid, public.inspection_status, text),
  public.set_inspection_photos(uuid, text[]), public.link_inspection_job(uuid, uuid), public.customer_inspection(text) from public, anon;
grant execute on function public.save_inspection_template(uuid, text, jsonb), public.remove_inspection_template(uuid),
  public.start_inspection(uuid, uuid), public.set_inspection_item(uuid, public.inspection_status, text),
  public.set_inspection_photos(uuid, text[]), public.link_inspection_job(uuid, uuid) to authenticated;
grant execute on function public.customer_inspection(text) to anon, authenticated;
