-- Phase 6: a person can rename themselves, and a part line can come straight off the shelf.

create function public.rename_me(person_name text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if char_length(btrim(person_name)) not between 1 and 120 then
    raise exception 'Enter your name.';
  end if;
  update public.memberships set name = btrim(person_name) where user_id = auth.uid();
  if not found then raise exception 'You are not on a shop.'; end if;
end
$$;

-- Adds a part line from stock: description, cost and price are copied from the part now,
-- so later catalog changes never move an old line, and the shelf count drops by the quantity.
create function public.add_part_line(target_job uuid, target_part uuid, qty_hundredths integer) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships := private.desk();
  stock public.parts;
  made uuid;
begin
  if qty_hundredths <= 0 or qty_hundredths % 100 <> 0 then
    raise exception 'A part comes in whole units.';
  end if;
  select * into stock from public.parts where id = target_part and shop_id = mine.shop_id for update;
  if stock.id is null then raise exception 'That part was not found.'; end if;
  if stock.on_hand < qty_hundredths / 100 then
    raise exception 'There are only % of that part on the shelf.', stock.on_hand;
  end if;
  made := public.add_line(
    target_job, 'part', stock.name || case when stock.sku <> '' then ' (' || stock.sku || ')' else '' end,
    qty_hundredths, stock.cost_cents, stock.price_cents);
  update public.parts set on_hand = on_hand - qty_hundredths / 100 where id = target_part;
  return made;
end
$$;

revoke execute on function public.rename_me, public.add_part_line from public, anon;
grant execute on function public.rename_me, public.add_part_line to authenticated;
