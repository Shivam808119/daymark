import { describe, expect, it } from 'vitest';
import { requestedHomeSchedule, requiredCompletion } from './studySchedule';
describe('personal study timetable', () => {
  it('uses the requested sessions and non-overlapping breaks', () => {
    expect(requestedHomeSchedule.filter(x => x.kind !== 'break').map(x => [x.starts,x.ends,x.title])).toEqual([
      ['05:00','06:00','Study session 1'], ['10:00','11:40','Study session 2'], ['12:30','14:00','Study session 3'], ['14:15','15:45','Study session 4'], ['16:00','17:30','Study session 5'], ['20:30','22:30','Full-stack development']]);
    for (let i = 1; i < requestedHomeSchedule.length; i++) expect(requestedHomeSchedule[i - 1].ends <= requestedHomeSchedule[i].starts).toBe(true);
  });
  it('excludes breaks from completion', () => {
    const done = requestedHomeSchedule.filter(x => x.kind !== 'break').map(x => x.id);
    expect(requiredCompletion(requestedHomeSchedule, done)).toEqual({ done: 6, total: 6, percent: 100 });
  });
});
