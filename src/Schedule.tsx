import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { listOwned, saveOwned } from './lib/api';
import { notify } from './lib/notify';
import { isoToday } from './lib/planning';
import { requiredBlocks, requiredCompletion } from './lib/studySchedule';
import { failure, shift, store } from './util';

export type Mode = 'home' | 'college';
export type Block = { id: string; time: string; starts: string; ends?: string; title: string; kind?: 'study' | 'break' | 'stack' | 'college'; optional?: boolean; focus?: 'academic' | 'fullstack' | 'college' | 'optional' };
export type DayRecord = { id?: string; entry_date: string; mode: Mode; completed: string[]; targets: { title: string; done: boolean; time?: string; end?: string }[]; board_note: string; board_path: string | null; day_blocks?: Block[] | null };
export const HOME: Block[] = [
  { id: 'wake', time: '5:30–6:00 AM', starts: '05:30', title: 'Wake up and freshen up' },
  { id: 'exercise', time: '6:00–7:00 AM', starts: '06:00', title: 'Workout / running' },
  { id: 'morning', time: '7:00–9:00 AM', starts: '07:00', title: 'Bath, breakfast and cooking' },
  { id: 'ready', time: '9:00–9:30 AM', starts: '09:00', title: 'Prepare your study table' },
  { id: 'study1', time: '9:30–11:00 AM', starts: '09:30', title: 'Study session 1 · highest-priority subject', kind: 'study' },
  { id: 'break1', time: '11:00–11:10 AM', starts: '11:00', title: 'Short break', kind: 'break' },
  { id: 'study2', time: '11:10 AM–12:40 PM', starts: '11:10', title: 'Study session 2 · DU / IGNOU', kind: 'study' },
  { id: 'lunch', time: '12:40–1:40 PM', starts: '12:40', title: 'Lunch and rest (one hour)', kind: 'break' },
  { id: 'study3', time: '1:40–3:10 PM', starts: '13:40', title: 'Study session 3 · practicals / assignments', kind: 'study' },
  { id: 'break2', time: '3:10–3:20 PM', starts: '15:10', title: 'Short break', kind: 'break' },
  { id: 'study4', time: '3:20–4:50 PM', starts: '15:20', title: 'Study session 4 · practice questions', kind: 'study' },
  { id: 'review', time: '4:50–5:00 PM', starts: '16:50', title: 'Review today’s study', kind: 'study' },
  { id: 'free', time: '5:00–6:00 PM', starts: '17:00', title: 'Free time / unfinished work', kind: 'break' },
  { id: 'dinner', time: '6:00–8:00 PM', starts: '18:00', title: 'Cooking, dinner and cleaning' },
  { id: 'reset', time: '8:00–8:30 PM', starts: '20:00', title: 'Rest and prepare for coding', kind: 'break' },
  { id: 'fullstack', time: '8:30–10:30 PM', starts: '20:30', title: 'Full-stack development · learn and build', kind: 'stack' },
  { id: 'tomorrow', time: '10:30–10:40 PM', starts: '22:30', title: 'Set tomorrow’s three goals' },
  { id: 'sleep', time: '10:40–11:00 PM', starts: '22:40', title: 'Wind down and sleep' },
];
export const COLLEGE: Block[] = [
  { id: 'wake', time: '6:00–6:15 AM', starts: '06:00', title: 'Wake up and freshen up' },
  { id: 'exercise', time: '6:15–6:45 AM', starts: '06:15', title: 'Short workout' },
  { id: 'morning', time: '6:45–8:00 AM', starts: '06:45', title: 'Bath, breakfast, cooking and packing' },
  { id: 'college', time: '8:00 AM–5:30 PM', starts: '08:00', title: 'College + travel (including classes)', kind: 'study' },
  { id: 'free', time: '5:30–6:00 PM', starts: '17:30', title: 'Rest after college', kind: 'break' },
  { id: 'dinner', time: '6:00–8:00 PM', starts: '18:00', title: 'Cooking and dinner' },
  { id: 'reset', time: '8:00–8:30 PM', starts: '20:00', title: 'Rest and prepare for coding', kind: 'break' },
  { id: 'fullstack', time: '8:30–10:30 PM', starts: '20:30', title: 'Full-stack development · learn and build', kind: 'stack' },
  { id: 'tomorrow', time: '10:30–10:40 PM', starts: '22:30', title: 'Set tomorrow’s three goals' },
  { id: 'sleep', time: '10:40–11:00 PM', starts: '22:40', title: 'Wind down and sleep' },
];

