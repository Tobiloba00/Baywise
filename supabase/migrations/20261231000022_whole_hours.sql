-- Whole hours read "3 h", not "3. h".
create or replace function public.log_hours(target_order uuid, hours integer, what text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  found_order public.repair_orders := private.can_work(target_order);
  mine public.memberships;
  made uuid;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if hours is null or hours not between 1 and 2400 then raise exception 'Enter the time as hours, for example 1.5.'; end if;
  if char_length(coalesce(what, '')) > 900 then raise exception 'Keep it under 900 characters.'; end if;
  insert into public.work_log (shop_id, order_id, author_id, author_name, kind, body, hours_hundredths)
  values (found_order.shop_id, found_order.id, mine.user_id, mine.name, 'hours',
    rtrim(to_char(hours / 100.0, 'FM9990.99'), '.') || ' h' || case when btrim(coalesce(what, '')) <> '' then ': ' || btrim(what) else '' end,
    hours)
  returning id into made;
  return made;
end
$$;
update public.work_log set body = regexp_replace(body, '^(\d+)\. h', '\1 h') where kind = 'hours' and body ~ '^\d+\. h';
