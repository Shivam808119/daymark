-- Per-user, per-book customizations; progress remains in the existing tables.
create table if not exists public.academic_book_customizations (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 goal_id uuid not null references public.goals(id) on delete cascade,
 book_key text not null check (length(book_key) between 1 and 100),
 content jsonb not null default '{}'::jsonb,
 unique (user_id, goal_id, book_key)
);
alter table public.academic_book_customizations enable row level security;
create policy academic_customization_owner on public.academic_book_customizations for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid() and exists (select 1 from public.goals g where g.id = goal_id and g.user_id = auth.uid()));
