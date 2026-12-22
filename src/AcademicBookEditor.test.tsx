// @vitest-environment jsdom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {AcademicBookEditor} from './AcademicBookEditor';
(globalThis as Record<string,unknown>).IS_REACT_ACT_ENVIRONMENT=true;
describe('academic book editor',()=>{
 it('adds a project and preserves chapter and existing project identifiers on save',async()=>{
  const host=document.createElement('div');document.body.appendChild(host);const root=createRoot(host);const save=vi.fn(async()=>{});const close=vi.fn();
  await act(async()=>root.render(<AcademicBookEditor bookId="csa" stageIndex={0} saving={false} onSave={save} onClose={close} value={{title:'Book',author:'Author',chapters:[{number:'8',title:'CPU'}],projects:[{bookId:'csa',id:'cpu',title:'Simulator',objective:'Build it',requirements:[],technologies:[],deliverables:[]}],resources:[]}}/>));
  await act(async()=>{host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));});
  expect(save).toHaveBeenCalledWith(expect.objectContaining({chapters:[{number:'8',title:'CPU'}],projects:[expect.objectContaining({id:'cpu'})]}));expect(close).toHaveBeenCalled();
  await act(async()=>root.unmount());host.remove();
 });
});
