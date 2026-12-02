import { FormEvent, useCallback, useEffect, useState } from 'react';
import { listOwned, removeOwned, saveOwned, updateOwned, upsertMany } from './lib/api';
import { isoToday } from './lib/planning';
import type { Goal, GoalStep } from './lib/types';
import { Title } from './ui';
import { failure, parse, splitItems } from './util';

type G = Goal & { category?: string | null; notes?: string | null };
const CATS: [string, string][] = [['personal', '🌱'], ['study', '📚'], ['health', '💪'], ['career', '💼'], ['money', '💰'], ['skill', '🛠']];
const emoji = (c?: string | null) => CATS.find(x => x[0] === c)?.[1] ?? '🎯';
const validDate = (date: string | null | undefined, fallback: string) => /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') ? date! : fallback;
const percentage = (g: G, all: GoalStep[]) => {
  const steps = all.filter(s => s.goal_id === g.id);
  return steps.length ? Math.round(steps.filter(s => s.done).length / steps.length * 100) : Math.min(100, Math.max(0, Number(g.completion_percentage ?? 0)));
};
const dateLabel = (date?: string | null) => date ? new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'No deadline';
const BUILDER_PLAN = [
  ['Dec 2026', 'Python foundations', 'Set up Python and Git, practise variables, conditions, loops and functions. Build a small command-line study tracker and explain its code.'],
  ['Jan 2027', 'Python in practice', 'Work with collections, files, JSON, errors and modules. Add tests and persistence to your tracker; publish a clear README.'],
  ['Feb 2027', 'Computer science essentials', 'Practise arrays, dictionaries, Big-O, searching and basic SQL. Learn HTTP, DNS and the client-server model; make an API client.'],
  ['Mar 2027', 'Backend and databases', 'Build a FastAPI service with validation, CRUD routes and PostgreSQL. Test the API and explain how requests become database changes.'],
  ['Apr 2027', 'Security and deployment', 'Add account access, input validation, secrets management, tests and Docker. Deploy a small backend and document setup and limits.'],
  ['May 2027', 'Frontend fundamentals', 'Learn HTML, CSS, JavaScript and React basics. Build an accessible, responsive interface that uses your backend.'],
  ['Jun 2027', 'Data and evaluation', 'Practise basic statistics, NumPy and pandas. Clean a dataset, make useful plots and evaluate a simple baseline model.'],
  ['Jul 2027', 'LLM product fundamentals', 'Learn tokens, context, costs, structured outputs and model limitations. Build a small AI feature with error handling and a test set.'],
  ['Aug 2027', 'Build grounded answers', 'Learn document extraction, chunking, embeddings and retrieval. Build a document assistant with citations and test its answers against source material.'],
  ['Sep 2027', 'Tools and safety', 'Add one useful tool to your assistant. Test failure handling, prompt injection, privacy and human approval for consequential actions.'],
  ['Oct 2027', 'Find a real problem', 'Interview potential users, compare alternatives and select one narrow problem. Write the user journey, success measure and smallest useful MVP.'],
  ['Nov 2027', 'Build and release the MVP', 'Build the core workflow, onboarding, database, evaluation and feedback collection. Deploy a working MVP to a small test group.'],
  ['Dec 2027', 'Improve and demonstrate', 'Use feedback to fix the most important problems. Document the architecture, publish a demo and review evidence and next steps.'],
] as const;
const BUILDER_TITLE = 'AI Product Builder · 13-month journey';