const PERSONAL_ACCOUNT_ID = '5890ff3f-45f5-4b14-9eb5-9e99cf2d7cfc';
let scheduleUserId = '';
export function setScheduleUser(id: string) {
  scheduleUserId = id;
  if (id === PERSONAL_ACCOUNT_ID && store.get('daymark-reset-20261205-' + id) !== 'done') {
    try {
      for (const name of Object.keys(localStorage)) {
        if (name.startsWith(`daymark-schedule-${id}-`) || name === 'daymark-budget' || name.startsWith('daymark-mood-')) localStorage.removeItem(name);
      }
      store.set('daymark-reset-20261205-' + id, 'done');
    } catch { /* Cloud data is still authoritative when available. */ }
  }
}
export const isPersonalSunday = (date: string) => scheduleUserId === PERSONAL_ACCOUNT_ID && new Date(`${date}T12:00:00`).getDay() === 0;
export const isPersonalOpenDay = (date: string) => scheduleUserId === PERSONAL_ACCOUNT_ID && [0, 5].includes(new Date(`${date}T12:00:00`).getDay());
const removedPractice = '1 page rule · record, write and explain what i studied';
const visibleRecord = (record: DayRecord): DayRecord => scheduleUserId === PERSONAL_ACCOUNT_ID ? { ...record, targets: (record.targets ?? []).filter(t => t.title.trim().toLowerCase() !== removedPractice && !/^csa\b/i.test(t.title.trim())) } : record;
const defaultRecord = (date: string): DayRecord => ({ entry_date: date, mode: 'home', completed: [], targets: scheduleUserId === PERSONAL_ACCOUNT_ID && date >= '2026-12-09' && date >= isoToday() ? [{ title: 'Record yourself · English practice', done: false }, { title: 'Workout or movement', done: false }] : [], board_note: '', board_path: null });
const key = (date: string) => `daymark-schedule-${scheduleUserId}-${date}`;
type Templates = Record<Mode, Block[]>;
export function blocksForDay(date: string, record: DayRecord | undefined, templates: Templates): Block[] {
  const fallback = date < '2026-12-22' && isPersonalOpenDay(date) ? [] : templates[record?.mode ?? 'home'];
  const showAll = scheduleUserId === PERSONAL_ACCOUNT_ID && date >= '2026-12-22';
  return validBlocks(record?.day_blocks ?? fallback).filter(b => { if (isPersonalSunday(date) && date >= '2026-12-22') return b.kind === 'stack'; return b.kind === 'study' || b.kind === 'stack' || (showAll && (b.kind === 'college' || b.kind === 'break')); });
}
const emptyTemplates = (): Templates => ({ home: [], college: [] });
const templateKey = (mode: Mode) => `daymark-routine-${scheduleUserId}-${mode}`;
const readTemplates = (): Templates => {
  try { return { home: JSON.parse(store.get(templateKey('home')) || '[]'), college: JSON.parse(store.get(templateKey('college')) || '[]') }; }
  catch { return emptyTemplates(); }
};
const writeTemplates = (templates: Templates) => {
  (['home', 'college'] as Mode[]).forEach(mode => store.set(templateKey(mode), JSON.stringify(templates[mode])));
  window.dispatchEvent(new Event('daymark-routines-changed'));
};
export async function loadRoutineTemplates(): Promise<Templates> {
  const local = readTemplates();
  try {
    const cloud = await listOwned<{ mode: Mode; blocks: Block[] }>('schedule_templates');
    const hasLocal = store.get(templateKey('home')) !== null || store.get(templateKey('college')) !== null;
    if (cloud.length) {
      for (const row of cloud) if (row.mode === 'home' || row.mode === 'college') local[row.mode] = validBlocks(row.blocks ?? []);
      writeTemplates(local);
    } else if (hasLocal) {
      // A successful empty cloud read means routines were cleared on this account.
      // Discard older device caches so they cannot restore deleted routines.
      const empty = emptyTemplates();
      writeTemplates(empty);
      return empty;
    } else if (!hasLocal) {
      const history = await listOwned<DayRecord>('schedule_days').catch(() => []);
      // Accounts with existing records retain the original routines on upgrade.
      // New accounts get empty templates instead.
      const initial: Templates = history.length && scheduleUserId === PERSONAL_ACCOUNT_ID ? { home: HOME, college: COLLEGE } : emptyTemplates();
      writeTemplates(initial);
      for (const mode of ['home', 'college'] as Mode[]) {
        try { await saveOwned('schedule_templates', { mode, blocks: initial[mode] }, 'user_id,mode'); }
        catch { /* Keep personal local routine until the SQL migration runs. */ }
      }
      return initial;
    }
  } catch { /* Existing deployments can use scoped local routines until migrated. */ }
  return local;
}
function formatTime(time: string) {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
const displayTime = (block: Block) => block.ends ? `${formatTime(block.starts)} – ${formatTime(block.ends)}` : block.time;
function validBlocks(blocks: Block[]) {
  return blocks.filter(b => typeof b.id === 'string' && typeof b.title === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.starts)).sort((a, b) => a.starts.localeCompare(b.starts));
}
function cached(date: string): DayRecord {
  try { return visibleRecord({ ...defaultRecord(date), ...JSON.parse(store.get(key(date)) || '{}'), entry_date: date }); }
  catch { return defaultRecord(date); }
}
export async function loadScheduleHistory(): Promise<DayRecord[]> {
  const local: DayRecord[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const name = localStorage.key(i) || '';
      if (name.startsWith(`daymark-schedule-${scheduleUserId}-`) && /\d{4}-\d{2}-\d{2}$/.test(name)) local.push(cached(name.slice(-10)));
    }
  } catch { /* Device storage may be restricted. */ }
  try {
    const cloud = await listOwned<DayRecord>('schedule_days');
    return cloud.map(visibleRecord);
  } catch { return local; }
}
function saveCache(row: DayRecord) {
  store.set(key(row.entry_date), JSON.stringify(row));
  window.dispatchEvent(new Event('daymark-schedule-changed'));
}

