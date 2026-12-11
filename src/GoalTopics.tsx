import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { listOwned, removeOwned, saveOwned, updateOwned } from './lib/api';
import { failure } from './util';

type Topic = { id: string; goal_id: string | null; parent_id: string | null; title: string; status: string; description?: string };

export function GoalTopics({ goalId }: { goalId: string }) {
  const [topics, setTopics] = useState<Topic[]>([]); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const [editing, setEditing] = useState<string | null>(null); const [draft, setDraft] = useState('');
  const load = useCallback(async () => { try { setTopics((await listOwned<Topic>('planning_actions')).filter(t => t.goal_id === goalId && !t.description?.startsWith('daymark-project:'))); setError(''); } catch (e) { setError(failure(e)); } }, [goalId]);
  useEffect(() => { void load(); }, [load]);
  async function run(fn: () => Promise<unknown>) { setBusy(true); try { await fn(); await load(); } catch (e) { setError(failure(e)); } finally { setBusy(false); } }
  function add(e: FormEvent<HTMLFormElement>, parentId: string | null) { e.preventDefault(); const form=e.currentTarget; const input=new FormData(form); const title=String(input.get('title') || '').trim(); if (!title) return; void run(async () => { await saveOwned('planning_actions', { goal_id: goalId, parent_id: parentId, title, status: 'planned' }); form.reset(); }); }
  function row(item: Topic, depth = 0): ReactNode {
    const children = topics.filter(t => t.parent_id === item.id);
    return <details className="custom-topic" key={item.id}><summary><span>{item.title}</span><small>{children.length} subtopics</small><b aria-hidden="true">⌄</b></summary><div className="custom-topic-body">
      <div className="planning-row"><label><input type="checkbox" checked={item.status === 'completed'} disabled={busy} onChange={() => void run(() => updateOwned('planning_actions', item.id, { status: item.status === 'completed' ? 'planned' : 'completed' }))}/> {item.title}</label><div><button type="button" className="chip" disabled={busy} onClick={() => {setEditing(item.id);setDraft(item.title)}}>Edit</button><button type="button" className="chip" disabled={busy || children.length > 0} title={children.length ? 'Delete subtopics first' : 'Delete topic'} onClick={() => { if (window.confirm(`Delete ${item.title}?`)) void run(() => removeOwned('planning_actions', item.id)); }}>Delete</button></div></div>
      {editing === item.id && <form className="goal-milestone-add" onSubmit={e=>{e.preventDefault(); const title=draft.trim(); if(title) void run(async()=>{await updateOwned('planning_actions',item.id,{title});setEditing(null)})}}><input aria-label="Edit topic name" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={200} required/><button className="btn" disabled={busy}>Save</button><button type="button" className="chip" onClick={()=>setEditing(null)}>Cancel</button></form>}
      {depth < 8 && <>{children.map(child=>row(child,depth+1))}<form className="goal-milestone-add" onSubmit={e => add(e, item.id)}><input aria-label={`Add a subtopic to ${item.title}`} name="title" maxLength={200} placeholder="Add a subtopic" required/><button className="chip" disabled={busy}>+ Add subtopic</button></form></>}
    </div></details>;
  }
  return <section className="goal-topics"><div className="goal-topics-heading"><span>✦</span><div><h3>Your topics and projects</h3><p>Add topics, projects and nested subtopics. Edit or remove them whenever your plans change.</p></div></div>{error && <p className="error" role="alert">{error}</p>}
    {topics.filter(t => !t.parent_id).map(topic => row(topic))}
    <form className="goal-milestone-add" onSubmit={e => add(e, null)}><input name="title" maxLength={200} placeholder="Add a topic" required/><button className="btn" disabled={busy}>+ Add topic</button></form>
  </section>;
}
