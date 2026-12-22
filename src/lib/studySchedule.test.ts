import { describe, expect, it } from 'vitest';
import { minutesBetween, requestedHomeSchedule, requiredCompletion } from './studySchedule';

describe('home study schedule', () => {
  it('contains the requested non-overlapping focus windows and totals', () => {
    for (let i = 1; i < requestedHomeSchedule.length; i++) expect(requestedHomeSchedule[i - 1].ends <= requestedHomeSchedule[i].starts).toBe(true);
    const total = (focus: string) => requestedHomeSchedule.filter(block => block.focus === focus).reduce((sum, block) => sum + minutesBetween(block.starts, block.ends), 0);
    expect([total('academic'), total('fullstack'), total('college'), total('optional')]).toEqual([240, 120, 90, 60]);
  });
  it('does not penalize an unchecked optional session or breaks', () => {
    const completed = requestedHomeSchedule.filter(block => block.kind !== 'break' && !block.optional).map(block => block.id);
    expect(requiredCompletion(requestedHomeSchedule, completed)).toEqual({ done: 5, total: 5, percent: 100 });
    expect(requiredCompletion(requestedHomeSchedule, [...completed, 'home-optional']).percent).toBe(100);
  });
});
