-- 1. A technician sees lines only for work the customer (or the desk) has approved.
create or replace function public.job_lines_for_work(target_order uuid)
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
    where j.shop_id = found_order.shop_id and j.order_id = found_order.id and j.approval = 'approved'
    order by j.position, l.position;
end
$$;

-- 2. Message templates the owner edits. A missing row means the built-in wording is used.
--    Baywise does not send anything: the desk opens its own messages app with the words filled in.
create table public.message_templates (
  shop_id uuid not null references public.shops (id) on delete cascade,
  kind text not null check (kind in ('estimate', 'ready', 'reminder', 'invoice', 'booking')),
  body text not null check (char_length(btrim(body)) between 1 and 800),
  updated_at timestamptz not null default now(),
  primary key (shop_id, kind)
);
alter table public.message_templates enable row level security;
create policy message_templates_read on public.message_templates for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));
revoke all on public.message_templates from anon, authenticated;
grant select on public.message_templates to authenticated;

-- Save one template, or go back to the built-in wording with null. Owners only.
create function public.save_message_template(template_kind text, template_body text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is distinct from 'owner' then raise exception 'Only an owner can change message templates.'; end if;
  if template_kind not in ('estimate', 'ready', 'reminder', 'invoice', 'booking') then raise exception 'That template was not found.'; end if;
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
revoke execute on function public.save_message_template(text, text) from public, anon;
grant execute on function public.save_message_template(text, text) to authenticated;

-- 3. The order's history: for now, a line each time someone opened a prefilled text or email.
--    It records that the messages app was opened, not that anything was sent.
create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  order_id uuid not null,
  kind text not null check (kind in ('message_opened')),
  detail text not null default '' check (char_length(detail) <= 200),
  by_user uuid,
  by_name text not null default '' check (char_length(by_name) <= 120),
  at timestamptz not null default now(),
  unique (shop_id, id),
  constraint order_events_order_fkey foreign key (shop_id, order_id) references public.repair_orders (shop_id, id) on delete cascade
);
create index order_events_by_order on public.order_events (shop_id, order_id, at);
alter table public.order_events enable row level security;
create policy order_events_read on public.order_events for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));
revoke all on public.order_events from anon, authenticated;
grant select on public.order_events to authenticated;

create function public.log_message_opened(target_order uuid, what text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  made uuid;
begin
  if not exists (select 1 from public.repair_orders where id = target_order and shop_id = mine.shop_id) then
    raise exception 'That repair order was not found.';
  end if;
  insert into public.order_events (shop_id, order_id, kind, detail, by_user, by_name)
  values (mine.shop_id, target_order, 'message_opened', left(btrim(coalesce(what, '')), 200), mine.user_id, mine.name)
  returning id into made;
  return made;
end
$$;
revoke execute on function public.log_message_opened(uuid, text) from public, anon;
grant execute on function public.log_message_opened(uuid, text) to authenticated;
