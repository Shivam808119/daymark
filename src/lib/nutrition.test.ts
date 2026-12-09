// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { dayNutrition, type NutritionData } from './nutrition';
const data: NutritionData = { goals: [
  {id:'a',effective_date:'2026-12-01',calories:2000,protein:100},
  {id:'b',effective_date:'2026-12-10',calories:2200,protein:120},
], meals: [
  {id:'1',entry_date:'2026-12-09',eaten_at:'2026-12-09T08:00:00Z',description:'Breakfast',meal_type:'Breakfast',calories:400,protein:20},
  {id:'2',entry_date:'2026-12-09',eaten_at:'2026-12-09T12:00:00Z',description:'Lunch',meal_type:'Lunch',calories:600,protein:30},
  {id:'3',entry_date:'2026-12-10',eaten_at:'2026-12-10T08:00:00Z',description:'Water',meal_type:'Other',calories:0,protein:0},
] };
describe('nutrition totals',()=>{
 it('sums only the selected day and uses the goal effective on that date',()=>{const d=dayNutrition(data,'2026-12-09'); expect(d.calories).toBe(1000);expect(d.protein).toBe(50);expect(d.goal?.calories).toBe(2000);});
 it('preserves historical goals and distinguishes no meals from a recorded zero',()=>{ expect(dayNutrition(data,'2026-12-10').meals).toHaveLength(1);expect(dayNutrition(data,'2026-12-10').calories).toBe(0);expect(dayNutrition(data,'2026-12-10').goal?.protein).toBe(120);expect(dayNutrition(data,'2026-12-11').meals).toHaveLength(0);expect(dayNutrition(data,'2026-11-30').goal).toBeNull(); });
});
