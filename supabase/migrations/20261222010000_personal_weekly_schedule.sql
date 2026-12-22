-- Update only the owner's weekly timetable and CSA priorities; preserve a private backup.
begin;
create table if not exists public.daymark_weekly_schedule_backup (
  change_key text not null, user_id uuid not null references auth.users(id) on delete cascade,
  record_type text not null, record_key text not null, data jsonb not null,
  saved_at timestamptz not null default now(), primary key(change_key,user_id,record_type,record_key)
);
alter table public.daymark_weekly_schedule_backup enable row level security;
do $$
declare owner_id uuid := '5890ff3f-45f5-4b14-9eb5-9e99cf2d7cfc';
begin
  if not exists (select 1 from public.schedule_templates where user_id=owner_id and mode='home') then
    raise exception 'Personal routine not found; no changes made';
  end if;
  insert into public.daymark_weekly_schedule_backup(change_key,user_id,record_type,record_key,data)
    select 'weekly-study-20261222',user_id,'template',mode,to_jsonb(t) from public.schedule_templates t where user_id=owner_id and mode='home'
    on conflict do nothing;
  insert into public.daymark_weekly_schedule_backup(change_key,user_id,record_type,record_key,data)
    select 'weekly-study-20261222',user_id,'day',entry_date::text,to_jsonb(d) from public.schedule_days d
    where user_id=owner_id and exists (select 1 from jsonb_array_elements(coalesce(targets,'[]'::jsonb)) x where x->>'title' ~* '^\s*CSA\M')
    on conflict do nothing;
  update public.schedule_templates set blocks = $blocks$[{"id": "home-study-1", "starts": "05:00", "ends": "06:00", "time": "05:00–06:00", "title": "Study session 1", "kind": "study"}, {"id": "home-study-2", "starts": "10:00", "ends": "11:40", "time": "10:00–11:40", "title": "Study session 2", "kind": "study"}, {"id": "home-break-1", "starts": "11:40", "ends": "12:30", "time": "11:40–12:30", "title": "Break", "kind": "break"}, {"id": "home-study-3", "starts": "12:30", "ends": "14:00", "time": "12:30–14:00", "title": "Study session 3", "kind": "study"}, {"id": "home-break-2", "starts": "14:00", "ends": "14:15", "time": "14:00–14:15", "title": "Short break", "kind": "break"}, {"id": "home-study-4", "starts": "14:15", "ends": "15:45", "time": "14:15–15:45", "title": "Study session 4", "kind": "study"}, {"id": "home-break-3", "starts": "15:45", "ends": "16:00", "time": "15:45–16:00", "title": "Short break", "kind": "break"}, {"id": "home-study-5", "starts": "16:00", "ends": "17:30", "time": "16:00–17:30", "title": "Study session 5", "kind": "study"}, {"id": "home-fullstack", "starts": "20:30", "ends": "22:30", "time": "20:30–22:30", "title": "Full-stack development", "kind": "stack", "focus": "fullstack"}]$blocks$::jsonb, updated_at=now()
    where user_id=owner_id and mode='home';
  update public.schedule_days d set targets = coalesce((select jsonb_agg(x.item order by x.ord)
    from jsonb_array_elements(coalesce(d.targets,'[]'::jsonb)) with ordinality x(item,ord)
    where coalesce(x.item->>'title','') !~* '^\s*CSA\M'), '[]'::jsonb)
    where d.user_id=owner_id and exists (select 1 from jsonb_array_elements(coalesce(d.targets,'[]'::jsonb)) x where x->>'title' ~* '^\s*CSA\M');
  -- Restore the two daily habits on present/future dates without duplicating existing entries.
  update public.schedule_days d set targets = d.targets ||
    case when not exists (select 1 from jsonb_array_elements(d.targets) x where lower(trim(x->>'title'))=lower('Record yourself · English practice')) then '[{"title":"Record yourself · English practice","done":false}]'::jsonb else '[]'::jsonb end ||
    case when not exists (select 1 from jsonb_array_elements(d.targets) x where lower(trim(x->>'title'))=lower('Workout or movement')) then '[{"title":"Workout or movement","done":false}]'::jsonb else '[]'::jsonb end
    where d.user_id=owner_id and d.entry_date >= date '2026-12-22' and jsonb_array_length(d.targets) <= 2;
end $$;
commit;
