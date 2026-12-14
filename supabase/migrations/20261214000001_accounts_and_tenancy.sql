-- Phase 2: shops, staff and invites.
-- Every table has shop_id and row level security from the start.

-- Nothing in public is reachable by API roles unless a migration grants it.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

create schema private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create type public.staff_role as enum ('owner', 'service_writer', 'technician');

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid generated always as (id) stored,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  address text not null default '' check (char_length(address) <= 200),
  city text not null default '' check (char_length(city) <= 200),
  phone text not null default '' check (char_length(phone) <= 40),
  timezone text not null default 'America/New_York',
  tax_rate_bps integer not null default 0 check (tax_rate_bps between 0 and 2500),
  tax_parts boolean not null default true,
  tax_labor boolean not null default false,
  labor_rate_cents integer not null default 0 check (labor_rate_cents between 0 and 1000000),
  created_at timestamptz not null default now()
);
alter table public.shops enable row level security;

-- One shop per account.
create table public.memberships (
  shop_id uuid not null references public.shops (id) on delete cascade,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  role public.staff_role not null,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  email text not null,
  created_at timestamptz not null default now(),
  primary key (shop_id, user_id)
);
alter table public.memberships enable row level security;

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  email text not null check (email = lower(email) and position('@' in email) > 1),
  role public.staff_role not null,
  token_hash bytea not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (shop_id, created_by) references public.memberships (shop_id, user_id) on delete cascade
);
alter table public.invites enable row level security;

-- The caller's role in a shop, or null. Security definer avoids policy recursion.
create function private.role_in(target uuid) returns public.staff_role
language sql stable security definer set search_path = ''
as $$
  select role from public.memberships where shop_id = target and user_id = (select auth.uid())
$$;
revoke execute on function private.role_in(uuid) from public;
grant execute on function private.role_in(uuid) to authenticated;

create policy shops_read on public.shops for select to authenticated
  using (private.role_in(id) is not null);
create policy shops_owner_update on public.shops for update to authenticated
  using (private.role_in(id) = 'owner') with check (private.role_in(id) = 'owner');

create policy memberships_read on public.memberships for select to authenticated
  using (private.role_in(shop_id) is not null);
create policy memberships_owner_update on public.memberships for update to authenticated
  using (private.role_in(shop_id) = 'owner') with check (private.role_in(shop_id) = 'owner');
create policy memberships_owner_delete on public.memberships for delete to authenticated
  using (private.role_in(shop_id) = 'owner');

create policy invites_owner_read on public.invites for select to authenticated
  using (private.role_in(shop_id) = 'owner');
create policy invites_owner_delete on public.invites for delete to authenticated
  using (private.role_in(shop_id) = 'owner');

revoke all on public.shops, public.memberships, public.invites from anon, authenticated;
grant select on public.shops, public.memberships to authenticated;
grant update (name, address, city, phone, timezone, tax_rate_bps, tax_parts, tax_labor, labor_rate_cents)
  on public.shops to authenticated;
grant update (role, name) on public.memberships to authenticated;
grant delete on public.memberships, public.invites to authenticated;
grant select (id, shop_id, email, role, expires_at, accepted_at, created_at) on public.invites to authenticated;

-- A shop always keeps at least one owner.
create function private.keep_an_owner() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    -- The lock stops two owners removing each other at the same moment.
    perform 1 from public.shops where id = old.shop_id for update;
    -- No shop row means the whole shop is being deleted.
    if found and not exists (
      select 1 from public.memberships
      where shop_id = old.shop_id and role = 'owner' and user_id <> old.user_id
    ) then
      raise exception 'A shop needs at least one owner.';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end
$$;
create trigger memberships_keep_an_owner before update or delete on public.memberships
  for each row execute function private.keep_an_owner();

create function public.create_shop(shop_name text, person_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_shop uuid;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if exists (select 1 from public.memberships where user_id = uid) then
    raise exception 'This account already belongs to a shop.';
  end if;
  insert into public.shops (name) values (btrim(shop_name)) returning id into new_shop;
  insert into public.memberships (shop_id, user_id, role, name, email)
  select new_shop, uid, 'owner', btrim(person_name), lower(email) from auth.users where id = uid;
  return new_shop;
end
$$;

-- Returns the raw token once. Only its hash is stored.
create function public.create_invite(invite_email text, invite_role public.staff_role) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships;
  address text := lower(btrim(invite_email));
  token text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is distinct from 'owner' then raise exception 'Only an owner can invite staff.'; end if;
  if exists (select 1 from public.memberships where shop_id = mine.shop_id and email = address) then
    raise exception 'That person is already on your staff.';
  end if;
  delete from public.invites where shop_id = mine.shop_id and email = address and accepted_at is null;
  insert into public.invites (shop_id, email, role, token_hash, created_by)
  values (mine.shop_id, address, invite_role, sha256(convert_to(token, 'UTF8')), mine.user_id);
  return token;
end
$$;

create function public.invite_preview(invite_token text)
returns table (shop_name text, email text, role public.staff_role)
language sql stable security definer set search_path = ''
as $$
  select s.name, i.email, i.role
  from public.invites i join public.shops s on s.id = i.shop_id
  where i.token_hash = sha256(convert_to(invite_token, 'UTF8'))
    and i.accepted_at is null and i.expires_at > now()
$$;

create function public.accept_invite(invite_token text, person_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  invite public.invites;
  my_email text;
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  select lower(u.email) into my_email from auth.users u where u.id = uid;
  select * into invite from public.invites
  where token_hash = sha256(convert_to(invite_token, 'UTF8'))
    and accepted_at is null and expires_at > now()
  for update;
  if invite.id is null or invite.email <> my_email then
    raise exception 'This invite is not valid for this account.';
  end if;
  if exists (select 1 from public.memberships where user_id = uid) then
    raise exception 'This account already belongs to a shop.';
  end if;
  insert into public.memberships (shop_id, user_id, role, name, email)
  values (invite.shop_id, uid, invite.role, btrim(person_name), my_email);
  update public.invites set accepted_at = now() where id = invite.id;
  return invite.shop_id;
end
$$;

revoke execute on function
  public.create_shop(text, text),
  public.create_invite(text, public.staff_role),
  public.invite_preview(text),
  public.accept_invite(text, text)
from public, anon, authenticated;
grant execute on function
  public.create_shop(text, text),
  public.create_invite(text, public.staff_role),
  public.accept_invite(text, text)
to authenticated;
grant execute on function public.invite_preview(text) to anon, authenticated;