export function Goals() {
  const [year, setYear] = useState(parse(isoToday()).getFullYear());
  const [goals, setGoals] = useState<G[]>([]);
  const [steps, setSteps] = useState<GoalStep[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [roadmapOpen, setRoadmapOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [cat, setCat] = useState('all');
  const [status, setStatus] = useState('active');
  const [query, setQuery] = useState('');
  const [newStep, setNewStep] = useState('');
  const [notesOpen, setNotesOpen] = useState(false);
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => {
    try {
      const [g, s] = await Promise.all([listOwned<G>('goals'), listOwned<GoalStep>('goal_steps').catch(() => [])]);
      setGoals(g.sort((a, b) => validDate(a.deadline, '9999-12-31').localeCompare(validDate(b.deadline, '9999-12-31'))));
      setSteps(s);
      setMsg('');
    } catch (err) { setMsg(failure(err)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const yearGoals = goals.filter(g => validDate(g.start_date, `${year}-01-01`) <= `${year}-12-31` && validDate(g.deadline, `${year}-12-31`) >= `${year}-01-01`);
  const completed = (g: G) => g.status === 'completed' || percentage(g, steps) >= 100;
  const filtered = yearGoals.filter(g => {
    if (cat !== 'all' && g.category !== cat) return false;
    if (!`${g.title} ${g.notes ?? ''} ${steps.filter(s => s.goal_id === g.id).map(s => s.title).join(' ')}`.toLowerCase().includes(query.toLowerCase())) return false;
    if (status === 'completed') return completed(g);
    if (status === 'active') return !completed(g) && (g.status === 'active' || !g.status);
    if (status !== 'all') return g.status === status;
    return true;
  });
  const focused = filtered.find(g => g.id === selected) ?? filtered[0];
  const focusSteps = focused ? steps.filter(s => s.goal_id === focused.id) : [];
  const focusProgress = focused ? percentage(focused, steps) : 0;
  const today = isoToday();
  const active = yearGoals.filter(g => !completed(g) && g.status !== 'archived' && g.status !== 'paused');
  const achieved = yearGoals.filter(completed).length;
  const upcoming = active.filter(g => g.deadline && g.deadline >= today && g.deadline <= new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)).length;
  const overdue = active.filter(g => g.deadline && g.deadline < today).length;
  const average = yearGoals.length ? Math.round(yearGoals.reduce((sum, g) => sum + percentage(g, steps), 0) / yearGoals.length) : 0;
  const nextStep = focusSteps.find(s => !s.done);
  const remainingDays = focused?.deadline ? Math.round((parse(focused.deadline).getTime() - parse(today).getTime()) / 86400000) : null;
  async function run(action: () => Promise<unknown>) { try { await action(); await load(); } catch (err) { setMsg(failure(err)); } }
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const start = String(f.get('start'));
    const deadline = String(f.get('deadline'));
    if (deadline < start) { setMsg('Choose an end date after the start date.'); return; }
    const id = crypto.randomUUID();
    await run(async () => {
      await saveOwned('goals', { id, title: String(f.get('title')).trim(), category: String(f.get('category')), notes: String(f.get('notes') ?? ''), start_date: start, deadline, priority: 'medium', status: 'active', completion_percentage: 0 });
      await upsertMany('goal_steps', splitItems(String(f.get('checklist') ?? '')).map(title => ({ goal_id: id, title, done: false })));
      form.reset(); setSelected(id); setStatus('active'); setCat('all'); setAdding(false);
    });
  }
  async function addRoadmap(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = new FormData(form);
    const title = String(values.get('vision') ?? '').trim();
    const milestones = [['5 years', 'five'], ['1 year', 'year'], ['1 month', 'month'], ['1 week', 'week'], ['Today', 'day']].map(([label, key]) => ({ label, value: String(values.get(key) ?? '').trim() })).filter(item => item.value);
    if (!title || !milestones.length) { setMsg('Add a direction and at least one small step.'); return; }
    const id = crypto.randomUUID();
    const target = String(values.get('deadline'));
    if (target < today) { setMsg('Choose a target date on or after today.'); return; }
    await run(async () => {
      await saveOwned('goals', { id, title, category: 'career', notes: 'A direction to revisit and adjust as you learn.', start_date: today, deadline: target, priority: 'medium', status: 'active', completion_percentage: 0 });
      await upsertMany('goal_steps', milestones.map(item => ({ goal_id: id, title: `${item.label}: ${item.value}`, done: false })));
      setSelected(id); setYear(parse(today).getFullYear()); setStatus('active'); setCat('all'); setQuery(''); setRoadmapOpen(false); form.reset();
    });
  }
  async function addBuilderPlan() {
    if (goals.some(g => g.title === BUILDER_TITLE)) { setMsg('Your 13-month journey is already in your goals.'); return; }
    const id = crypto.randomUUID();
    await run(async () => {
      await saveOwned('goals', { id, title: BUILDER_TITLE, category: 'career', notes: 'Build the skills to design, launch and improve a useful AI product. Adjust the pace around college and your actual progress.', start_date: '2026-12-02', deadline: '2027-12-31', priority: 'medium', status: 'active', completion_percentage: 0 });
      await upsertMany('goal_steps', BUILDER_PLAN.map(([month, title]) => ({ goal_id: id, title: `${month}: ${title}`, done: false })));
      setSelected(id); setYear(parse(today).getFullYear()); setStatus('active'); setCat('all'); setQuery('');
    });
  }
  function remove(g: G) {
    if (window.confirm(`Delete “${g.title}” and its milestones permanently?`)) void run(async () => { await removeOwned('goals', g.id); setSelected(null); });
  }
  return <section className="goals-page">
    <Title eyebrow="Your personal roadmap" title="Build a life you're proud of." text="Big dreams become real through the next small step. Pick a goal and move it forward." />
    <section className="panel builder-plan"><div className="builder-plan-heading"><div><span className="goal-overline">YOUR VISION · DEC 2026 — DEC 2027</span><h2>Become an AI product builder.</h2><p>A working direction, not a promise of a perfect future. Learn the foundations, build for real people, and revise the plan as you grow.</p></div><button type="button" className="chip on" onClick={() => setBuilderOpen(v => !v)}>{builderOpen ? 'Close plan' : 'Explore the 13-month plan →'}</button></div>{builderOpen && <div className="builder-details"><div className="builder-vision"><h3>Think in horizons</h3><p><b>10 years:</b> Independently lead or build useful technology with a sustainable career and a healthy life. This is a direction you can change.</p><p><b>5 years:</b> Build substantial experience shipping products with other people. <b>2–3 years:</b> Strengthen software skills through projects, internships or work. <b>By Dec 2027:</b> Build, release and improve one small AI product.</p></div><div className="builder-week"><h3>Your repeatable week</h3><p><b>Monday:</b> learn one concept. <b>Tuesday:</b> practise it with a small exercise. <b>Wednesday:</b> apply it to your project. <b>Thursday:</b> continue building or attend college and review your notes. <b>Friday:</b> test and debug. <b>Saturday:</b> explain or share what you built. <b>Sunday:</b> review, plan the next week, and rest.</p><p>Each day: choose one concrete learning or building outcome, practise English by recording a short explanation, and make room for movement. On busy or tired days, a short review or practical can be enough; rest when needed.</p></div><h3>13 monthly milestones</h3><div className="builder-months">{BUILDER_PLAN.map(([month, title, description]) => <details key={month}><summary><span>{month}</span><strong>{title}</strong></summary><p>{description}</p><small>Choose one small outcome each week; use the weekly rhythm above to decide what to do today.</small></details>)}</div><p className="builder-note">Your milestone dates are a guide. Shift them when college or life needs your attention. The checklist tracks milestones; the details above explain the work.</p><button className="btn" type="button" disabled={goals.some(g => g.title === BUILDER_TITLE)} onClick={() => void addBuilderPlan()}>{goals.some(g => g.title === BUILDER_TITLE) ? '✓ Added to your goals' : 'Add this journey to my goals'}</button></div>}</section>
    <section className="panel roadmap-guide"><div><span className="goal-overline">FROM DIRECTION TO ACTION</span><h2>Start with the next step.</h2><p>Your ten-year vision can be a guess. Choose a direction, then work backwards. You can change it as you learn.</p><button type="button" className="chip on" onClick={() => setRoadmapOpen(v => !v)}>{roadmapOpen ? 'Close roadmap' : 'Build my roadmap →'}</button></div>{roadmapOpen && <form onSubmit={addRoadmap} className="roadmap-form"><label>Long-term direction<input name="vision" required maxLength={150} placeholder="e.g. Become an engineer who builds useful AI products" /></label><label>Target date<input name="deadline" type="date" required defaultValue={`${parse(today).getFullYear() + 10}-12-31`} /></label><label>In 5 years <input name="five" placeholder="What ability or experience could you have?" maxLength={150}/></label><label>In 1 year <input name="year" placeholder="What could you build or learn this year?" maxLength={150}/></label><label>This month <input name="month" placeholder="What milestone would move you closer?" maxLength={150}/></label><label>This week <input name="week" placeholder="What can you realistically finish?" maxLength={150}/></label><label>Today <input name="day" placeholder="What is one small next action?" maxLength={150}/></label><p>Fill in only what you know. These become milestones you can check, remove or replace; add today’s action to your Today priorities when you are ready.</p><button className="btn">Save roadmap as a goal</button></form>}</section>
    <div className="yearbar">
      <button className="chip" onClick={() => setYear(y => y - 1)}>‹ Previous</button>
      <b>{year} ROADMAP</b>
      <button className="chip" onClick={() => setYear(y => y + 1)}>Next ›</button>
      <button className="btn" style={{ marginLeft: 'auto' }} onClick={() => setAdding(v => !v)}>{adding ? 'Close' : '+ Create a goal'}</button>
    </div>
    <div className="goal-hero">
      <div><span className="goal-hero-kicker">YOUR YEAR, IN MOTION</span><h2>Progress is built<br/>one step at a time<span className="goal-hero-dot">.</span></h2><p>{achieved ? `${achieved} goal${achieved === 1 ? '' : 's'} completed. Keep the momentum going.` : 'Every milestone you check is a promise kept to yourself.'}</p></div>
      <div className="goal-hero-ring" style={{ background: `conic-gradient(#77d3a6 ${average}%, rgba(255,255,255,.12) 0)` }}><div><strong>{average}%</strong><small>overall progress</small></div></div>
    </div>
    <div className="goal-metrics">
      <div><b>{active.length}</b><span>In progress</span></div><div><b>{achieved}</b><span>Completed</span></div><div><b>{upcoming}</b><span>Due this week</span></div><div><b className={overdue ? 'goal-warn' : ''}>{overdue}</b><span>Need attention</span></div>
    </div>
    {adding && <form className="panel goal-form goal-create" onSubmit={add}>
      <div><span className="goal-overline">START SOMETHING MEANINGFUL</span><h2>What would make you proud?</h2></div>
      <input name="title" placeholder="Name your goal, e.g. Build my first full-stack app" required maxLength={150}/>
      <textarea name="notes" placeholder="Why does this matter to you? (optional)" rows={3}/>
      <textarea name="checklist" rows={4} placeholder={'Break it into milestones, one per line (optional)\nLearn React\nBuild the app\nPublish it'}/>
      <div className="gf-row"><label>Category<select name="category">{CATS.map(([name, symbol]) => <option key={name} value={name}>{symbol} {name}</option>)}</select></label><label>Start<input type="date" name="start" defaultValue={today} required/></label><label>Target date<input type="date" name="deadline" defaultValue={`${year}-12-31`} required/></label></div>
      <button className="btn">Create my goal →</button>
    </form>}
    {msg && <p className="error" role="alert">{msg}</p>}
    <div className="goal-workspace-heading"><div><span className="goal-overline">YOUR FOCUS</span><h2>The goal studio</h2><p>Keep the big picture clear. Focus on one goal at a time.</p></div><span className="goal-counter">{filtered.length} showing</span></div>
    <div className="goal-filters">
      <input className="searchbar" aria-label="Search goals" placeholder="⌕  Find a goal or milestone…" value={query} onChange={e => setQuery(e.target.value)} />
      <div className="chips">{[['active', 'In progress'], ['all', 'All'], ['completed', 'Finished'], ['paused', 'Paused'], ['archived', 'Archived']].map(([key, label]) => <button className={`chip ${status === key ? 'on' : ''}`} onClick={() => setStatus(key)} key={key}>{label}</button>)}</div>
      <div className="chips">{['all', ...CATS.map(x => x[0])].map(c => <button key={c} className={`chip cap ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c === 'all' ? 'All types' : `${emoji(c)} ${c}`}</button>)}</div>
    </div>
    <div className="goal-workspace">
      <div className="goal-rail" aria-label="Goal list">
        {filtered.map(g => {
          const p = percentage(g, steps);
          const related = steps.filter(s => s.goal_id === g.id);
          return <button key={g.id} className={`goal-rail-item ${focused?.id === g.id ? 'selected' : ''}`} onClick={() => { setSelected(g.id); setNewStep(''); setNotesOpen(false); }}>
            <span className="goal-rail-top"><span className="goal-category">{emoji(g.category)} {g.category ?? 'personal'}</span><strong>{p}%</strong></span>
            <span className="goal-rail-title">{g.title}</span>
            <span className="goal-rail-bottom">{related.length ? `${related.filter(s => s.done).length} of ${related.length} milestones` : 'Create your first milestone'}<span>{completed(g) ? '✓ Done' : g.deadline && g.deadline < today ? 'Overdue' : dateLabel(g.deadline)}</span></span>
            <span className="goal-rail-meter"><i style={{ width: `${p}%` }}/></span>
          </button>;
        })}
        {!filtered.length && <div className="goal-rail-empty"><span>✧</span><h3>Room for something new</h3><p>{yearGoals.length ? 'Try another filter, or search for a different goal.' : `Your ${year} roadmap is ready for your first goal.`}</p><button className="chip on" onClick={() => { setStatus('all'); setCat('all'); setQuery(''); setAdding(true); }}>+ Add a goal</button></div>}
      </div>
      {focused && <article className="goal-focus" key={focused.id}>
        <div className="goal-focus-header"><span className="goal-overline">FOCUS MODE · {emoji(focused.category)} {(focused.category ?? 'personal').toUpperCase()}</span><span className={`goal-focus-status ${completed(focused) ? 'is-done' : ''}`}>{completed(focused) ? '✓ Achieved' : focused.status === 'paused' ? 'Paused' : focused.status === 'archived' ? 'Archived' : remainingDays !== null && remainingDays < 0 ? 'Needs attention' : 'In progress'}</span></div>
        <h2>{focused.title}</h2>
        <div className="goal-focus-progress"><div className="goal-focus-number"><strong>{focusProgress}%</strong><span>complete</span></div><div className="goal-focus-progress-body"><div className="goal-progress-track"><i style={{ width: `${focusProgress}%` }}/></div><p>{focusSteps.length ? `${focusSteps.filter(s => s.done).length} / ${focusSteps.length} steps completed` : 'Add milestones to see automatic progress'}</p><small>{dateLabel(focused.start_date)} – {dateLabel(focused.deadline)}</small></div></div>
        {!completed(focused) && nextStep && <div className="goal-next"><span>✦ YOUR NEXT MOVE</span><p>{nextStep.title}</p><button className="btn" onClick={() => void run(() => updateOwned('goal_steps', nextStep.id, { done: true }))}>Mark done ✓</button></div>}
        {focused.notes && <div className="goal-focus-notes"><button className="plain" onClick={() => setNotesOpen(v => !v)}>{notesOpen ? '▴ Hide your vision' : '▾ Read your vision & notes'}</button>{notesOpen && <p>{focused.notes}</p>}</div>}
        <div className="goal-milestone-heading"><div><h3>Your milestones</h3><p>Turn each small action into a win.</p></div><b>{focusSteps.filter(s => s.done).length} / {focusSteps.length}</b></div>
        <div className="goal-milestone-list">
          {focusSteps.map((s, index) => <label className={`goal-milestone ${s.done ? 'checked' : ''}`} key={s.id}><input type="checkbox" checked={s.done} onChange={() => void run(() => updateOwned('goal_steps', s.id, { done: !s.done }))}/><span className="goal-milestone-index">{String(index + 1).padStart(2, '0')}</span><span className="goal-milestone-name">{s.title}</span><button type="button" className="plain goal-milestone-remove" aria-label={`Delete milestone ${s.title}`} onClick={e => { e.preventDefault(); void run(() => removeOwned('goal_steps', s.id)); }}>×</button></label>)}
          {!focusSteps.length && <p className="goal-milestone-empty">Your path starts here. Add your first practical step below.</p>}
        </div>
        <form className="goal-milestone-add" onSubmit={e => { e.preventDefault(); if (!newStep.trim()) return; const title = newStep.trim(); setNewStep(''); void run(() => saveOwned('goal_steps', { goal_id: focused.id, title, done: false })); }}><input value={newStep} onChange={e => setNewStep(e.target.value)} placeholder="What's the next small step?"/><button className="btn" disabled={!newStep.trim()}>+ Add step</button></form>
        {!focusSteps.length && splitItems(focused.notes ?? '').length >= 2 && <button className="chip" onClick={() => void run(() => upsertMany('goal_steps', splitItems(focused.notes ?? '').map(title => ({ goal_id: focused.id, title, done: false }))))}>Turn notes into a checklist</button>}
        {!focusSteps.length && <div className="goal-manual"><span>Or set progress manually</span><button className="chip" onClick={() => void run(() => updateOwned('goals', focused.id, { completion_percentage: Math.max(0, focusProgress - 10) }))}>−10%</button><button className="chip" onClick={() => void run(() => updateOwned('goals', focused.id, { completion_percentage: Math.min(100, focusProgress + 10) }))}>+10%</button></div>}
        <div className="goal-focus-footer"><button className="chip" onClick={() => void run(() => updateOwned('goals', focused.id, { status: focused.status === 'paused' ? 'active' : 'paused' }))}>{focused.status === 'paused' ? '▶ Resume' : 'Ⅱ Pause'}</button><button className="chip" onClick={() => void run(() => updateOwned('goals', focused.id, { status: focused.status === 'archived' ? 'active' : 'archived' }))}>{focused.status === 'archived' ? '↺ Restore' : 'Archive'}</button>{!completed(focused) && <button className="chip on" onClick={() => void run(() => updateOwned('goals', focused.id, { status: 'completed', completion_percentage: 100 }))}>✓ Finish goal</button>}<button className="plain goal-delete" onClick={() => remove(focused)}>Delete goal</button></div>
      </article>}
    </div>
  </section>;
}
