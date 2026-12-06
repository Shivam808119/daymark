import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { listOwned, removeOwned, saveOwned, updateOwned } from './lib/api';
import { failure } from './util';

type Topic = { id: string; goal_id: string | null; parent_id: string | null; title: string; status: string };

export function GoalTopics({ goalId }: { goalId: string }) {
  const [topics, setTopics] = useState<Topic[]>([]); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setTopics((await listOwned<Topic>('planning_actions')).filter(t => t.goal_id === goalId)); setError(''); } catch (e) { setError(failure(e)); } }, [goalId]);
  useEffect(() => { void load(); }, [load]);
  async function run(fn: () => Promise<unknown>) { setBusy(true); try { await fn(); await load(); } catch (e) { setError(failure(e)); } finally { setBusy(false); } }
  function add(e: FormEvent<HTMLFormElement>, parentId: string | null) { e.preventDefault(); const form=e.currentTarget; const input=new FormData(form); const title=String(input.get('title') || '').trim(); if (!title) return; void run(async () => { await saveOwned('planning_actions', { goal_id: goalId, parent_id: parentId, title, status: 'planned' }); form.reset(); }); }
  function row(item: Topic) { return <div className="planning-row" key={item.id}><label><input type="checkbox" checked={item.status === 'completed'} disabled={busy} onChange={() => void run(() => updateOwned('planning_actions', item.id, { status: item.status === 'completed' ? 'planned' : 'completed' }))}/> {item.title}</label><button type="button" className="chip" disabled={busy} onClick={() => { if (window.confirm(`Delete ${item.title} and its subtopics?`)) void run(() => removeOwned('planning_actions', item.id)); }}>Delete</button></div>; }
  return <section className="goal-topics"><div className="goal-topics-heading"><span>✦</span><div><h3>Your topics</h3><p>Organise your own subjects and add subtopics as you learn.</p></div></div>{error && <p className="error" role="alert">{error}</p>}
    {topics.filter(t => !t.parent_id).map(topic => { const children = topics.filter(t => t.parent_id === topic.id); return <details className="custom-topic" key={topic.id}><summary><span>{topic.title}</span><small>{children.length} subtopics</small><b aria-hidden="true">⌄</b></summary><div className="custom-topic-body">{row(topic)}{children.map(row)}<form className="goal-milestone-add" onSubmit={e => add(e, topic.id)}><input aria-label={`Add a subtopic to ${topic.title}`} name="title" maxLength={200} placeholder="Add a subtopic" required/><button className="chip" disabled={busy}>+ Add subtopic</button></form></div></details> })}
    <form className="goal-milestone-add" onSubmit={e => add(e, null)}><input name="title" maxLength={200} placeholder="Add a topic" required/><button className="btn" disabled={busy}>+ Add topic</button></form>
  </section>;
}
