/** Stable, edition-specific chapter identity: split reading blocks must refer to the same chapter. */
export type AcademicChapter = { bookId: string; editionId: string; chapterNumber: string };
export type AcademicProgress = { chapterCompleted: boolean; exercisesCompleted: boolean; revisionCompleted: boolean; notes: string; readingPosition: number | null };
export const chapterKey = (chapter: AcademicChapter): string => JSON.stringify([chapter.bookId, chapter.editionId, chapter.chapterNumber]);

/** Deduplicate chapter references when a book appears in more than one stage. */
export function chapterProgress(chapters: AcademicChapter[], progress: Record<string, AcademicProgress>) {
  const unique = new Set(chapters.map(chapterKey));
  let complete = 0;
  for (const key of unique) if (progress[key]?.chapterCompleted) complete += 1;
  return { complete, total: unique.size, percentage: unique.size ? Math.round(100 * complete / unique.size) : 0 };
}
