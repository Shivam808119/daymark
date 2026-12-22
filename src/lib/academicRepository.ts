import { listOwned, saveOwned, updateOwned } from './api';

type OwnedRow = { id: string; goal_id: string; book_key: string };
export type BookProgressRow = OwnedRow & { pages_read: number; notes: string };
export type ChapterProgressRow = OwnedRow & { chapter_key: string; completed: boolean; exercises_completed: boolean; revision_completed: boolean; notes: string };
export type ProjectProgressRow = OwnedRow & { project_key: string; completed: boolean; notes: string };
export type AcademicRows = { books: BookProgressRow[]; chapters: ChapterProgressRow[]; projects: ProjectProgressRow[] };

/** Existing goal milestones are deliberately not modified or imported automatically. */
export async function loadAcademicProgress(goalId: string): Promise<AcademicRows> {
  const [books, chapters, projects] = await Promise.all([
    listOwned<BookProgressRow>('academic_book_progress'),
    listOwned<ChapterProgressRow>('academic_chapter_progress'),
    listOwned<ProjectProgressRow>('academic_project_progress'),
  ]);
  return { books: books.filter(row => row.goal_id === goalId), chapters: chapters.filter(row => row.goal_id === goalId), projects: projects.filter(row => row.goal_id === goalId) };
}

/** Update only the requested fields so a completion change cannot erase notes. */
export async function saveAcademicBook(goalId: string, bookKey: string, existing: BookProgressRow | undefined, patch: Partial<Pick<BookProgressRow, 'pages_read' | 'notes'>>) {
  if (existing) return updateOwned('academic_book_progress', existing.id, patch);
  return saveOwned('academic_book_progress', { goal_id: goalId, book_key: bookKey, ...patch });
}
export async function saveAcademicChapter(goalId: string, bookKey: string, chapterKey: string, existing: ChapterProgressRow | undefined, patch: Partial<Pick<ChapterProgressRow, 'completed' | 'exercises_completed' | 'revision_completed' | 'notes'>>) {
  if (existing) return updateOwned('academic_chapter_progress', existing.id, patch);
  return saveOwned('academic_chapter_progress', { goal_id: goalId, book_key: bookKey, chapter_key: chapterKey, ...patch });
}
export async function saveAcademicProject(goalId: string, bookKey: string, projectKey: string, existing: ProjectProgressRow | undefined, patch: Partial<Pick<ProjectProgressRow, 'completed' | 'notes'>>) {
  if (existing) return updateOwned('academic_project_progress', existing.id, patch);
  return saveOwned('academic_project_progress', { goal_id: goalId, book_key: bookKey, project_key: projectKey, ...patch });
}
