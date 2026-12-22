-- Additive storage for the academic roadmap; existing milestones remain intact.
-- A book has one row per goal even when its reading is split across stages.
create table if not exists public.academic_book_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id uuid not null references public.goals(id) on delete cascade,
  book_key text not null check (length(book_key) between 1 and 100),
  pages_read integer not null default 0 check (pages_read >= 0),
  notes text not null default '',
  updated_at timestamptz not null default now(),
  unique (user_id, goal_id, book_key)
);

create table if not exists public.academic_chapter_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id uuid not null references public.goals(id) on delete cascade,
  book_key text not null check (length(book_key) between 1 and 100),
  chapter_key text not null check (length(chapter_key) between 1 and 100),
  completed boolean not null default false,
  exercises_completed boolean not null default false,
  revision_completed boolean not null default false,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  unique (user_id, goal_id, book_key, chapter_key)
);

create table if not exists public.academic_project_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_id uuid not null references public.goals(id) on delete cascade,
  book_key text not null check (length(book_key) between 1 and 100),
  project_key text not null check (length(project_key) between 1 and 100),
  completed boolean not null default false,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  unique (user_id, goal_id, book_key, project_key)
);

-- Both the row and its goal must belong to the authenticated user.
do $$
declare table_name text;
begin
  foreach table_name in array array['academic_book_progress', 'academic_chapter_progress', 'academic_project_progress'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('drop policy if exists academic_owner on public.%I', table_name);
    execute format(
      'create policy academic_owner on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid()))',
      table_name
    );
  end loop;
end $$;
