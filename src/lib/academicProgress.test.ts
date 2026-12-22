import { describe, expect, it } from 'vitest';
import { chapterKey, chapterProgress } from './academicProgress';

describe('academic chapter progress', () => {
  it('counts a chapter once when its book spans stages and keeps editions separate', () => {
    const chapter = { bookId: 'clrs', editionId: '4', chapterNumber: '1' };
    const otherEdition = { ...chapter, editionId: '3' };
    const completed = { chapterCompleted: true, exercisesCompleted: false, revisionCompleted: false, notes: 'Keep this note', readingPosition: 15 };
    expect(chapterProgress([chapter, chapter, otherEdition], { [chapterKey(chapter)]: completed })).toEqual({ complete: 1, total: 2, percentage: 50 });
    expect(chapterProgress([], {})).toEqual({ complete: 0, total: 0, percentage: 0 });
  });
});
