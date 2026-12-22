import { friendly, notify } from './notify';
import { unrelatedPlanningIds } from './resetPlanning';
import { supabase } from './supabase';
import type { Goal, Reflection, Task } from './types';

function client() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}

async function userId(): Promise<string> {
  const { data, error } = await client().auth.getUser();
  if (error || !data.user) throw new Error('Please sign in again.');
  return data.user.id;
}

function fail(message: string): never {
  notify(friendly(message), 'error');
  throw new Error(message);
}

const clean = (v: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined));

/** Read every row the signed-in user owns (RLS enforces ownership). */
export async function listOwned<T>(table: string): Promise<T[]> {
  if (['goal_steps', 'planning_actions', 'academic_book_progress', 'academic_chapter_progress', 'academic_project_progress'].includes(table)) {
    const rows: T[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await client().from(table).select('*').order('id').range(offset, offset + 499);
      if (error) throw new Error(error.message);
      rows.push(...((data ?? []) as T[]));
      if (!data || data.length < 500) return rows;
    }
  }
  const { data, error } = await client().from(table).select('*');
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

/** Insert or update a row owned by the signed-in user. */
export async function saveOwned(table: string, values: Record<string, unknown>, onConflict?: string) {
  let row: Record<string, unknown>;
  try { row = clean({ ...values, user_id: await userId() }); } catch (e) { return fail(e instanceof Error ? e.message : 'Please sign in again.'); }
  const query = client().from(table);
  const { error } = onConflict || row.id ? await query.upsert(row, onConflict ? { onConflict } : undefined) : await query.insert(row);
  if (error) fail(error.message);
  notify('Saved ✓');
}

/** Change only the given columns of one row (safer than re-saving the whole row). */
export async function updateOwned(table: string, id: string, patch: Record<string, unknown>, quiet = false) {
  const { error } = await client().from(table).update(clean(patch)).eq('id', id);
  if (error) fail(error.message);
  if (!quiet) notify('Saved ✓');
}

/** Save many rows at once without a toast (used by backup import and automatic bills). */
export async function upsertMany(table: string, rows: Record<string, unknown>[], onConflict = 'id', ignoreDuplicates = false): Promise<number> {
  if (!rows.length) return 0;
  const uid = await userId();
  let n = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200).map(r => clean({ ...r, user_id: uid }));
    const { error } = await client().from(table).upsert(chunk, { onConflict, ignoreDuplicates });
    if (error) throw new Error(error.message);
    n += chunk.length;
  }
  return n;
}

