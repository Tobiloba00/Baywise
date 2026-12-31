-- "What does this mean?" on the customer link: a short plain-English explanation of one job, written by AI on
-- the server. Only the job title and the technician's note are sent. Off when the owner switches it off, and
-- the app shows no button at all without an ANTHROPIC_API_KEY.

create table public.ai_settings (
  shop_id uuid primary key references public.shops (id) on delete cascade,
  explainer boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.ai_settings enable row level security;
create policy ai_settings_read on public.ai_settings for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));

-- One answer per job and wording, kept so a link opened twice does not ask twice.
create table public.explanations (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  job_id uuid not null,
  source_hash text not null check (source_hash ~ '^[0-9a-f]{64}$'),
  body text not null check (char_length(body) between 1 and 1200),
  urgency text not null check (urgency in ('now', 'soon', 'can_wait')),
  model text not null check (char_length(model) <= 60),
  created_at timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, job_id, source_hash),
  constraint explanations_job_fkey foreign key (shop_id, job_id) references public.jobs (shop_id, id) on delete cascade
);
alter table public.explanations enable row level security;
create policy explanations_read on public.explanations for select to authenticated
  using (private.role_in(shop_id) in ('owner', 'service_writer'));

-- Every request to write a new answer, for the limits: 10 a day per link, 200 a day per shop.
create table public.explain_requests (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  link_id uuid not null,
  job_id uuid not null,
  at timestamptz not null default now(),
  unique (shop_id, id),
  constraint explain_requests_link_fkey foreign key (shop_id, link_id) references public.approval_links (shop_id, id) on delete cascade
);
create index explain_requests_by_link on public.explain_requests (shop_id, link_id, at);
create index explain_requests_by_shop on public.explain_requests (shop_id, at);
alter table public.explain_requests enable row level security;
create policy explain_requests_read on public.explain_requests for select to authenticated
  using (private.role_in(shop_id) = 'owner');

revoke all on public.ai_settings, public.explanations, public.explain_requests from anon, authenticated;
grant select on public.ai_settings, public.explanations, public.explain_requests to authenticated;
-- The server writes answers with its own key, after the link was checked.
grant select, insert on public.explanations to service_role;

insert into public.ai_settings (shop_id) select id from public.shops on conflict do nothing;
create function private.new_shop_ai() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.ai_settings (shop_id) values (new.id) on conflict do nothing;
  return new;
end
$$;
create trigger shops_default_ai after insert on public.shops for each row execute function private.new_shop_ai();

create function public.set_explainer(on_or_off boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  mine public.memberships;
begin
  select * into mine from public.memberships where user_id = auth.uid();
  if mine.role is distinct from 'owner' then raise exception 'Only an owner can change this.'; end if;
  insert into public.ai_settings (shop_id, explainer, updated_at) values (mine.shop_id, coalesce(on_or_off, false), now())
  on conflict (shop_id) do update set explainer = excluded.explainer, updated_at = now();
end
$$;

-- Whether this link may show the button at all.
create function public.customer_explainer_on(link_token text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select s.explainer from public.approval_links a join public.ai_settings s on s.shop_id = a.shop_id
    where a.token_hash = sha256(convert_to(coalesce(link_token, ''), 'UTF8')) and a.revoked_at is null and a.expires_at > now()
  ), false)
$$;

-- What the server needs to explain one job on this link: the title and note only, a cached answer if there is
-- one, and whether a new answer may be written (which then counts against the limits).
create function public.customer_explain(link_token text, target_job uuid, wording_hash text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  link public.approval_links;
  job public.jobs;
  cached public.explanations;
begin
  select * into link from public.approval_links
  where token_hash = sha256(convert_to(coalesce(link_token, ''), 'UTF8')) and revoked_at is null and expires_at > now();
  if link.id is null then return null; end if;
  if not coalesce((select explainer from public.ai_settings where shop_id = link.shop_id), false) then return jsonb_build_object('enabled', false); end if;
  select * into job from public.jobs j where j.id = target_job and j.shop_id = link.shop_id and j.order_id = link.order_id;
  if job.id is null then return null; end if;
  if coalesce(wording_hash, '') !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('enabled', true, 'title', job.title, 'note', job.note);
  end if;
  select * into cached from public.explanations e where e.shop_id = link.shop_id and e.job_id = job.id and e.source_hash = wording_hash;
  if cached.id is not null then
    return jsonb_build_object('enabled', true, 'title', job.title, 'note', job.note, 'cached', jsonb_build_object('body', cached.body, 'urgency', cached.urgency));
  end if;
  if (select count(*) from public.explain_requests where shop_id = link.shop_id and link_id = link.id and at > now() - interval '1 day') >= 10
    or (select count(*) from public.explain_requests where shop_id = link.shop_id and at > now() - interval '1 day') >= 200 then
    return jsonb_build_object('enabled', true, 'title', job.title, 'note', job.note, 'allowed', false);
  end if;
  insert into public.explain_requests (shop_id, link_id, job_id) values (link.shop_id, link.id, job.id);
  return jsonb_build_object('enabled', true, 'title', job.title, 'note', job.note, 'allowed', true);
end
$$;

revoke execute on function public.set_explainer(boolean), public.customer_explainer_on(text), public.customer_explain(text, uuid, text) from public;
grant execute on function public.set_explainer(boolean) to authenticated;
grant execute on function public.customer_explainer_on(text), public.customer_explain(text, uuid, text) to anon, authenticated;
