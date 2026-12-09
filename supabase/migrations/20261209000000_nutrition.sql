-- Personal nutrition records and effective-dated goals. No existing tables are changed.
create table public.nutrition_meals (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 entry_date date not null, eaten_at timestamptz not null default now(), description text not null check (char_length(trim(description)) between 1 and 1000),
 meal_type text not null check (meal_type in ('Breakfast','Lunch','Evening Snack','Dinner','Other')),
 calories numeric(8,1) not null check (calories between 0 and 50000), protein numeric(8,1) not null check (protein between 0 and 5000), created_at timestamptz not null default now()
);
create index on public.nutrition_meals(user_id, entry_date, eaten_at);
create table public.nutrition_goals (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 effective_date date not null, calories numeric(8,1) not null check (calories > 0 and calories <= 50000), protein numeric(8,1) not null check (protein > 0 and protein <= 5000),
 unique(user_id,effective_date)
);
alter table public.nutrition_meals enable row level security;
alter table public.nutrition_goals enable row level security;
create policy nutrition_meals_own on public.nutrition_meals for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
create policy nutrition_goals_own on public.nutrition_goals for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
-- Limit calls before contacting Gemini; this is separate from provider billing controls.
create table public.nutrition_ai_usage (user_id uuid not null references auth.users(id) on delete cascade, usage_date date not null, calls integer not null default 0, primary key(user_id,usage_date));
alter table public.nutrition_ai_usage enable row level security;
create function public.reserve_nutrition_analysis() returns boolean language plpgsql security definer set search_path=public as $$
declare n integer; begin
 if auth.uid() is null then raise exception 'Not authenticated'; end if;
 insert into public.nutrition_ai_usage(user_id,usage_date,calls) values(auth.uid(),current_date,1)
 on conflict(user_id,usage_date) do update set calls=nutrition_ai_usage.calls+1 where nutrition_ai_usage.calls < 20 returning calls into n;
 return n is not null;
end $$;
revoke all on function public.reserve_nutrition_analysis() from public, anon;
grant execute on function public.reserve_nutrition_analysis() to authenticated;
