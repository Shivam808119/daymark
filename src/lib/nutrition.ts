import { supabase } from './supabase';
import { isoToday } from './planning';
export type FoodItem = { name: string; calories: number; protein: number };
export type Meal = { items?: FoodItem[] | null; id: string; entry_date: string; eaten_at: string; description: string; meal_type: string; calories: number; protein: number };
export type NutritionGoal = { id: string; effective_date: string; calories: number; protein: number };
export type NutritionData = { meals: Meal[]; goals: NutritionGoal[] };
export async function loadNutrition(): Promise<NutritionData> {
  if (!supabase) throw new Error('Please sign in.');
  async function allRows<T>(table: string, column: string): Promise<T[]> {
    const rows: T[] = [];
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase!.from(table).select('*').order(column).order('id').range(offset, offset + 499);
      if (error) throw error;
      rows.push(...(data ?? []) as T[]);
      if (!data || data.length < 500) return rows;
    }
  }
  const [meals, goals] = await Promise.all([allRows<Meal>('nutrition_meals','eaten_at'), allRows<NutritionGoal>('nutrition_goals','effective_date')]);
  return { meals, goals };
}
export function dayNutrition(data: NutritionData, date: string) {
  const meals = data.meals.filter(m => m.entry_date === date);
  const goal = data.goals.filter(g => g.effective_date <= date).sort((a,b) => b.effective_date.localeCompare(a.effective_date))[0] ?? null;
  return { meals, goal: goal && Number(goal.calories) > 0 && Number(goal.protein) > 0 ? goal : null, calories: meals.reduce((n,m) => n + Number(m.calories),0), protein: meals.reduce((n,m) => n + Number(m.protein),0) };
}
export async function currentUserId() { const { data, error } = await supabase!.auth.getUser(); if (error || !data.user) throw new Error('Please sign in again.'); return data.user.id; }
export async function saveNutritionGoal(calories: number, protein: number) {
  const { error } = await supabase!.from('nutrition_goals').upsert({ user_id: await currentUserId(), effective_date: isoToday(), calories, protein }, { onConflict: 'user_id,effective_date' }); if (error) throw error;
  window.dispatchEvent(new Event('daymark-nutrition-changed'));
}
export async function clearNutritionGoal() {
  const { error } = await supabase!.from('nutrition_goals').upsert({ user_id: await currentUserId(), effective_date: isoToday(), calories: 0, protein: 0 }, { onConflict: 'user_id,effective_date' });
  if (error) throw error;
  window.dispatchEvent(new Event('daymark-nutrition-changed'));
}
export async function saveMeal(meal: Omit<Meal, 'id'>, id?: string) {
  const uid = await currentUserId();
  const request = id ? supabase!.from('nutrition_meals').update(meal).eq('id',id).eq('user_id',uid) : supabase!.from('nutrition_meals').insert({ ...meal, user_id: uid });
  const { error } = await request; if (error) throw error; window.dispatchEvent(new Event('daymark-nutrition-changed'));
}
export async function deleteMeal(id: string) { const { error } = await supabase!.from('nutrition_meals').delete().eq('id',id).eq('user_id',await currentUserId()); if (error) throw error; window.dispatchEvent(new Event('daymark-nutrition-changed')); }
