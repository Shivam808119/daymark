// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { Books } from './Books';
const api = vi.hoisted(() => ({ update: vi.fn(async () => {}), upload: vi.fn(async () => 'user/book.pdf'), list: vi.fn(async (table: string) => table === 'books' ? [{id:'book-1', title:'Existing book', author:'Author', subject_id:null, status:'want_to_read', pages_read:0, total_pages:null, file_path:null}] : []) }));
vi.mock('./lib/api', () => ({listOwned: api.list, updateOwned: api.update, uploadBookFile: api.upload, bookFileUrl: vi.fn(), removeBookFile: vi.fn(), removeOwned: vi.fn(), saveOwned: vi.fn(), upsertMany: vi.fn()}));
(globalThis as Record<string,unknown>).IS_REACT_ACT_ENVIRONMENT = true;
describe('book editing', () => {
 it('opens an existing book for editing and saves its details without requiring a file', async () => {
  const host=document.createElement('div'); document.body.appendChild(host); const root=createRoot(host);
  await act(async()=>{ root.render(<Books/>); });
  const menu=host.querySelector<HTMLButtonElement>('button[aria-label="Book options for Existing book"]'); expect(menu).not.toBeNull();
  expect(host.querySelector('button[aria-label="Edit Existing book"]')).toBeNull();
  await act(async()=>{menu!.click();});
  const button=host.querySelector<HTMLButtonElement>('button[aria-label="Edit Existing book"]'); expect(button).not.toBeNull();
  await act(async()=>{button!.click();});
  const form=host.querySelector<HTMLFormElement>('.book-edit-form'); expect(form).not.toBeNull();
  expect(form!.querySelector<HTMLInputElement>('input[name="file"]')).not.toBeNull();
  await act(async()=>{form!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
  expect(api.update).toHaveBeenCalledWith('books','book-1',expect.objectContaining({title:'Existing book',author:'Author'}));
  expect(api.upload).not.toHaveBeenCalled();
  await act(async()=>root.unmount());host.remove();
 });
});