/** Notifications run only while the website is open; background push needs a server. */
export function useScheduleReminders() {
  useEffect(() => {
    let busy = false;
    let desktop: Notification | null = null;
    let desktopTag = '';
    const check = async () => {
      if (store.get('daymark-reminders') !== 'yes') {
        desktop?.close(); desktop = null;
        if ('serviceWorker' in navigator && import.meta.env.PROD) {
          void navigator.serviceWorker.ready.then(reg => reg.getNotifications()).then(items => items.filter(n => n.tag.startsWith('daymark-active-') || n.tag.startsWith('daymark-goal-')).forEach(n => n.close())).catch(() => undefined);
        }
        return;
      }
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      if (busy) return;
      busy = true;
      try {
      const now = new Date();
      const date = isoToday();
      const row = cached(date);
      const blocks = blocksForDay(date, row, readTemplates());
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const active = blocks.reduce((found, b, index) => {
        const [h, m] = b.starts.split(':').map(Number);
        return h * 60 + m <= currentMinutes ? index : found;
      }, -1);
      const activeEnd = active >= 0 ? (blocks[active].ends ?? blocks[active + 1]?.starts ?? '23:00') : '00:00';
      const [endH, endM] = activeEnd.split(':').map(Number);
      const block = active >= 0 && currentMinutes < endH * 60 + endM && !row.completed.includes(blocks[active].id) ? blocks[active] : null;
      const tag = block ? `daymark-active-${date}-${block.id}` : '';
      const [hour, minute] = block?.starts.split(':').map(Number) ?? [0, 0];
      const minutesInBlock = block ? currentMinutes - hour * 60 - minute : 0;
      const exactReminder = Boolean(block && (minutesInBlock === 0 || (minutesInBlock > 0 && minutesInBlock % 60 === 0)));
      const hourlyKey = `daymark-hourly-${tag}-${minutesInBlock}`;
      const hourlyReminder = exactReminder && !store.get(hourlyKey);
      const lastKey = `daymark-last-notified-${tag}`;
      const lastAt = Number(store.get(lastKey) || '0');
      const title = block ? `Daymark · ${displayTime(block)}` : '';
      const body = block?.id === 'tomorrow' ? 'Before sleeping, write tomorrow’s top goals.' : `${block?.title ?? ''} · This is your current activity.`;
      if ('serviceWorker' in navigator && import.meta.env.PROD) {
        try {
          const registration = await navigator.serviceWorker.ready;
          const notifications = await registration.getNotifications();
          notifications.filter(n => n.tag.startsWith('daymark-active-') && n.tag !== tag).forEach(n => n.close());
          if (!tag) notifications.filter(n => n.tag.startsWith('daymark-active-')).forEach(n => n.close());
          const exists = notifications.some(n => n.tag === tag);
          // A swiped-away alert can reappear while the app runs, but the OS
          // always retains final control over notifications.
          if (block && (hourlyReminder || (!exists && Date.now() - lastAt >= 60_000))) {
            const options = { body, tag, renotify: true, icon: '/icon-192.png', requireInteraction: true };
            await registration.showNotification(title, options);
            store.set(lastKey, String(Date.now()));
            if (hourlyReminder) store.set(hourlyKey, 'sent');
          }
          notifications.filter(n => n.tag.startsWith('daymark-goal-')).forEach(n => n.close());
        } catch { /* Browser/OS may refuse notifications. */ }
      } else {
        if (desktop && desktopTag !== tag) { desktop.close(); desktop = null; }
        if (block && (hourlyReminder || (!desktop && Date.now() - lastAt >= 60_000))) {
          desktop?.close();
          const created = new Notification(title, { body, tag, icon: '/icon-192.png', requireInteraction: true });
          desktop = created;
          desktopTag = tag;
          created.onclose = () => { if (desktop === created) desktop = null; };
          store.set(lastKey, String(Date.now()));
          if (hourlyReminder) store.set(hourlyKey, 'sent');
        }
      }
      if (currentMinutes === 20 * 60 + 30 && row.targets.some(t => !t.done) && !store.get(`daymark-stack-toast-${date}`)) {
        store.set(`daymark-stack-toast-${date}`, 'sent');
        notify('Full-stack time! Remember today’s goals.');
      }
      } finally { busy = false; }
    };
    void check();
    void loadRoutineTemplates().then(() => check());
    const interval = window.setInterval(() => void check(), 30_000);
    const changed = () => void check();
    window.addEventListener('daymark-schedule-changed', changed);
    window.addEventListener('daymark-routines-changed', changed);
    document.addEventListener('visibilitychange', changed);
    return () => { window.clearInterval(interval); window.removeEventListener('daymark-schedule-changed', changed); window.removeEventListener('daymark-routines-changed', changed); document.removeEventListener('visibilitychange', changed); desktop?.close(); };
  }, []);
}

