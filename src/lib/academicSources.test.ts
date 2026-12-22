import { describe, expect, it } from 'vitest';
import { academicBooks } from './academicBookPlan';
import { academicSources } from './academicSources';

describe('verified chapter catalogues', () => {
  it('uses unique chapter numbers and links each verified catalogue to a known book', () => {
    expect(new Set(academicSources.map(source => source.bookId))).toEqual(new Set(academicBooks.map(book => book.id)));
    expect(academicSources).toHaveLength(academicBooks.length);
    for (const source of academicSources) {
      expect(academicBooks.some(book => book.id === source.bookId)).toBe(true);
      expect(new URL(source.contentsUrl).protocol).toBe('https:');
      expect(new Set(source.chapters.map(chapter => chapter.number)).size).toBe(source.chapters.length);
      expect(source.chapters.every(chapter => chapter.title.trim() && chapter.number.trim())).toBe(true);
    }
  });
});
