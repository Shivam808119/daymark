import { describe, expect, it } from 'vitest';
import { academicBooks, academicStages, academicStudyRules, scheduledAcademicBlocks } from './academicBookPlan';

describe('academic book plan', () => {
  it('contains 22 unique books and 25 chronological reading blocks', () => {
    const ids = new Set(academicBooks.map(book => book.id));
    const blocks = academicStages.flatMap(stage => stage.blocks);
    expect(academicBooks).toHaveLength(22);
    expect(ids.size).toBe(22);
    expect(blocks).toHaveLength(25);
    expect(blocks.every(block => ids.has(block.bookId) && block.pages > 0)).toBe(true);
    expect(blocks.map(block => block.deadline)).toEqual([...blocks.map(block => block.deadline)].sort());
    expect(blocks.at(-1)?.deadline).toBe(academicStudyRules.targetDate);
    expect(blocks.filter(block => block.bookId === 'clrs')).toHaveLength(3);
    expect(blocks.filter(block => block.bookId === 'csapp')).toHaveLength(2);
    expect(blocks.reduce((total, block) => total + block.pages, 0)).toBe(15676);
    const scheduled = scheduledAcademicBlocks();
    expect(scheduled[0].start).toBe('2026-12-22');
    expect(scheduled[1].start).toBe('2027-01-11');
    expect(scheduled.at(-1)?.start).toBe('2028-11-24');
  });
});
