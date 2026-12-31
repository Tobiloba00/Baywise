-- Service reminders. The owner keeps service intervals; the desk sees a "Due soon" list worked out from
-- each car's last matching job, and texts the customer itself. Nothing is sent by Baywise.

create table public.service_intervals (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  -- Words that mark a past job as this service, comma separated: "oil, lube".
  match text not null check (char_length(btrim(match)) between 1 and 200),
  months integer check (months is null or months between 1 and 120),
  miles integer check (miles is null or miles between 500 and 200000),
  position integer not null default 0,
  unique (shop_id, id),
  unique (shop_id, name),
  check (months is not null or miles is not null)
);
alter table public.service_intervals enable row level security;
create policy service_intervals_read on public.service_intervals for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));

create table public.service_reminders (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  vehicle_id uuid not null,
  service text not null check (char_length(service) between 1 and 60),
  due_on date not null,
  reminded_on date not null,
  by_name text not null default '' check (char_length(by_name) <= 120),
  at timestamptz not null default now(),
  unique (shop_id, id),
  constraint service_reminders_vehicle_fkey foreign key (shop_id, vehicle_id) references public.vehicles (shop_id, id) on delete cascade
);
create index service_reminders_by_car on public.service_reminders (shop_id, vehicle_id, service, due_on);
alter table public.service_reminders enable row level security;
create policy service_reminders_read on public.service_reminders for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));

revoke all on public.service_intervals, public.service_reminders from anon, authenticated;
grant select on public.service_intervals, public.service_reminders to authenticated;

create function private.default_intervals(target_shop uuid) returns void
language sql security definer set search_path = ''
as $$
  insert into public.service_intervals (shop_id, name, match, months, miles, position) values
    (target_shop, 'Oil change', 'oil, lube', 6, 5000, 1),
    (target_shop, 'Tire rotation', 'rotation, rotate', 6, 6000, 2),
    (target_shop, 'Brake fluid', 'brake fluid', 24, 30000, 3),
    (target_shop, 'Coolant', 'coolant', 48, 50000, 4),
    (target_shop, 'Transmission fluid', 'transmission fluid, transmission service', 48, 60000, 5),
    (target_shop, 'Engine air filter', 'engine air filter, air filter', 24, 20000, 6),
    (target_shop, 'Cabin air filter', 'cabin', 12, 15000, 7),
    (target_shop, 'Battery check', 'battery', 36, null, 8),
    (target_shop, 'Spark plugs', 'spark plug', 96, 100000, 9)
  on conflict (shop_id, name) do nothing
$$;
revoke execute on function private.default_intervals(uuid) from public;
select private.default_intervals(id) from public.shops;

create function private.new_shop_intervals() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.default_intervals(new.id);
  return new;
end
$$;
create trigger shops_default_intervals after insert on public.shops
  for each row execute function private.new_shop_intervals();

-- The owner replaces the whole list: [{"name": "Oil change", "match": "oil, lube", "months": 6, "miles": 5000}].
create function public.save_service_intervals(list jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships;
  item jsonb;
  n integer := 0;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is distinct from 'owner' then raise exception 'Only an owner can change service intervals.'; end if;
  if jsonb_typeof(list) is distinct from 'array' or jsonb_array_length(list) > 30 then raise exception 'Keep the list to 30 services.'; end if;
  delete from public.service_intervals where shop_id = mine.shop_id;
  for item in select * from jsonb_array_elements(list) loop
    n := n + 1;
    if char_length(btrim(coalesce(item->>'name', ''))) not between 1 and 60 or char_length(btrim(coalesce(item->>'match', ''))) not between 1 and 200 then
      raise exception 'Each service needs a name and the words that mark it.';
    end if;
    if (item->>'months') is null and (item->>'miles') is null then raise exception 'Give % a number of months or miles.', item->>'name'; end if;
    insert into public.service_intervals (shop_id, name, match, months, miles, position)
    values (mine.shop_id, btrim(item->>'name'), btrim(item->>'match'), (item->>'months')::int, (item->>'miles')::int, n);
  end loop;
end
$$;

-- The desk opened a reminder text (or copied it) for this car and service.
create function public.mark_reminded(target_vehicle uuid, service_name text, due date) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
begin
  if not exists (select 1 from public.vehicles where id = target_vehicle and shop_id = mine.shop_id) then raise exception 'That vehicle was not found.'; end if;
  if char_length(btrim(coalesce(service_name, ''))) not between 1 and 60 or due is null then raise exception 'That reminder was not found.'; end if;
  insert into public.service_reminders (shop_id, vehicle_id, service, due_on, reminded_on, by_name)
  values (mine.shop_id, target_vehicle, btrim(service_name), due, (now() at time zone (select timezone from public.shops where id = mine.shop_id))::date, mine.name);
end
$$;

revoke execute on function public.save_service_intervals(jsonb), public.mark_reminded(uuid, text, date) from public, anon;
grant execute on function public.save_service_intervals(jsonb), public.mark_reminded(uuid, text, date) to authenticated;

-- A service-reminder message template.
alter table public.message_templates drop constraint message_templates_kind_check;
alter table public.message_templates add constraint message_templates_kind_check check (kind in ('estimate', 'ready', 'reminder', 'invoice', 'booking', 'service'));
create or replace function public.save_message_template(template_kind text, template_body text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is distinct from 'owner' then raise exception 'Only an owner can change message templates.'; end if;
  if template_kind not in ('estimate', 'ready', 'reminder', 'invoice', 'booking', 'service') then raise exception 'That template was not found.'; end if;
  if template_body is null or btrim(template_body) = '' then
    delete from public.message_templates where shop_id = mine.shop_id and kind = template_kind;
  elsif char_length(template_body) > 800 then
    raise exception 'Keep a message under 800 characters.';
  else
    insert into public.message_templates (shop_id, kind, body) values (mine.shop_id, template_kind, btrim(template_body))
    on conflict (shop_id, kind) do update set body = excluded.body, updated_at = now();
  end if;
end
$$;
