import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadAcademicProgress, saveAcademicChapter } from './academicRepository';
import { listOwned, saveOwned, updateOwned } from './api';

vi.mock('./api', () => ({ listOwned: vi.fn(), saveOwned: vi.fn(), updateOwned: vi.fn() }));

describe('academic progress repository', () => {
  beforeEach(() => vi.clearAllMocks());
  it('loads only records for the selected goal', async () => {
    vi.mocked(listOwned).mockImplementation(async table => table === 'academic_book_progress' ? [{ id: 'b', goal_id: 'my-goal', book_key: 'csa' }, { id: 'other', goal_id: 'another-goal', book_key: 'csa' }] as never : []);
    const rows = await loadAcademicProgress('my-goal');
    expect(rows.books.map(row => row.id)).toEqual(['b']);
  });
  it('updates just completion on an existing chapter without replacing its notes', async () => {
    const existing = { id: 'row', goal_id: 'goal', book_key: 'csa', chapter_key: '8', completed: false, exercises_completed: false, revision_completed: false, notes: 'Keep my notes' };
    await saveAcademicChapter('goal', 'csa', '8', existing, { completed: true });
    expect(updateOwned).toHaveBeenCalledWith('academic_chapter_progress', 'row', { completed: true });
    expect(saveOwned).not.toHaveBeenCalled();
  });
});
