import { describe, expect, it } from 'vitest';
import { summarizeActions, type PlanningActionRecord } from './planningRecords';

const action = (overrides: Partial<PlanningActionRecord>): PlanningActionRecord => ({ id: 'a', title: 'Study', goal_id: null, parent_id: null, scheduled_date: '2026-12-06', estimated_minutes: null, actual_minutes: null, status: 'planned', ...overrides });
describe('planning action summaries', () => {
  it('distinguishes reported time from estimated time and counts incomplete work', () => {
    const summary = summarizeActions([action({ estimated_minutes: 60, actual_minutes: 25, status: 'partial' }), action({ id: 'b', estimated_minutes: 40, status: 'completed' })]);
    expect(summary).toEqual({ total: 2, completed: 1, unfinished: 1, estimatedMinutes: 100, actualMinutes: 25, hasActualMinutes: true });
  });
  it('does not claim actual time has been reported when none was recorded', () => {
    expect(summarizeActions([action({ estimated_minutes: 60 })]).hasActualMinutes).toBe(false);
  });
});
