-- A job with no lines is a draft and does not hold the order back.
create or replace function private.settle_order(target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
    select 1 from public.jobs j
    where j.order_id = target and j.approval = 'pending'
      and exists (select 1 from public.line_items l where l.job_id = j.id)
  ) then return; end if;
  if not exists (select 1 from public.jobs where order_id = target and approval = 'approved') then return; end if;
  update public.repair_orders set stage = 'approved' where id = target and stage in ('estimate', 'approval');
end
$$;
