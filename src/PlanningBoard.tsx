import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { listOwned, removeOwned, saveOwned, updateOwned } from './lib/api';
import { isoToday } from './lib/planning';
import { supabase } from './lib/supabase';
import type { Goal } from './lib/types';
import { failure, shift } from './util';
import { blockingDates, calculateStudyCapacity, previewSchedule, type ProposedMove } from './lib/studyPlanning';

type Notice = { id: string; title: string; description: string; category: string; event_date: string; event_time: string | null; preparation_days: number; blocks_study: boolean; status: string };
type Action = { id: string; goal_id: string | null; parent_id: string | null; title: string; scheduled_date: string | null; estimated_minutes: number | null; actual_minutes: number | null; status: string; locked: boolean };
type Mode = 'notices' | 'actions' | 'today';

/** User-owned records are protected by database policies, not by the display filter. */
export function PlanningBoard({ mode, date = isoToday() }: { mode: Mode; date?: string }) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [capacityStart, setCapacityStart] = useState(isoToday());
  const [capacityEnd, setCapacityEnd] = useState(() => shift(isoToday(), 90));
  const [hours, setHours] = useState(0);
  const [dailyHours, setDailyHours] = useState(2);
  const [proposal, setProposal] = useState<{ moves: ProposedMove[]; unplaced: string[] } | null>(null);
  const load = useCallback(async () => {
    try {
      const [n, a, g] = await Promise.all([listOwned<Notice>('planning_notices'), listOwned<Action>('planning_actions'), listOwned<Goal>('goals')]);
      setNotices(n.sort((x, y) => x.event_date.localeCompare(y.event_date)));
      setActions(a.sort((x, y) => (x.scheduled_date ?? '9999').localeCompare(y.scheduled_date ?? '9999')));
      setGoals(g); setError('');
    } catch (err) { setError(failure(err)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function run(fn: () => Promise<unknown>) {
    setProposal(null); setBusy(true); try { await fn(); await load(); } catch (err) { setError(failure(err)); } finally { setBusy(false); }
  }
  async function addNotice(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; const f = new FormData(form); const category = String(f.get('category'));
    await run(async () => { await saveOwned('planning_notices', { title: String(f.get('title')).trim(), description: String(f.get('description') ?? ''), category, event_date: String(f.get('date')), event_time: String(f.get('time') || '') || null, preparation_days: category === 'exam' ? 1 : Number(f.get('preparation') || 0), blocks_study: category === 'exam' || f.has('block') }); form.reset(); });
  }
  async function addAction(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; const f = new FormData(form);
    if (f.get('date') && String(f.get('date')) < isoToday()) { setError('Choose today or a future date for this action.'); return; }
    const parent = actions.find(a => a.id === f.get('parent'));
    if (parent && parent.goal_id !== (String(f.get('goal') || '') || null)) { setError('Choose the same goal as the parent action.'); return; }
    await run(async () => { await saveOwned('planning_actions', { title: String(f.get('title')).trim(), goal_id: String(f.get('goal') || '') || null, parent_id: String(f.get('parent') || '') || null, scheduled_date: String(f.get('date') || '') || null, estimated_minutes: f.get('minutes') ? Number(f.get('minutes')) : null }); form.reset(); });
  }
  async function editNotice(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    await run(() => updateOwned('planning_notices', id, { title: String(f.get('title')).trim(), event_date: String(f.get('date')), event_time: String(f.get('time') || '') || null, description: String(f.get('description') || '') }));
  }
  async function editAction(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault(); const f = new FormData(e.currentTarget); const scheduled = String(f.get('date') || '') || null;
    if (scheduled && scheduled < isoToday()) { setError('Choose today or a future date for this action.'); return; }
    setProposal(null);
    await run(() => updateOwned('planning_actions', id, { title: String(f.get('title')).trim(), scheduled_date: scheduled, estimated_minutes: f.get('minutes') ? Number(f.get('minutes')) : null, actual_minutes: f.get('actual') ? Number(f.get('actual')) : null, locked: f.has('locked') }));
  }
  const shownActions = mode === 'today' ? actions.filter(a => a.scheduled_date === date) : actions;
  const upcoming = notices.filter(n => n.status === 'active' && n.event_date >= date).slice(0, 5);
  let capacity = null;
  try { capacity = calculateStudyCapacity({ start: capacityStart, end: capacityEnd, ...blockingDates(notices), requiredHours: hours, dailyCapacity: dailyHours }); } catch { /* Display guidance below for incomplete fields. */ }
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  const exam = notices.find(n => n.status === 'active' && n.category === 'exam' && n.event_date === date);
  const prep = notices.find(n => n.status === 'active' && n.category === 'exam' && new Date(`${date}T00:00:00Z`).getTime() + 86400000 === new Date(`${n.event_date}T00:00:00Z`).getTime());
  function preview() {
    try {
      if (capacityStart < isoToday()) throw new Error('Choose today or a future date; past records cannot be rescheduled.');
      if (actions.some(a => !a.locked && a.status !== 'completed' && (!a.scheduled_date || a.scheduled_date >= capacityStart) && (a.estimated_minutes === null || a.estimated_minutes === 0))) throw new Error('Add an estimated duration to each open action before previewing.');
      setProposal(previewSchedule({ start: capacityStart, end: capacityEnd, dailyMinutes: Math.floor(dailyHours * 60),
        ...blockingDates(notices),
        actions: actions.map(a => ({ id: a.id, scheduledDate: a.scheduled_date, minutes: a.estimated_minutes ?? 0, status: a.status, locked: a.locked })) }));
      setError('');
    } catch (err) { setError(failure(err)); }
  }
  return <section className="panel planning-board">
    {mode !== 'today' && <><p className="kicker">{mode === 'notices' ? 'IMPORTANT DATES' : 'YOUR NEXT STEPS'}</p><h1>{mode === 'notices' ? 'Notice board' : 'Plan your work'}</h1><p>{mode === 'notices' ? 'Keep your exams, deadlines and events together.' : 'Connect actions and sub-plans to your goals.'}</p></>}
    {error && <p className="error" role="alert">{error}</p>}
    {mode === 'today' && (exam || prep || day === 0) && <div className="planning-day-note"><strong>{exam ? 'Examination day' : prep ? 'Examination preparation' : 'Sunday · Rest and review'}</strong><p>{exam ? `${exam.title} is today. Allow time for travel and rest.` : prep ? `Prepare for ${prep.title} tomorrow.` : 'Take a break and reflect on your week.'}</p></div>}
    {mode === 'actions' && <details className="planning-capacity"><summary>Check if your study plan fits</summary><div className="planning-form"><label>Start<input type="date" value={capacityStart} onChange={e => { setCapacityStart(e.target.value); setProposal(null); }}/></label><label>Deadline<input type="date" value={capacityEnd} onChange={e => { setCapacityEnd(e.target.value); setProposal(null); }}/></label><label>Hours remaining<input type="number" min="0" value={hours} onChange={e => setHours(Number(e.target.value))}/></label><label>Hours available per study day<input type="number" min="0" value={dailyHours} onChange={e => { setDailyHours(Number(e.target.value)); setProposal(null); }}/></label></div>{capacity ? <p>{capacity.availableDays} study days · {capacity.blockedDays} blocked or rest days · {capacity.requiredDailyHours === null ? 'No available days' : `${capacity.requiredDailyHours.toFixed(1)} hours needed per study day`}. <strong>{capacity.fits ? 'The workload fits your stated capacity.' : 'This workload exceeds your stated capacity. Adjust hours, workload or deadline.'}</strong></p> : <p>Choose a valid start date and deadline.</p>}<button className="chip" type="button" onClick={preview}>Preview future schedule</button>{proposal && <div aria-live="polite"><p>{proposal.moves.length} proposed changes · {proposal.unplaced.length} actions could not fit. No changes have been saved.</p>{proposal.moves.map(m => <p key={m.id}>{actions.find(a => a.id === m.id)?.title}: {m.from ?? 'Unscheduled'} → {m.to}</p>)}{proposal.unplaced.map(id => <p key={id}>Could not fit: {actions.find(a => a.id === id)?.title}</p>)}<button className="btn" disabled={busy || !proposal.moves.length} type="button" onClick={() => void run(async () => { const { error: applyError } = await supabase!.rpc('apply_planning_proposal', { proposal: proposal.moves, today_local: isoToday() }); if (applyError) throw applyError; setProposal(null); })}>Apply these changes</button></div>}</details>}
    {mode === 'notices' && <form onSubmit={addNotice} className="planning-form"><label>Title<input name="title" required maxLength={200}/></label><label>Type<select name="category"><option value="exam">Examination</option><option value="event">Event</option><option value="deadline">Deadline</option></select></label><label>Date<input name="date" type="date" required/></label><label>Time<input name="time" type="time"/></label><label>Preparation days<input name="preparation" type="number" min="0" max="365" defaultValue="0"/></label><label><input name="block" type="checkbox"/> Block study time</label><label>Notes<textarea name="description" rows={2}/></label><button className="btn" disabled={busy}>Add notice</button></form>}
    {mode === 'actions' && <form onSubmit={addAction} className="planning-form"><label>Action or sub-plan<input name="title" required maxLength={200}/></label><label>Goal<select name="goal"><option value="">No goal</option>{goals.map(g => <option value={g.id} key={g.id}>{g.title}</option>)}</select></label><label>Parent action<select name="parent"><option value="">Top level</option>{actions.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}</select></label><label>Date<input name="date" type="date"/></label><label>Estimated minutes<input name="minutes" type="number" min="0"/></label><button className="btn" disabled={busy}>Add action</button></form>}
    {mode === 'notices' && notices.length > 0 && <details><summary>Edit a notice</summary>{notices.map(n => <details key={n.id}><summary>{n.title} · {n.event_date}</summary><form className="planning-form" onSubmit={e => void editNotice(e, n.id)}><label>Title<input name="title" defaultValue={n.title} required maxLength={200}/></label><label>Date<input name="date" type="date" defaultValue={n.event_date} required/></label><label>Time<input name="time" type="time" defaultValue={n.event_time?.slice(0, 5) ?? ''}/></label><label>Notes<textarea name="description" defaultValue={n.description}/></label><button className="btn" disabled={busy}>Save notice</button></form></details>)}</details>}
    {mode === 'actions' && actions.length > 0 && <details><summary>Edit or lock an action</summary>{actions.map(a => <details key={a.id}><summary>{a.title}</summary><form className="planning-form" onSubmit={e => void editAction(e, a.id)}><label>Title<input name="title" defaultValue={a.title} required maxLength={200}/></label><label>Date<input name="date" type="date" defaultValue={a.scheduled_date ?? ''}/></label><label>Estimated minutes<input name="minutes" type="number" min="0" defaultValue={a.estimated_minutes ?? ''}/></label><label>Actual minutes<input name="actual" type="number" min="0" defaultValue={a.actual_minutes ?? ""}/></label><label><input name="locked" type="checkbox" defaultChecked={a.locked}/> Lock this date</label><button className="btn" disabled={busy || (a.scheduled_date !== null && a.scheduled_date < isoToday())}>Save action</button></form></details>)}</details>}
    {(mode === 'notices' || mode === 'today') && <div><h2>{mode === 'today' ? 'Coming up' : 'Your notices'}</h2>{(mode === 'today' ? upcoming : notices).map(n => <article className="planning-row" key={n.id}><div><strong>{n.title}</strong><p>{n.event_date}{n.event_time ? ` · ${n.event_time.slice(0, 5)}` : ''} · {n.category} · {n.status}</p>{n.description && <p>{n.description}</p>}</div>{mode !== 'today' && <div><button className="chip" onClick={() => void run(() => updateOwned('planning_notices', n.id, { status: n.status === 'active' ? 'completed' : 'active' }))}> {n.status === 'active' ? 'Complete' : 'Reopen'}</button> <button className="chip" onClick={() => { if (window.confirm('Delete this notice?')) void run(() => removeOwned('planning_notices', n.id)); }}>Delete</button></div>}</article>)}{!notices.length && <p>No notices yet.</p>}</div>}
    {(mode === 'actions' || mode === 'today') && <div><h2>{mode === 'today' ? 'Today’s planned actions' : 'Actions'}</h2>{shownActions.map(a => <article className="planning-row" key={a.id}><div><strong>{a.title}</strong><p>{goals.find(g => g.id === a.goal_id)?.title ?? 'Personal'} · {a.scheduled_date ?? 'Not scheduled'}{a.estimated_minutes != null ? ` · ${a.estimated_minutes} min` : ''}{a.parent_id ? ` · Part of ${actions.find(p => p.id === a.parent_id)?.title ?? 'another action'}` : ''}</p></div><div><select aria-label={`Status for ${a.title}`} value={a.status} disabled={busy || (!!a.scheduled_date && a.scheduled_date < isoToday())} onChange={e => void run(() => updateOwned('planning_actions', a.id, { status: e.target.value }))}>{['planned','in_progress','partial','completed','postponed','missed'].map(s => <option key={s} value={s}>{s.replace('_',' ')}</option>)}</select>{mode === 'actions' && <button className="chip" disabled={!!a.scheduled_date && a.scheduled_date < isoToday()} onClick={() => { if (window.confirm('Delete this action and its sub-actions?')) void run(() => removeOwned('planning_actions', a.id)); }}>Delete</button>}</div></article>)}{!shownActions.length && <p>No actions scheduled{mode === 'today' ? ' for this date' : ''}.</p>}</div>}
  </section>;
}
