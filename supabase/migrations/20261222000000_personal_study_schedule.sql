-- Owner-specific schedule update. Existing per-day overrides and the college template are retained.
-- Back up the former home template and freeze old unsnapshotted days before updating it.
begin;
alter table public.schedule_days add column if not exists day_blocks jsonb;
create table if not exists public.daymark_schedule_change_backup (
  change_key text not null, user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null, blocks jsonb not null, saved_at timestamptz not null default now(),
  primary key(change_key,user_id,mode)
);
alter table public.daymark_schedule_change_backup enable row level security;
-- This table is intentionally inaccessible to ordinary clients; an owner can restore it through the SQL editor.
do $$
declare owner_id uuid := '5890ff3f-45f5-4b14-9eb5-9e99cf2d7cfc';
begin
  if not exists (select 1 from public.daymark_schedule_change_backup where change_key='study-plan-20261222' and user_id=owner_id and mode='home') then
    if not exists (select 1 from public.schedule_templates where user_id=owner_id and mode='home') then
      raise exception 'Home template not found; refusing to overwrite or guess the existing routine';
    end if;
    insert into public.daymark_schedule_change_backup(change_key,user_id,mode,blocks)
      select 'study-plan-20261222', user_id, mode, blocks from public.schedule_templates where user_id=owner_id and mode='home';
    update public.schedule_days d set day_blocks = case when extract(dow from d.entry_date) in (0,5) then '[]'::jsonb else t.blocks end
      from public.schedule_templates t
      where d.user_id=owner_id and d.mode='home' and (d.entry_date < date '2026-12-22' or (d.entry_date = date '2026-12-22' and cardinality(d.completed) > 0)) and d.day_blocks is null
        and t.user_id=d.user_id and t.mode=d.mode;
    -- Existing custom per-day schedules are untouched. No goal or progress records are modified.
    update public.schedule_templates set blocks = $blocks$[{"id": "home-optional", "starts": "05:00", "ends": "06:00", "time": "05:00–06:00", "title": "Optional revision, research papers or additional learning", "kind": "study", "optional": true, "focus": "optional"}, {"id": "home-academic-1", "starts": "10:00", "ends": "11:40", "time": "10:00–11:40", "title": "Computer science textbook study", "kind": "study", "focus": "academic"}, {"id": "home-break-1", "starts": "11:40", "ends": "12:20", "time": "11:40–12:20", "title": "Break", "kind": "break"}, {"id": "home-academic-2", "starts": "12:20", "ends": "14:00", "time": "12:20–14:00", "title": "Computer science textbook study", "kind": "study", "focus": "academic"}, {"id": "home-break-2", "starts": "14:00", "ends": "14:50", "time": "14:00–14:50", "title": "Break", "kind": "break"}, {"id": "home-academic-3", "starts": "14:50", "ends": "15:30", "time": "14:50–15:30", "title": "Computer science exercises, notes and revision", "kind": "study", "focus": "academic"}, {"id": "home-break-3", "starts": "15:30", "ends": "15:45", "time": "15:30–15:45", "title": "Short break", "kind": "break"}, {"id": "home-transition", "starts": "15:45", "ends": "16:00", "time": "15:45–16:00", "title": "Transition time", "kind": "break"}, {"id": "home-college", "starts": "16:00", "ends": "17:30", "time": "16:00–17:30", "title": "College assignments, practicals and supplementary learning", "kind": "college", "focus": "college"}, {"id": "home-fullstack", "starts": "20:30", "ends": "22:30", "time": "20:30–22:30", "title": "Full-stack development", "kind": "stack", "focus": "fullstack"}]$blocks$::jsonb, updated_at=now()
      where user_id=owner_id and mode='home';
  end if;
end $$;
commit;
