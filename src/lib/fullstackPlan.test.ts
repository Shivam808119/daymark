import { describe, expect, it } from 'vitest';
import { fullstackPlan, fullstackStages } from './fullstackPlan';

describe('full-stack study plan', () => {
  it('uses consecutive inclusive calendar dates and the requested two-hour study allocation', () => {
    const stages = fullstackStages();
    expect(stages).toHaveLength(7);
    expect(stages.reduce((sum, stage) => sum + stage.days, 0)).toBe(285);
    expect(stages.reduce((sum, stage) => sum + stage.hours, 0)).toBe(570);
    expect(stages[0].start).toBe('2026-12-22');
    expect(stages.at(-1)?.deadline).toBe('2027-10-02');
    for (const stage of stages) {
      const days = (Date.parse(`${stage.deadline}T00:00:00Z`) - Date.parse(`${stage.start}T00:00:00Z`)) / 86400000 + 1;
      expect(days).toBe(stage.days);
    }
    expect(fullstackPlan.map(stage => stage.stage).length).toBe(new Set(fullstackPlan.map(stage => stage.stage)).size);
  });
});
