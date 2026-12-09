// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import type { NutritionData, Meal } from './lib/nutrition';
vi.mock('./lib/nutrition', () => ({
  loadNutrition: vi.fn(async () => ({ meals: [{ id:'a', entry_date:'2026-12-09', eaten_at:'2026-12-09T09:00:00Z', description:'Eggs', meal_type:'Breakfast', calories:150, protein:12 }], goals:[{ id:'g', effective_date:'2026-12-01', calories:2000, protein:100 }] })),
  dayNutrition: (data: NutritionData, date: string) => { const meals=data.meals.filter((x: Meal)=>x.entry_date===date); return { meals, calories:meals.reduce((n:number,x:Meal)=>n+x.calories,0), protein:meals.reduce((n:number,x:Meal)=>n+x.protein,0), goal:data.goals[0] }; },
  saveMeal: vi.fn(), saveNutritionGoal: vi.fn(), deleteMeal: vi.fn(),
}));
import { NutritionDaily, NutritionWeekly } from './Nutrition';
let container: HTMLDivElement;
afterEach(()=>container?.remove());
it('displays actual day totals and nutrition goal status in the reflection', async()=>{
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container=document.createElement('div');document.body.appendChild(container);const root=createRoot(container);
  await act(async()=>{root.render(<NutritionDaily date="2026-12-09"/>);});
  expect(container.textContent).toContain('150');expect(container.textContent).toContain('12');expect(container.textContent).toContain('goal in progress');
  await act(async()=>root.unmount());
});
it('marks missing weekly days and uses recorded days for averages', async()=>{
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container=document.createElement('div');document.body.appendChild(container);const root=createRoot(container);
  await act(async()=>{root.render(<NutritionWeekly start="2026-12-07"/>);});
  expect(container.textContent).toContain('1 of 7 days recorded');expect(container.textContent).toContain('No meals recorded');expect(container.textContent).toContain('150');
  await act(async()=>root.unmount());
});
