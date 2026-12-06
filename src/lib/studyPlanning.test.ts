import { describe, expect, it } from 'vitest';
import { blockingDates, calculateStudyCapacity, previewSchedule } from './studyPlanning';

describe('study capacity', () => {
  it('blocks preparation days once when notices overlap', () => {
    const result = blockingDates([
      {event_date:'2026-12-07', category:'exam', status:'active', blocks_study:true, preparation_days:1},
      {event_date:'2026-12-08', category:'event', status:'active', blocks_study:true, preparation_days:1},
    ]);
    expect(result.examDates).toEqual(['2026-12-07']);
    expect(new Set(result.unavailableDates)).toEqual(new Set(['2026-12-06','2026-12-07','2026-12-08']));
  });
  it('counts overlapping Sunday and preparation once, and never overloads silently', () => {
    const result = calculateStudyCapacity({ start: '2026-12-05', end: '2026-12-08', examDates: ['2026-12-07', '2026-12-07'], requiredHours: 13, dailyCapacity: 6 });
    expect(result.days.map(day => day.kind)).toEqual(['study', 'exam-preparation', 'exam', 'study']);
    expect(result.availableDays).toBe(2);
    expect(result.blockedDays).toBe(2);
    expect(result.requiredDailyHours).toBe(6.5);
    expect(result.fits).toBe(false);
  });
  it('handles no available days and rejects invalid dates', () => {
    expect(calculateStudyCapacity({ start: '2026-12-06', end: '2026-12-06', examDates: [], requiredHours: 1, dailyCapacity: 6 }).requiredDailyHours).toBeNull();
    expect(() => calculateStudyCapacity({ start: '2027-02-30', end: '2027-03-01', examDates: [], requiredHours: 1, dailyCapacity: 1 })).toThrow();
    expect(() => calculateStudyCapacity({ start: '2027-01-01', end: '9999-12-31', examDates: [], requiredHours: 1, dailyCapacity: 1 })).toThrow();
  });
});

describe('schedule preview', () => {
  it('preserves history, locked and completed work, and reports work that will not fit', () => {
    const actions = [
      { id: 'past', scheduledDate: '2026-12-04', minutes: 60, status: 'missed', locked: false },
      { id: 'fixed', scheduledDate: '2026-12-08', minutes: 60, status: 'planned', locked: true },
      { id: 'done', scheduledDate: '2026-12-08', minutes: 60, status: 'completed', locked: false },
      { id: 'open', scheduledDate: null, minutes: 60, status: 'planned', locked: false },
      { id: 'large', scheduledDate: null, minutes: 240, status: 'planned', locked: false },
    ];
    const result = previewSchedule({ start: '2026-12-06', end: '2026-12-08', examDates: [], dailyMinutes: 180, actions });
    expect(result.moves).toEqual([{ id: 'open', from: null, to: '2026-12-07', expectedMinutes: 60 }]);
    expect(result.unplaced).toEqual(['large']);
  });
  it('leaves future work outside the preview window untouched and flags work with no duration', () => {
    const actions = [
      { id: 'future', scheduledDate: '2027-01-01', minutes: 60, status: 'planned', locked: false },
      { id: 'unknown', scheduledDate: null, minutes: 0, status: 'planned', locked: false },
    ];
    const args = { start: '2026-12-07', end: '2026-12-08', examDates: [], dailyMinutes: 60, actions };
    expect(previewSchedule(args)).toEqual({ moves: [], unplaced: ['unknown'] });
    expect(() => previewSchedule({ ...args, actions: [actions[0], actions[0]] })).toThrow();
  });
});
