-- Customer links the desk can show again. The server derives the token from a secret it keeps
-- (HMAC of the link's id); the database still stores only the token's hash. Links made the old way
-- (random tokens) cannot be shown again, so the desk must choose to replace them.
alter table public.approval_links add column derived boolean not null default false;

-- The order's live link, if any: its id and whether the server can rebuild it. Desk only.
create function public.live_link(target_order uuid) returns table (id uuid, derived boolean, expires_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
begin
  return query
    select a.id, a.derived, a.expires_at from public.approval_links a
    where a.shop_id = mine.shop_id and a.order_id = target_order and a.revoked_at is null and a.expires_at > now()
    order by a.created_at desc limit 1;
end
$$;

-- A new link whose token the server derived. Any older link for the order stops working.
create function public.create_derived_link(target_order uuid, link_id uuid, hash bytea) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
begin
  if not exists (select 1 from public.repair_orders where id = target_order and shop_id = mine.shop_id and stage <> 'closed') then
    raise exception 'That repair order was not found or is closed.';
  end if;
  if not exists (select 1 from public.jobs j where j.order_id = target_order and j.shop_id = mine.shop_id and j.approval = 'pending') then
    raise exception 'There is no job waiting for an answer.';
  end if;
  if octet_length(hash) <> 32 then raise exception 'That link could not be made.'; end if;
  update public.approval_links a set revoked_at = now() where a.shop_id = mine.shop_id and a.order_id = target_order and a.revoked_at is null;
  insert into public.approval_links (id, shop_id, order_id, token_hash, expires_at, created_by, derived)
  values (link_id, mine.shop_id, target_order, hash, now() + interval '7 days', mine.user_id, true);
  update public.repair_orders set stage = 'approval' where id = target_order and shop_id = mine.shop_id and stage = 'estimate';
  return link_id;
end
$$;

revoke execute on function public.live_link(uuid), public.create_derived_link(uuid, uuid, bytea) from public, anon;
grant execute on function public.live_link(uuid), public.create_derived_link(uuid, uuid, bytea) to authenticated;
