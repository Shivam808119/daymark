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
  const dateParts = (date: string) => {
    const parsed = new Date(`${date}T12:00:00`);
    return { day: parsed.toLocaleDateString('en-US', { day: '2-digit' }), month: parsed.toLocaleDateString('en-US', { month: 'short' }), year: parsed.getFullYear() };
  };
  const timeLabel = (time: string | null) => time ? new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '';
  return <section className="panel planning-board notice-board">
    <div className="notice-header"><div><p className="kicker">YOUR IMPORTANT DATES</p><h1>Notice board<span>.</span></h1><p>Everything worth remembering, all in one place.</p></div><button type="button" className="goal-edit-toggle" aria-label={editing ? 'Close notice editor' : 'Edit notices'} aria-expanded={editing} onClick={() => setEditing(!editing)}>✎</button></div>
    {error && <p className="error" role="alert">{error}</p>}
    {editing && <form onSubmit={add} className="notice-form"><div className="notice-form-intro"><span className="notice-form-icon">✦</span><div><h2>Add a notice</h2><p>Make room for an exam, a deadline, or anything coming up.</p></div></div><div className="notice-form-fields"><label className="notice-title">Title<input name="title" placeholder="What’s coming up?" required maxLength={200}/></label><label>Type<select name="category"><option value="event">Event</option><option value="exam">Examination</option><option value="deadline">Deadline</option><option value="appointment">Appointment</option><option value="other">Other</option></select></label><label>Date<input name="date" type="date" required/></label><label>Time <span>optional</span><input name="time" type="time"/></label><label className="notice-notes">Notes <span>optional</span><textarea name="description" rows={2} placeholder="Add a detail you want to remember"/></label></div><div className="notice-form-footer"><p>Your notices stay in your account.</p><button className="btn" disabled={busy}>+ Add notice</button></div></form>}
    <div className="notice-list">{items.map(n => { const date = dateParts(n.event_date); return <article className={`notice-card ${n.status === 'completed' ? 'is-completed' : ''}`} key={n.id}>
      <div className="notice-date"><span>{date.month}</span><strong>{date.day}</strong><small>{date.year}</small></div>
      <div className="notice-content"><div className="notice-meta"><span className="notice-category">{n.category === 'exam' ? 'EXAMINATION' : n.category.toUpperCase()}</span>{n.status === 'completed' && <span className="notice-status">COMPLETED</span>}</div><h2>{n.title}</h2><div className="notice-details">{n.event_time && <span>◷ {timeLabel(n.event_time)}</span>}{n.description && <span>{n.description}</span>}</div></div>
      {editing && <div className="notice-actions"><button className="chip" disabled={busy} onClick={() => void run(() => updateOwned('planning_notices', n.id, { status: n.status === 'active' ? 'completed' : 'active' }))}>{n.status === 'active' ? 'Complete' : 'Reopen'}</button><button className="chip" disabled={busy} onClick={() => { if (window.confirm('Delete this notice?')) void run(() => removeOwned('planning_notices', n.id)); }}>Delete</button></div>}
    </article> })}{!items.length && <div className="notice-empty"><span>✦</span><h2>A little room for what’s ahead.</h2><p>Use the pencil above to add your first notice.</p></div>}</div>
  </section>;
}
