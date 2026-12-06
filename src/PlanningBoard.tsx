import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { listOwned, removeOwned, saveOwned, updateOwned } from './lib/api';
import { failure } from './util';

type Notice = { id: string; title: string; description: string; category: string; event_date: string; event_time: string | null; status: string };

export function PlanningBoard({ mode }: { mode: 'notices' }) {
  void mode;
  const [items, setItems] = useState<Notice[]>([]);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setItems((await listOwned<Notice>('planning_notices')).sort((a,b) => a.event_date.localeCompare(b.event_date))); setError(''); } catch (e) { setError(failure(e)); } }, []);
  useEffect(() => { void load(); }, [load]);
  async function run(fn: () => Promise<unknown>) { setBusy(true); try { await fn(); await load(); } catch (e) { setError(failure(e)); } finally { setBusy(false); } }
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; const f = new FormData(form);
    await run(async () => { await saveOwned('planning_notices', { title: String(f.get('title')).trim(), description: String(f.get('description') || ''), category: String(f.get('category')), event_date: String(f.get('date')), event_time: String(f.get('time') || '') || null }); form.reset(); });
  }
  return <section className="panel planning-board"><div className="panel-head"><div><p className="kicker">IMPORTANT DATES</p><h1>Notice board</h1><p>Keep exams, deadlines and other important events in one place.</p></div><button type="button" className="goal-edit-toggle" aria-label={editing ? 'Close notice editor' : 'Edit notices'} aria-expanded={editing} onClick={() => setEditing(!editing)}>✎</button></div>
    {error && <p className="error" role="alert">{error}</p>}
    {editing && <form onSubmit={add} className="planning-form"><label>Title<input name="title" required maxLength={200}/></label><label>Type<select name="category"><option value="event">Event</option><option value="exam">Examination</option><option value="deadline">Deadline</option><option value="appointment">Appointment</option><option value="other">Other</option></select></label><label>Date<input name="date" type="date" required/></label><label>Time<input name="time" type="time"/></label><label>Notes<textarea name="description" rows={2}/></label><button className="btn" disabled={busy}>Add notice</button></form>}
    <div>{items.map(n => <article className="planning-row" key={n.id}><div><strong>{n.title}</strong><p>{n.event_date}{n.event_time ? ` · ${n.event_time.slice(0,5)}` : ''} · {n.category} · {n.status}</p>{n.description && <p>{n.description}</p>}</div>{editing && <div><button className="chip" disabled={busy} onClick={() => void run(() => updateOwned('planning_notices', n.id, { status: n.status === 'active' ? 'completed' : 'active' }))}>{n.status === 'active' ? 'Complete' : 'Reopen'}</button> <button className="chip" disabled={busy} onClick={() => { if (window.confirm('Delete this notice?')) void run(() => removeOwned('planning_notices', n.id)); }}>Delete</button></div>}</article>)}{!items.length && <p>No notices yet. Use the pencil to add one.</p>}</div>
  </section>;
}
