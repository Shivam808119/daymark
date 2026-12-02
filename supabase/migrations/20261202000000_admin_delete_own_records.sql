create or replace function public.daymark_admin_delete_record(p_user uuid, p_table text, p_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare changed integer;
begin
  perform public.daymark_admin_assert();
  if p_table not in ('tasks','daily_reflections','goals','goal_steps','books','book_subjects','book_notes','book_sections','expenses','recurring_expenses','reading_log','reading_links','schedule_days','schedule_templates','daily_habits','habits','routine_tasks','weekly_reviews','weekly_milestones','workout_templates','workout_plans','meal_templates','meal_plans','daily_wellness_checks') then
    raise exception 'Unsupported table' using errcode = '22023';
  end if;
  if p_table in ('books', 'schedule_days') then raise exception 'Manage file-backed records in the normal app' using errcode = '42501'; end if;
  execute format('delete from public.%I where user_id = $1 and id = $2', p_table) using p_user, p_id;
  get diagnostics changed = row_count;
  insert into public.daymark_admin_audit(actor, action, target_user, target_table, target_record) values ((select auth.uid()), 'delete_record', p_user, p_table, p_id);
  return changed = 1;
end $$;
revoke all on function public.daymark_admin_delete_record(uuid,text,uuid) from public, anon;
grant execute on function public.daymark_admin_delete_record(uuid,text,uuid) to authenticated;

