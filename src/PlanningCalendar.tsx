import { useEffect, useMemo, useState } from 'react';
import { listOwned } from './lib/api';
import { isoToday } from './lib/planning';
import type { Goal } from './lib/types';
import { loadRoutineTemplates, loadScheduleHistory } from './Schedule';
import { failure, fmt, longDate, parse, shift, shiftMonth } from './util';
import './planningCalendar.css';

type Notice = { id: string; title: string; category: string; event_date: string; event_time: string | null; status: string; blocks_study: boolean; preparation_days: number };
type Action = { id: string; title: string; scheduled_date: string | null; status: string; estimated_minutes: number | null; goal_id: string | null };
type Item = { id: string; title: string; detail: string; kind: 'exam' | 'prep' | 'notice' | 'action' | 'deadline' | 'rest' | 'timetable' };

/** Date-only calendar: no stored dates are changed by viewing or navigating it. */
export function PlanningCalendar({ onOpenDate }: { onOpenDate: (date: string) => void }) {
  const today = isoToday();
  const [month, setMonth] = useState(`${today.slice(0, 8)}01`);
  const [selected, setSelected] = useState(today);
  const [view, setView] = useState<'month' | 'week' | 'day'>('month');
  const [notices, setNotices] = useState<Notice[]>([]);
  const [actions, setActions] = useState<Action[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [scheduleItems, setScheduleItems] = useState<{ date: string; item: Item }[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    void Promise.all([listOwned<Notice>('planning_notices'), listOwned<Action>('planning_actions'), listOwned<Goal>('goals'), loadScheduleHistory(), loadRoutineTemplates()])
      .then(([n, a, g, rows, templates]) => { if (active) {
        setNotices(n); setActions(a); setGoals(g);
        setScheduleItems(rows.flatMap(row => (row.day_blocks ?? templates[row.mode]).map(block => ({ date: row.entry_date,
          item: { id: `${row.entry_date}-${block.id}`, title: block.title, detail: `${block.time} · ${row.completed.includes(block.id) ? 'completed' : 'planned'}`, kind: 'timetable' as const } }))));
      } })
      .catch(err => { if (active) setError(failure(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const events = useMemo(() => {
    const map = new Map<string, Item[]>();
    const add = (date: string, item: Item) => map.set(date, [...(map.get(date) ?? []), item]);
    for (const n of notices.filter(n => n.status === 'active')) {
      add(n.event_date, { id: n.id, title: n.title, detail: n.event_time?.slice(0, 5) || n.category, kind: n.category === 'exam' ? 'exam' : 'notice' });
      const prepDays = n.category === 'exam' ? Math.max(1, n.preparation_days || 0) : n.preparation_days || 0;
      for (let offset = 1; offset <= Math.min(prepDays, 365); offset++) add(shift(n.event_date, -offset), { id: `${n.id}-prep-${offset}`, title: `Prepare: ${n.title}`, detail: 'Preparation day', kind: 'prep' });
    }
    for (const a of actions) if (a.scheduled_date) add(a.scheduled_date, { id: a.id, title: a.title, detail: `${a.status.replace('_', ' ')}${a.estimated_minutes != null ? ` · ${a.estimated_minutes} min` : ''}`, kind: 'action' });
    for (const g of goals) if (g.deadline && g.status !== 'archived') add(g.deadline, { id: g.id, title: g.title, detail: 'Goal deadline', kind: 'deadline' });
    for (const entry of scheduleItems) add(entry.date, entry.item);
    return map;
  }, [notices, actions, goals, scheduleItems]);
  const first = parse(month), count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = Array.from({ length: first.getDay() + count }, (_, i) => i < first.getDay() ? null : fmt(new Date(first.getFullYear(), first.getMonth(), i - first.getDay() + 1)));
  const visibleCells: (string | null)[] = view === 'month' ? cells : view === 'week'
    ? Array.from({ length: 7 }, (_, i) => shift(selected, i - parse(selected).getDay())) : [selected];
  function navigate(direction: number) {
    if (view === 'month') { setMonth(shiftMonth(month, direction)); return; }
    const next = shift(selected, direction * (view === 'week' ? 7 : 1));
    setSelected(next); setMonth(`${next.slice(0, 8)}01`);
  }
  const items = [...(events.get(selected) ?? [])];
  if (parse(selected).getDay() === 0) items.push({ id: 'sunday', title: 'Rest and weekly review', detail: 'Sunday', kind: 'rest' });
  return <section className="planning-calendar">
    <header className="plan-cal-intro"><p className="kicker">YOUR TIME, IN CONTEXT</p><h1>Everything in its place.</h1><p>See your actions, exams and milestones together. Choose a date to explore it.</p></header>
    {error && <p className="error" role="alert">Could not load the calendar: {error}</p>}
    {loading && <p role="status">Loading your calendar…</p>}
    <div className="plan-cal-layout"><article className="panel"><div className="plan-cal-nav"><button className="chip" aria-label={`Previous ${view}`} onClick={() => navigate(-1)}>‹</button><h2>{view === 'month' ? first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : view === 'week' ? `Week of ${longDate(visibleCells[0]!)}` : longDate(selected)}</h2><button className="chip" aria-label={`Next ${view}`} onClick={() => navigate(1)}>›</button></div>
      <div className="plan-cal-views" aria-label="Calendar view">{(['day','week','month'] as const).map(v => <button type="button" key={v} className={`chip ${view === v ? 'on' : ''}`} aria-pressed={view === v} onClick={() => setView(v)}>{v}</button>)}</div>
      <div className={`plan-cal-grid ${view === 'day' ? 'one-day' : ''}`}>{view !== 'day' && ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(x => <small key={x}>{x}</small>)}{visibleCells.map((d, i) => d ? <button type="button" key={d} className={`plan-cal-cell ${selected === d ? 'is-selected' : ''} ${d === today ? 'is-today' : ''}`} aria-label={`${longDate(d)}${events.has(d) ? `, ${events.get(d)!.length} planned items` : ''}`} aria-pressed={selected === d} onClick={() => { setSelected(d); setMonth(`${d.slice(0, 8)}01`); }}><b>{view === 'day' ? longDate(d) : parse(d).getDate()}</b><span className="plan-cal-dots">{[...new Set((events.get(d) ?? []).map(e => e.kind))].map(kind => <i key={kind} className={`plan-cal-dot ${kind}`}/>)}</span></button> : <span key={`blank-${i}`}/>)}</div>
      <div className="plan-cal-legend"><span><i className="plan-cal-dot exam"/> Exam</span><span><i className="plan-cal-dot prep"/> Preparation</span><span><i className="plan-cal-dot action"/> Action</span><span><i className="plan-cal-dot notice"/> Event</span><span><i className="plan-cal-dot deadline"/> Goal</span><span><i className="plan-cal-dot timetable"/> Timetable</span></div></article>
      <article className="panel plan-cal-details"><p className="kicker">SELECTED DAY</p><h2>{longDate(selected)}</h2>{items.length ? items.map(item => <div className="plan-cal-item" key={item.id}><i className={`plan-cal-dot ${item.kind}`}/><div><strong>{item.title}</strong><small>{item.detail}</small></div></div>) : <p>Nothing planned for this day yet.</p>}<button className="btn ghost" onClick={() => onOpenDate(selected)}>{selected < today ? 'Review this day' : 'Open this day'} →</button></article></div>
  </section>;
}
