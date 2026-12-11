import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { listOwned, removeOwned, saveOwned, updateOwned } from './lib/api';
import { failure } from './util';

type Subtopic = { id: string; goal_id: string | null; title: string; description: string; status: string };
export const projectTag = (id: string) => `daymark-project:${id}`;
export function ProjectSubtopics({ goalId, projectId, projectTitle, manageOpen }: { goalId: string; projectId: string; projectTitle: string; manageOpen: boolean }) {
  const [items, setItems] = useState<Subtopic[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const load = useCallback(async () => {
    const rows = await listOwned<Subtopic>('planning_actions');
    setItems(rows.filter(row => row.goal_id === goalId && row.description === projectTag(projectId)));
  }, [goalId, projectId]);
  useEffect(() => { void load().catch(e => setError(failure(e))); }, [load]);
  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError('');
    try { await action(); await load(); return true; } catch (e) { setError(failure(e)); return false; } finally { setBusy(false); }
  }
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; const title = String(new FormData(form).get('title') || '').trim();
    if (title && await run(() => saveOwned('planning_actions', { goal_id: goalId, parent_id: null, description: projectTag(projectId), title, status: 'planned' }))) form.reset();
  }
  return <div className="project-subtopics">
    {error && <p className="error" role="alert">{error}</p>}
    <div className="project-subtopics-head"><strong>Project subtopics</strong><span>{items.length ? `${items.filter(x => x.status === 'completed').length} / ${items.length} done` : 'Add your first step'}</span></div>
    {items.map(item => <div className="project-subtopic" key={item.id}>
      {editing === item.id ? <form onSubmit={e => { e.preventDefault(); const title = draft.trim(); if (title) void run(() => updateOwned('planning_actions', item.id, { title })).then(ok => { if (ok) setEditing(null); }); }}><input aria-label={`Edit subtopic ${item.title}`} value={draft} maxLength={200} onChange={e => setDraft(e.target.value)} required/><button className="chip on" disabled={busy}>Save</button><button type="button" className="chip" onClick={() => setEditing(null)}>Cancel</button></form> : <><label><input type="checkbox" checked={item.status === 'completed'} disabled={busy} onChange={() => void run(() => updateOwned('planning_actions', item.id, { status: item.status === 'completed' ? 'planned' : 'completed' }))}/><span>{item.title}</span></label>{manageOpen && <div className="project-subtopic-actions"><button className="chip" type="button" disabled={busy} onClick={() => { setDraft(item.title); setEditing(item.id); }}>Edit</button><button className="chip" type="button" disabled={busy} onClick={() => { if (window.confirm(`Delete subtopic “${item.title}”?`)) void run(() => removeOwned('planning_actions', item.id)); }}>Delete</button></div>}</>}
    </div>)}
    {manageOpen && <form className="project-subtopic-add" onSubmit={e => void add(e)}><input name="title" aria-label={`Add a subtopic to ${projectTitle}`} placeholder="Add a project subtopic" maxLength={200} required/><button className="chip on" disabled={busy}>+ Add</button></form>}
  </div>;
}
