import { listOwned, saveOwned } from './api';
import type { AcademicChapterSource } from './academicSources';
import type { AcademicProject } from './academicProjects';
import type { AcademicResource } from './academicResources';

export type BookCustomization = { title: string; author: string; chapters: AcademicChapterSource[]; projects: AcademicProject[]; resources: AcademicResource[] };
export type CustomizationRow = { id: string; goal_id: string; book_key: string; content: BookCustomization };
export async function loadBookCustomizations(goalId: string) {
  return (await listOwned<CustomizationRow>('academic_book_customizations')).filter(row => row.goal_id === goalId);
}
export async function saveBookCustomization(goalId: string, bookKey: string, content: BookCustomization) {
  return saveOwned('academic_book_customizations', {goal_id: goalId, book_key: bookKey, content}, 'user_id,goal_id,book_key');
}
