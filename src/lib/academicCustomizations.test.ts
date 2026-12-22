import {beforeEach, describe, expect, it, vi} from 'vitest';
import {listOwned, saveOwned} from './api';
import {loadBookCustomizations, saveBookCustomization} from './academicCustomizations';
vi.mock('./api', () => ({listOwned:vi.fn(),saveOwned:vi.fn()}));
describe('book customizations', () => {
 beforeEach(() => vi.clearAllMocks());
 it('returns only edits for the requested goal', async () => {vi.mocked(listOwned).mockResolvedValue([{goal_id:'a'},{goal_id:'b'}]); expect(await loadBookCustomizations('a')).toEqual([{goal_id:'a'}]);});
 it('upserts book content without touching progress records', async () => {const value={title:'Book',author:'Author',chapters:[],projects:[],resources:[]}; await saveBookCustomization('goal','csa',value); expect(saveOwned).toHaveBeenCalledWith('academic_book_customizations',{goal_id:'goal',book_key:'csa',content:value},'user_id,goal_id,book_key');});
});
