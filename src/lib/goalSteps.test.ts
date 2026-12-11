import { describe, it, expect } from 'vitest';
import { dedupeGoalSteps, matchingGoalSteps } from './goalSteps';
import type { GoalStep } from './types';
const row=(id:string,title:string,done=false,goal_id='g'):GoalStep=>({id,goal_id,title,done});
describe('optional topic duplicates',()=>{
 it('combines alternate optional labels without losing completed state',()=>{
  const items=[row('old','Frontend Development|Bootstrap (Optional)'),row('new','Frontend Development|Bootstrap — Optional',true)];
  expect(dedupeGoalSteps(items)).toEqual([{...items[0],done:true}]);
  expect(items[0].done).toBe(false);
  expect(matchingGoalSteps(items[0],items)).toHaveLength(2);
 });
 it('does not combine different stages, goals, or unrelated topics',()=>{
  const items=[row('1','A|SASS (Optional)'),row('2','B|SASS — Optional'),row('3','A|SASS — Optional',false,'other'),row('4','A|JavaScript'),row('5','A|JavaScript')];
  expect(dedupeGoalSteps(items)).toHaveLength(5);
 });
});