export function Schedule({ date, isPersonalAccount }: { date: string; isPersonalAccount: boolean }) {
  const [record, setRecord] = useState<DayRecord>(() => cached(date));
  const [templates, setTemplates] = useState<Templates>(() => readTemplates());
  const [editingRoutine, setEditingRoutine] = useState(false);
  const [editScope, setEditScope] = useState<'day' | 'routine'>('day');
  const [editBlockId, setEditBlockId] = useState<string | null>(null);
  const [draftBlock, setDraftBlock] = useState({ title: '', starts: '09:00', ends: '10:00', kind: 'study' });
  const [newGoal, setNewGoal] = useState('');
  const [message, setMessage] = useState('');
  const [syncReady, setSyncReady] = useState(true);
  const suggestions = ['Record yourself · English practice', 'Workout or movement'].filter(title => !record.targets.some(t => t.title.trim().toLowerCase() === title.toLowerCase()));
  const openDay = date < '2026-12-22' && isPersonalOpenDay(date);
  const blocks = blocksForDay(date, record, templates);
  const { done: completed, total: requiredTotal, percent: progress } = requiredCompletion(blocks, record.completed);
  const remaining = useMemo(() => requiredBlocks(blocks).find(b => !record.completed.includes(b.id)), [blocks, record.completed]);
  const isPastDay = date < isoToday();


  useEffect(() => {
    let alive = true;
    void loadRoutineTemplates().then(resolved => { if (alive) setTemplates(resolved); }).catch(err => { if (alive) setMessage(failure(err)); });
    return () => { alive = false; };
  }, []);
  async function saveTemplate(mode: Mode, nextBlocks: Block[]) {
    if (date < isoToday()) { setMessage('Changes to a past day can only apply to that day.'); return; }
    const hidden = templates[mode].filter(b => !b.kind);
    const next = { ...templates, [mode]: validBlocks([...hidden, ...nextBlocks]) };
    setTemplates(next);
    writeTemplates(next);
    try { await saveOwned('schedule_templates', { mode, blocks: next[mode] }, 'user_id,mode'); }
    catch { setMessage('Routine saved on this device. Run the new schedule_templates SQL in Supabase to sync privately across devices.'); }
  }
  function restoreStudyRoutine() {
    const restored: Block[] = [
      { id: crypto.randomUUID(), title: 'Study session 1', starts: '10:00', ends: '11:40', time: '10:00 AM – 11:40 AM', kind: 'study' },
      { id: crypto.randomUUID(), title: 'Study session 2', starts: '12:10', ends: '14:00', time: '12:10 PM – 2:00 PM', kind: 'study' },
      { id: crypto.randomUUID(), title: 'Study session 3', starts: '14:15', ends: '15:45', time: '2:15 PM – 3:45 PM', kind: 'study' },
      { id: crypto.randomUUID(), title: 'Study session 4', starts: '16:00', ends: '17:30', time: '4:00 PM – 5:30 PM', kind: 'study' },
      { id: crypto.randomUUID(), title: 'Full-stack development · learn and build', starts: '20:30', ends: '22:30', time: '8:30 PM – 10:30 PM', kind: 'stack' },
    ];
    void saveTemplate(record.mode, restored);
  }
  function startEditing(block?: Block, index?: number) {
    setEditBlockId(block?.id ?? null);
    setDraftBlock(block ? {
      title: block.title, starts: block.starts,
      ends: block.ends ?? blocks[(index ?? -1) + 1]?.starts ?? '23:00',
      kind: block.kind ?? '',
    } : { title: '', starts: '09:00', ends: '10:00', kind: 'study' });
    setEditingRoutine(true);
  }
  function commitBlock(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draftBlock.title.trim() || draftBlock.ends <= draftBlock.starts) { setMessage('Add a title and make the finish time later than the start time.'); return; }
    const originalBlock = blocks.find(b => b.id === editBlockId);
    const newBlock: Block = { ...originalBlock, id: editBlockId ?? crypto.randomUUID(), starts: draftBlock.starts, ends: draftBlock.ends, time: `${formatTime(draftBlock.starts)} – ${formatTime(draftBlock.ends)}`, title: draftBlock.title.trim(), ...(draftBlock.kind ? { kind: draftBlock.kind as Block['kind'] } : {}) };
    const scope = date < isoToday() || openDay ? 'day' : editScope;
    const source = scope === 'day' ? blocks : validBlocks(templates[record.mode]).filter(b => !!b.kind);
    const other = source.filter(b => b.id !== editBlockId);
    if (scope === 'day') void persist({ ...record, day_blocks: validBlocks([...other, newBlock]) });
    else void saveTemplate(record.mode, [...other, newBlock]);
    setEditingRoutine(false); setEditBlockId(null); setMessage('');
  }

  const load = useCallback(async (day: string) => {
    setRecord(cached(day));
    setMessage('');
    try {
      const rows = await listOwned<DayRecord>('schedule_days');
      const cloud = rows.find(r => r.entry_date === day);
      if (cloud) { const visible = visibleRecord(cloud); setRecord(visible); saveCache(visible); }
      else { const fresh = defaultRecord(day); setRecord(fresh); saveCache(fresh); }
      setSyncReady(true);
    } catch { setSyncReady(false); setMessage('Schedule is saved on this device. Run the new Supabase SQL migration to sync between devices.'); }
  }, []);
  useEffect(() => { setEditingRoutine(false); setEditScope('day'); setEditBlockId(null); void load(date); }, [date, load]);

  async function persist(next: DayRecord) {
    if (next.entry_date !== date || next.entry_date < shift(isoToday(), -1)) { setMessage('Only today and yesterday can be changed.'); return; }
    setRecord(next);
    saveCache(next);
    if (!syncReady) return;
    try {
      const cloud = (await listOwned<DayRecord>('schedule_days')).find(row => row.entry_date === next.entry_date);
      await saveOwned('schedule_days', { entry_date: next.entry_date, mode: next.mode, completed: next.completed, targets: next.targets, board_note: cloud?.board_note ?? next.board_note, board_path: cloud?.board_path ?? next.board_path, day_blocks: next.day_blocks ?? null }, 'user_id,entry_date');
      // Refresh derived reflection views after the cloud row is current too.
      saveCache(next);
    } catch (err) { setSyncReady(false); setMessage(`Saved on this device only. Cloud sync needs setup: ${failure(err)}`); }
  }
  function toggleBlock(block: Block, done: boolean) {
    const next = { ...record, completed: done ? [...record.completed, block.id] : record.completed.filter(id => id !== block.id) };
    void persist(next);
    if (done) {
      const upcoming = requiredBlocks(blocks).find(b => !next.completed.includes(b.id));
      if (upcoming) notify(`Checked ✓ · Next: ${upcoming.time} — ${upcoming.title}`);
    }
  }

  return <section className="schedule-page">
    <div className="daily-workspace"><article className="panel focus-plan">
      <div className="focus-plan-head"><div><p className="kicker">02 · CHOOSE YOUR FOCUS</p><h2>Three things that matter.</h2><p>Choose up to three meaningful priorities. Progress counts, even if your day changes.</p></div><span>{record.targets.filter(t => t.done).length} / {record.targets.length} done</span></div>
      {isPersonalAccount && record.targets.length < 3 && suggestions.length > 0 && <div className="daily-suggestions"><strong>DAILY PRACTICE</strong><p>Pick what fits today. Your checked and unchecked priorities appear in Review.</p>{suggestions.map(title => <button type="button" className="chip" key={title} disabled={record.targets.length >= 3 || record.targets.some(t => t.title.toLowerCase() === title.toLowerCase())} onClick={() => void persist({ ...record, targets: [...record.targets, { title, done: false }] })}>+ {title}</button>)}</div>}
      <form className="priority-simple" onSubmit={e => { e.preventDefault(); if (!newGoal.trim() || record.targets.length >= 3) return; void persist({ ...record, targets: [...record.targets, { title: newGoal.trim(), done: false }] }); setNewGoal(''); }}><input aria-label="New daily priority" placeholder="What would make today meaningful?" value={newGoal} onChange={e => setNewGoal(e.target.value)} required disabled={record.targets.length >= 3}/><button className="btn" disabled={record.targets.length >= 3}>+ Add priority</button></form>
      <div className="priority-list">{record.targets.map((t, i) => <div className={`priority-item ${t.done ? 'is-finished' : ''}`} key={i}><input aria-label={`Complete ${t.title}`} type="checkbox" checked={t.done} onChange={() => void persist({ ...record, targets: record.targets.map((x, ix) => ix === i ? { ...x, done: !x.done } : x) })}/><div><b>{t.title}</b></div><button className="plain" aria-label={`Remove ${t.title}`} onClick={() => void persist({ ...record, targets: record.targets.filter((_, ix) => ix !== i) })}>×</button></div>)}</div>{!record.targets.length && <p className="priority-empty">✦ Start small. One priority is enough.</p>}
    </article>
    <section className="optional-routine"><header className="routine-intro"><small>03 · YOUR STUDY WINDOWS</small><h2>Time to go deeper.</h2><p>Use these study windows as a guide. When practicals or life interrupt, adjust and pick up again.</p></header>
    <div className="routine-manage-bar"><div><b>My routine</b><p>Adjust a session for this date, or change your recurring routine.</p>{!isPersonalAccount && <label>Day type <select aria-label="Day type" value={record.mode} onChange={e => { const mode = e.target.value as Mode; if (mode === record.mode) return; if (record.day_blocks && !window.confirm('Switching day type replaces this date’s custom timetable. Continue?')) return; void persist({ ...record, mode, day_blocks: null }); }}><option value="home">Home day</option><option value="college">College day</option></select></label>}</div><button className="chip on" onClick={() => { setEditingRoutine(v => !v); setEditBlockId(null); setEditScope('day'); }}>{editingRoutine ? 'Close editor' : '✎ Edit timetable'}</button></div>
    {editingRoutine && <section className="panel routine-editor">
      <div className="schedule-section-heading"><h2>{editBlockId ? 'Edit this activity' : 'Add an activity'}</h2><span>{isPersonalAccount ? 'Your timetable' : record.mode === 'home' ? 'Home day' : 'College day'}</span></div>
      <label className="routine-scope"><span>APPLY CHANGES TO</span><select value={isPastDay || openDay ? 'day' : editScope} onChange={e => { setEditScope(e.target.value as 'day' | 'routine'); setEditBlockId(null); }}><option value="day">This day only</option>{!isPastDay && !openDay && <option value="routine">{isPersonalAccount ? 'Every day' : `Every ${record.mode} day`}</option>}</select></label>
      <form className="routine-edit-form" onSubmit={commitBlock}>
        <label>Activity title<input value={draftBlock.title} onChange={e => setDraftBlock(v => ({ ...v, title: e.target.value }))} placeholder="e.g. Study Python or morning workout" required maxLength={150}/></label>
        <label>Starts at<input type="time" required value={draftBlock.starts} onChange={e => setDraftBlock(v => ({ ...v, starts: e.target.value }))}/></label>
        <label>Ends at<input type="time" required value={draftBlock.ends} onChange={e => setDraftBlock(v => ({ ...v, ends: e.target.value }))}/></label>
        <label>Activity type<select value={draftBlock.kind} onChange={e => setDraftBlock(v => ({ ...v, kind: e.target.value }))}><option value="study">Study</option><option value="stack">Full-stack / coding</option><option value="college">College work</option><option value="break">Break / transition</option></select></label>
        <button className="btn">{editBlockId ? 'Save changes' : '+ Add activity'}</button>
        {editBlockId && <button type="button" className="chip" onClick={() => startEditing()}>Cancel edit</button>}
      </form>
      <p className="schedule-help">{isPastDay || openDay || editScope === 'day' ? 'Changes affect only the selected date.' : 'Changes affect your recurring routine on days without a custom timetable.'}</p>
    </section>}
    <div className="schedule-summary">
      <article className="stat"><b>{progress}%</b><span>Schedule complete</span></article>
      <article className="stat"><b>{completed}/{requiredTotal}</b><span>Required activities checked</span></article>
      <article className="stat"><b>{record.targets.filter(t => t.done).length}/{record.targets.length}</b><span>Daily goals achieved</span></article>
    </div>
    <div className="progress"><i style={{ width: `${progress}%` }} /></div>
    <div className="schedule-columns">
      <article className="panel schedule-list"><div className="schedule-section-heading"><h2>{isPersonalAccount ? 'Your study routine' : record.mode === 'home' ? 'Your home-day routine' : 'Your college-day routine'}</h2><span>{!blocks.length ? 'Create your own timetable below' : remaining ? `Next to check: ${remaining.title}` : 'Everything completed!'}</span></div>
        {!blocks.length && <div className="routine-empty"><span>✦</span><h3>Your day, your rhythm.</h3><p>{openDay ? 'Your day is open. Add an activity for this day whenever you want.' : `You haven't created a ${record.mode} routine yet. Add your first activity, choose a time, and Daymark will build your timetable.`}</p><button className="btn" onClick={() => startEditing()}>+ Create my timetable</button>{!openDay && record.mode === 'home' && !isPastDay && <button className="chip" onClick={restoreStudyRoutine}>Restore previous study routine</button>}</div>}
        {blocks.map((b, i) => <div key={b.id} className="routine-block-line"><label className={`schedule-block ${b.id} ${record.completed.includes(b.id) ? 'finished' : ''} ${b.kind || ''}`}>
          {b.kind !== 'break' && <input type="checkbox" checked={record.completed.includes(b.id)} onChange={e => toggleBlock(b, e.target.checked)} />}
          <span className="schedule-time">{displayTime(b)}</span><span className="schedule-name">{b.title}{b.optional && <small> · Optional</small>}</span>
        </label>{editingRoutine && <div className="routine-row-actions"><button className="chip" onClick={() => startEditing(b, i)}>Edit</button><button className="chip danger-chip" onClick={() => { const scope = date < isoToday() ? 'day' : editScope; if (window.confirm(`Delete “${b.title}” ${scope === 'day' ? 'for this day only' : 'from your recurring routine'}?`)) { if (scope === 'day') void persist({ ...record, day_blocks: blocks.filter(x => x.id !== b.id), completed: record.completed.filter(id => id !== b.id) }); else void saveTemplate(record.mode, templates[record.mode].filter(x => x.id !== b.id)); } }}>Delete</button></div>}</div>)}
      </article>
    </div>
    </section></div>
    {message && <p className="schedule-message" role="status">{message}</p>}
  </section>;
}