/* ---------- tasks ---------- */
export async function getTasks(date: string): Promise<Task[]> {
  const { data, error } = await client().from('tasks').select('*').eq('due_date', date).order('position', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Task[];
}

export async function saveTask(task: Partial<Task> & { title: string }) {
  await saveOwned('tasks', task);
}

export async function removeTask(id: string) {
  const { error } = await client().from('tasks').delete().eq('id', id);
  if (error) fail(error.message);
  notify('Deleted');
}

/* ---------- reflections ---------- */
export async function getReflection(date: string): Promise<Reflection | null> {
  const { data, error } = await client().from('daily_reflections').select('*').eq('entry_date', date).maybeSingle();
  if (error) throw new Error(error.message);
  return (data ?? null) as Reflection | null;
}

export async function saveReflection(r: Partial<Reflection> & { entry_date: string }) {
  await saveOwned('daily_reflections', r, 'user_id,entry_date');
}

/** Remove only the signed-in user's saved day records. */
export async function clearDayHistory() {
  const uid = await userId();
  for (const table of ['daily_reflections', 'schedule_days']) {
    const { error } = await client().from(table).delete().eq('user_id', uid);
    if (error) throw new Error(error.message);
    const { count, error: checkError } = await client().from(table).select('id', { count: 'exact', head: true }).eq('user_id', uid);
    if (checkError || count !== 0) throw new Error(checkError?.message || `Could not clear ${table}.`);
  }
  const prefix = `daymark-schedule-${uid}-`;
  for (const name of Object.keys(localStorage)) {
    if (name.startsWith(prefix)) localStorage.removeItem(name);
  }
  window.dispatchEvent(new Event('daymark-schedule-changed'));
}

/** Permanently clears only the currently signed-in account's Daymark data. */
export async function clearMyData(keepGoals = false) {
  const uid = await userId();
  // Storage is separate from database rows. Traverse the user's folder, including dated image folders.
  async function files(bucket: string, folder: string): Promise<string[]> {
    const result: string[] = [];
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await client().storage.from(bucket).list(folder, { limit: 100, offset });
      if (error) throw new Error(`${bucket}: ${error.message}`);
      for (const item of data ?? []) {
        const path = `${folder}/${item.name}`;
        if (item.id) result.push(path); else result.push(...await files(bucket, path));
      }
      if (!data || data.length < 100) break;
    }
    return result;
  }
  for (const bucket of ['books', 'vision-boards']) {
    const paths = await files(bucket, uid);
    for (let n = 0; n < paths.length; n += 100) {
      const { error } = await client().storage.from(bucket).remove(paths.slice(n, n + 100));
      if (error) throw new Error(`${bucket}: ${error.message}`);
    }
  }
  if (keepGoals) {
    // Protect goal-linked project subtopics and every connected ancestor/descendant
    // before deleting unrelated planning actions (the parent FK cascades deletes).
    const actions: { id: string; parent_id: string | null; goal_id: string | null }[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await client().from('planning_actions').select('id,parent_id,goal_id').eq('user_id', uid).order('id').range(offset, offset + 499);
      if (error) throw new Error(`planning_actions: ${error.message}`);
      actions.push(...(data ?? []));
      if ((data ?? []).length < 500) break;
    }
    const toDelete = unrelatedPlanningIds(actions);
    for (let offset = 0; offset < toDelete.length; offset += 100) {
      const { error } = await client().from('planning_actions').delete().eq('user_id', uid).in('id', toDelete.slice(offset, offset + 100));
      if (error) throw new Error(`planning_actions: ${error.message}`);
    }
  }
  const tables = ['nutrition_meals', 'nutrition_goals', ...(keepGoals ? [] : ['planning_actions']), 'planning_notices', ...(keepGoals ? [] : ['goal_steps']), 'book_notes', 'reading_log', 'expenses', 'recurring_expenses', 'books', 'book_subjects', ...(keepGoals ? [] : ['goals']), 'tasks', 'daily_reflections', 'daily_habits', 'routine_tasks', 'daily_wellness_checks', 'workout_templates', 'meal_templates', 'schedule_days', 'schedule_templates', 'reading_links'];
  for (const table of tables) {
    const { error } = await client().from(table).delete().eq('user_id', uid);
    if (error && (table === 'nutrition_meals' || table === 'nutrition_goals') && ['PGRST205','42P01'].includes(error.code)) continue;
    if (error) throw new Error(`${table}: ${error.message}`);
    const { count, error: checkError } = await client().from(table).select('*', { count: 'exact', head: true }).eq('user_id', uid);
    if (checkError || count !== 0) throw new Error(checkError?.message || `Could not verify ${table}.`);
  }
  for (const name of Object.keys(localStorage)) {
    if (name.includes(uid) && name.startsWith('daymark-')) localStorage.removeItem(name);
    if (name === 'daymark-budget' || name.startsWith('daymark-mood-')) localStorage.removeItem(name);
  }
  window.dispatchEvent(new Event('daymark-schedule-changed'));
}

/* ---------- goals ---------- */
export async function getGoals(): Promise<Goal[]> {
  const { data, error } = await client().from('goals').select('*').order('deadline', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Goal[];
}

export async function saveGoal(goal: Partial<Goal> & { title: string }) {
  await saveOwned('goals', goal);
}

/* ---------- generic helpers used by newer pages ---------- */
export async function listOn<T>(table: string, date: string): Promise<T[]> {
  const { data, error } = await client().from(table).select('*').eq('entry_date', date);
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

export async function listBy<T>(table: string, column: string, value: string): Promise<T[]> {
  const { data, error } = await client().from(table).select('*').eq(column, value);
  if (error) throw new Error(error.message);
  return (data ?? []) as T[];
}

export async function removeOwned(table: string, id: string) {
  const { error } = await client().from(table).delete().eq('id', id);
  if (error) fail(error.message);
  notify('Deleted');
}

/* ---------- private file storage for books ---------- */
const BUCKET = 'books';

export async function uploadBookFile(file: File): Promise<string> {
  const uid = await userId();
  const safe = file.name.replace(/[^\w.\-]+/g, '_');
  const path = `${uid}/${Date.now()}-${safe}`;
  const { error } = await client().storage.from(BUCKET).upload(path, file, { contentType: file.type || undefined, upsert: false });
  if (error) throw new Error(error.message);
  return path;
}

export async function bookFileUrl(path: string): Promise<string> {
  const { data, error } = await client().storage.from(BUCKET).createSignedUrl(path, 60 * 60);
  if (error || !data) throw new Error(error?.message ?? 'Could not open the file.');
  return data.signedUrl;
}

export async function removeBookFile(path: string) {
  const { error } = await client().storage.from(BUCKET).remove([path]);
  if (error) throw new Error(error.message);
}
