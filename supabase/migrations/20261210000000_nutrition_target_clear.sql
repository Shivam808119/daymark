-- A zero target marks removal from its effective date, preserving earlier history.
alter table public.nutrition_goals drop constraint if exists nutrition_goals_calories_check;
alter table public.nutrition_goals drop constraint if exists nutrition_goals_protein_check;
alter table public.nutrition_goals add constraint nutrition_goals_calories_check check (calories between 0 and 50000);
alter table public.nutrition_goals add constraint nutrition_goals_protein_check check (protein between 0 and 5000);
alter table public.nutrition_goals add constraint nutrition_goals_pair_check check ((calories = 0 and protein = 0) or (calories > 0 and protein > 0));
