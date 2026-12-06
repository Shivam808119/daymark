-- Additive, per-account planning storage. Existing records are left untouched.
create table if not exists public.planning_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  description text not null default '',
  category text not null default 'event',
  event_date date not null,
  event_time time,
  preparation_days integer not null default 0 check (preparation_days between 0 and 365),
  blocks_study boolean not null default false,
  status text not null default 'active' check (status in ('active','completed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists planning_notices_user_date on public.planning_notices(user_id, event_date);
alter table public.planning_notices enable row level security;
drop policy if exists planning_notices_owner on public.planning_notices;
create policy planning_notices_owner on public.planning_notices
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.planning_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid references public.goals(id) on delete cascade,
  parent_id uuid,
  title text not null check (length(trim(title)) between 1 and 200),
  description text not null default '',
  scheduled_date date,
  deadline date,
  estimated_minutes integer check (estimated_minutes >= 0),
  actual_minutes integer check (actual_minutes >= 0),
  status text not null default 'planned' check (status in ('planned','in_progress','partial','completed','postponed','missed')),
  locked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (parent_id, user_id) references public.planning_actions(id, user_id) on delete cascade
);
create index if not exists planning_actions_user_date on public.planning_actions(user_id, scheduled_date);
alter table public.planning_actions enable row level security;
drop policy if exists planning_actions_owner on public.planning_actions;
create policy planning_actions_owner on public.planning_actions
  for all to authenticated using (auth.uid() = user_id) with check (
    auth.uid() = user_id
    and (goal_id is null or exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid()))
  );

-- Apply a reviewed proposal atomically, rejecting changes made since preview.
create or replace function public.apply_planning_proposal(proposal jsonb, today_local date)
returns void language plpgsql security invoker set search_path = public as $$
declare item jsonb; current_action public.planning_actions%rowtype;
begin
  if auth.uid() is null or proposal is null or jsonb_typeof(proposal) is distinct from 'array' or jsonb_array_length(proposal) > 500 then
    raise exception 'Invalid planning proposal';
  end if;
  if today_local is null or today_local < current_date - 1 or today_local > current_date + 1 then
    raise exception 'Invalid current date';
  end if;
  for item in select * from jsonb_array_elements(proposal) loop
    if jsonb_typeof(item) is distinct from 'object' or item->>'id' is null or item->>'to' is null or item->>'expectedMinutes' is null or not (item ? 'from') then
      raise exception 'Invalid planning proposal item';
    end if;
    select * into current_action from public.planning_actions
      where id = (item->>'id')::uuid and user_id = auth.uid() for update;
    if not found or current_action.locked or current_action.status = 'completed'
       or current_action.scheduled_date is distinct from nullif(item->>'from', '')::date
       or current_action.estimated_minutes is distinct from (item->>'expectedMinutes')::integer
       or current_action.scheduled_date < today_local
       or (item->>'to')::date < today_local
       or extract(dow from (item->>'to')::date) = 0
       or exists (select 1 from public.planning_notices n where n.user_id = auth.uid()
         and n.status = 'active' and (n.category = 'exam' or n.blocks_study)
         and (item->>'to')::date between n.event_date - (case when n.category = 'exam' then greatest(1, n.preparation_days) else n.preparation_days end) and n.event_date) then
      raise exception 'Plan changed since preview. Please preview it again.';
    end if;
    update public.planning_actions set scheduled_date = (item->>'to')::date, updated_at = now()
      where id = current_action.id and user_id = auth.uid();
  end loop;
end;
$$;
revoke all on function public.apply_planning_proposal(jsonb, date) from public;
grant execute on function public.apply_planning_proposal(jsonb, date) to authenticated;
