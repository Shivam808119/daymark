// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectSubtopics } from './ProjectSubtopics';
const mock = vi.hoisted(() => ({ rows: [] as Array<Record<string, unknown>>, next: 1 }));
vi.mock('./lib/api', () => ({
 listOwned: async () => [...mock.rows],
 saveOwned: async (_: string, row: Record<string, unknown>) => { mock.rows.push({...row, id: String(mock.next++)}); },
 updateOwned: async (_: string, id: string, patch: Record<string, unknown>) => { Object.assign(mock.rows.find(r => r.id === id)!, patch); },
 removeOwned: async (_: string, id: string) => { mock.rows = mock.rows.filter(r => r.id !== id); },
}));
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
let container: HTMLDivElement; let root: ReturnType<typeof createRoot>;
const flush = async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); }); };
const click = async (node: Element) => { await act(async () => { node.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await flush(); };
const setInput = (el: HTMLInputElement, value: string) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value); el.dispatchEvent(new Event('input', {bubbles:true})); };
beforeEach(()=>{mock.rows=[]; mock.next=1; container=document.createElement('div'); document.body.appendChild(container); root=createRoot(container);});
afterEach(async()=>{await act(async()=>root.unmount());container.remove();});
describe('project subtopics',()=>{
 it('adds, edits, completes and deletes a subtopic attached only to its project',async()=>{
  await act(async()=>root.render(<ProjectSubtopics goalId="goal" projectId="project" projectTitle="Example" manageOpen />)); await flush();
  const form=container.querySelector('form')!; const input=form.querySelector('input')!;
  setInput(input,'Design the schema'); await act(async()=>form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))); await flush();
  expect(mock.rows).toMatchObject([{title:'Design the schema',goal_id:'goal',description:'daymark-project:project',status:'planned'}]);
  await click(container.querySelector('input[type=checkbox]')!); expect(mock.rows[0].status).toBe('completed');
  await click([...container.querySelectorAll('button')].find(b=>b.textContent==='Edit')!);
  const edit=container.querySelector('input[aria-label^="Edit subtopic"]') as HTMLInputElement; await act(async()=>setInput(edit,'Design and test schema'));
  await act(async()=>edit.closest('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))); await flush(); expect(mock.rows[0].title).toBe('Design and test schema');
  vi.spyOn(window,'confirm').mockReturnValue(true); await click([...container.querySelectorAll('button')].find(b=>b.textContent==='Delete')!); expect(mock.rows).toHaveLength(0); vi.restoreAllMocks();
 });
});
