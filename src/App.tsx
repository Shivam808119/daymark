import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { clearMyData, clearDayHistory, getReflection, listOwned, saveReflection, saveOwned, removeOwned } from './lib/api';
import { isoToday } from './lib/planning';
import { isConfigured, supabase } from './lib/supabase';
import type { Reflection } from './lib/types';
import { Backup } from './Backup';
import { AdminConsole } from './AdminConsole';
import { Books } from './Books';
import { Expenses } from './Expenses';
import { Goals } from './Goals';
import { PlanningBoard } from './PlanningBoard';
import { Nutrition, NutritionDaily } from './Nutrition';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { InstallCard } from './Install';
import { Review } from './Review';
import { Schedule, loadScheduleHistory, setScheduleUser, useScheduleReminders } from './Schedule';
import { Search } from './Search';
import { Title, Toaster } from './ui';
import { Weekly } from './Weekly';
import { failure, greeting, longDate, parse, shift, shortDate, store } from './util';
import type { Page } from './util';

const PERSONAL_ACCOUNT_ID = '5890ff3f-45f5-4b14-9eb5-9e99cf2d7cfc';

type Theme = 'light' | 'dark';

function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setThemeState] = useState<Theme>(() => {
    const saved = store.get('daymark-theme');
    return saved === 'dark' || saved === 'light' ? saved : window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  return [theme, t => { store.set('daymark-theme', t); setThemeState(t); }];
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [theme, setTheme] = useTheme();
  const [recovering, setRecovering] = useState(false);
  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(r => setSession(r.data.session));
    const sub = supabase.auth.onAuthStateChange((event, next) => { if (event === 'PASSWORD_RECOVERY') setRecovering(true); setSession(next); });
    return () => sub.data.subscription.unsubscribe();
  }, []);
  if (!isConfigured) return <main className="setup"><b>DAYMARK</b><h1>Connect your private diary.</h1><p>Add Supabase values to <code>.env</code>, then restart the development server.</p></main>;
  if (recovering) return <ResetPassword onDone={() => setRecovering(false)} />;
  return session ? <Layout userId={session.user.id} userName={session.user.user_metadata?.full_name || session.user.user_metadata?.name || session.user.email?.split('@')[0] || 'there'} theme={theme} setTheme={setTheme} /> : <Auth />;
}

function Auth() {
  const [signup, setSignup] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      if (forgot) {
        const { error } = await supabase!.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' });
        if (error) throw error;
        setMessage('If an account exists for this address, check your email for a password reset link.');
        return;
      }
      const result = signup
        ? await supabase!.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
        : await supabase!.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      setMessage(signup ? 'Check your email to confirm your account.' : '');
    } catch (err) { setMessage(failure(err)); }
  }
  return <main className="auth"><section><span className="orb">D</span><p className="kicker" style={{ color: '#b9cbbc' }}>DAYMARK</p><h1>Make space<br/>for a better day.</h1><blockquote>“Small days become a life.”</blockquote><ul><li>Follow your daily study timetable</li><li>Track goals and reflect on your progress</li><li>Keep your books, notes and money organized</li></ul></section>
    <form onSubmit={submit}><p className="kicker">WELCOME</p><h2>{forgot ? 'Reset your password' : signup ? 'Start your diary' : 'Welcome back'}</h2><label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>{!forgot && <label>Password<input type="password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required /></label>}<button className="btn">{forgot ? 'Send reset link' : signup ? 'Create account' : 'Enter Daymark'}</button>{message && <small className="error">{message}</small>}{!signup && <button className="plain" type="button" onClick={() => { setForgot(!forgot); setMessage(''); }}>{forgot ? 'Back to sign in' : 'Forgot password?'}</button>}{!forgot && <button className="plain" type="button" onClick={() => { setSignup(!signup); setMessage(''); }}>{signup ? 'Already have an account? Sign in' : 'New here? Create an account'}</button>}</form>
  </main>;
}

function ResetPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (password !== confirm) { setMessage('Passwords do not match.'); return; }
    const { error } = await supabase!.auth.updateUser({ password });
    if (error) { setMessage(failure(error)); return; }
    onDone();
  }
  return <main className="auth"><section><span className="orb">D</span><h1>Choose a new password.</h1><p>Use at least eight characters.</p></section><form onSubmit={submit}><h2>Reset password</h2><label>New password<input type="password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required autoComplete="new-password"/></label><label>Confirm password<input type="password" minLength={8} value={confirm} onChange={e => setConfirm(e.target.value)} required autoComplete="new-password"/></label><button className="btn">Save new password</button>{message && <small className="error">{message}</small>}</form></main>;
}

const SIDE: [Page, IconName, string][] = [['today', 'today', 'Today'], ['goals', 'goals', 'Goals'], ['nutrition', 'nutrition', 'Nutrition'], ['notices', 'today', 'Notice board'], ['review', 'review', 'Review'], ['week', 'week', 'Weekly'], ['books', 'books', 'Books'], ['expenses', 'expenses', 'Expenses']];
const TABS: [Page, IconName, string][] = [['today', 'today', 'Today'], ['goals', 'goals', 'Goals'], ['books', 'books', 'Books'], ['expenses', 'expenses', 'Money']];
const MORE: [Page, IconName, string][] = [['nutrition', 'nutrition', 'Nutrition'], ['notices', 'today', 'Notice board'], ['review', 'review', 'Review'], ['week', 'week', 'Weekly'], ['settings', 'settings', 'Settings']];
const TITLES: Record<Page, string> = { nutrition: 'Nutrition', today: 'Today', schedule: 'Today', goals: 'Goals', planning: 'Plan', calendar: 'Calendar', notices: 'Notice board', review: 'Review', week: 'Weekly summary', books: 'Library', expenses: 'Expenses', settings: 'Settings', admin: 'Administration' };

function Layout({ userId, userName, theme, setTheme }: { userId: string; userName: string; theme: Theme; setTheme: (t: Theme) => void }) {
  setScheduleUser(userId);
  useScheduleReminders();
  const [nav, setNav] = useState<{ page: Page; date: string | null }>({ page: 'today', date: null });
  const [more, setMore] = useState(false);
  const [searching, setSearching] = useState(false);
  const [notificationPrompt, setNotificationPrompt] = useState(() => !store.get('daymark-notification-asked'));
  const page = nav.page;
  const go = (p: Page, date: string | null = null) => { setNav({ page: p, date }); setMore(false); setSearching(false); window.scrollTo({ top: 0 }); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearching(v => !v); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const toggleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark');
  return <div className="layout">
    <aside><h2 className="brand"><span className="orb">D</span><span>daymark</span></h2><button className="side-search" onClick={() => setSearching(true)}><Icon n="search" size={17}/><span>Search</span><kbd>Ctrl K</kbd></button><nav>{SIDE.map(([id, icon, label]) => <button key={id} className={page === id ? 'on' : ''} onClick={() => go(id)}><i><Icon n={icon} size={18}/></i>{label}</button>)}</nav>
      <footer><button onClick={toggleTheme}><i><Icon n={theme === 'dark' ? 'sun' : 'moon'} size={18}/></i>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</button><button className={page === 'settings' ? 'on' : ''} onClick={() => go('settings')}><i><Icon n="settings" size={18}/></i>Settings</button><button onClick={() => void supabase?.auth.signOut()}><i><Icon n="logout" size={18}/></i>Sign out</button></footer></aside>
    <header className="topbar"><span className="orb">D</span><b>{TITLES[page]}</b><button onClick={() => setSearching(true)} aria-label="Search"><Icon n="search" size={20}/></button><button onClick={toggleTheme} aria-label="Switch theme"><Icon n={theme === 'dark' ? 'sun' : 'moon'} size={20}/></button></header>
    <main key={`${page}-${nav.date ?? ''}`}>
      {page === 'today' || page === 'schedule' ? <Today startDate={nav.date ?? isoToday()} onGo={go} userName={userName} isPersonalAccount={userId === PERSONAL_ACCOUNT_ID}/>
        : page === 'goals' ? <Goals isPersonalAccount={userId === PERSONAL_ACCOUNT_ID}/>
        : page === 'nutrition' ? <Nutrition/>
        : page === 'notices' ? <PlanningBoard mode="notices"/>
        : page === 'review' ? <Review initialDay={nav.date} onEditDay={d => go('today', d)}/>
        : page === 'week' ? <Weekly/>
        : page === 'books' ? <Books/>
        : page === 'expenses' ? <Expenses/>
        : page === 'admin' && userId === PERSONAL_ACCOUNT_ID ? <AdminConsole/>
        : <Settings theme={theme} setTheme={setTheme}/>}
      {page === 'settings' && userId === PERSONAL_ACCOUNT_ID && <button className="btn ghost" onClick={() => go('admin')}>Open administrator console →</button>}
    </main>
    <div className="tabbar" role="navigation" aria-label="Main">{TABS.map(([id, icon, label]) => <button key={id} className={page === id ? 'on' : ''} onClick={() => go(id)}><Icon n={icon} size={22}/><span>{label}</span></button>)}<button className={more || page === 'review' || page === 'week' || page === 'settings' ? 'on' : ''} onClick={() => setMore(!more)}><Icon n="more" size={22}/><span>More</span></button></div>
    {more && <div className="sheet-wrap" onClick={() => setMore(false)}><div className="sheet more-sheet" role="dialog" aria-label="More" onClick={e => e.stopPropagation()}><div className="more-grid">{MORE.map(([id, icon, label]) => <button key={id} onClick={() => go(id)}><Icon n={icon} size={24}/><span>{label}</span></button>)}<button onClick={() => { setMore(false); setSearching(true); }}><Icon n="search" size={24}/><span>Search</span></button><button onClick={toggleTheme}><Icon n={theme === 'dark' ? 'sun' : 'moon'} size={24}/><span>{theme === 'dark' ? 'Light' : 'Dark'}</span></button><button onClick={() => void supabase?.auth.signOut()}><Icon n="logout" size={24}/><span>Sign out</span></button></div></div></div>}
    {notificationPrompt && <div className="notification-overlay"><div className="notification-dialog" role="dialog" aria-modal="true" aria-labelledby="notification-title"><div className="notification-icon">✦</div><p className="notification-kicker">A LITTLE HELP STAYING ON TRACK</p><h2 id="notification-title">Make room for<br/>what matters.</h2><p>Get a gentle reminder when it’s time for your next routine activity.</p><div className="notification-detail"><span>◷</span><div><strong>On your schedule</strong><small>Reminders work while Daymark is open. Change your preference anytime in Settings.</small></div></div><div className="notification-actions"><button className="btn" onClick={() => { store.set('daymark-notification-asked', 'yes'); setNotificationPrompt(false); if ('Notification' in window) void Notification.requestPermission().then(p => { store.set('daymark-reminders', p === 'granted' ? 'yes' : 'no'); window.dispatchEvent(new Event('daymark-schedule-changed')); }); }}>Enable reminders <span>→</span></button><button className="notification-later" onClick={() => { store.set('daymark-notification-asked', 'yes'); store.set('daymark-reminders', 'no'); setNotificationPrompt(false); }}>Maybe later</button></div></div></div>}
    {searching && <Search onGo={go} onClose={() => setSearching(false)}/>}<Toaster/>
  </div>;
}

function Today({ startDate, onGo, userName, isPersonalAccount }: { startDate: string; onGo: (page: Page) => void; userName: string; isPersonalAccount: boolean }) {
  const [date, setDate] = useState(startDate);
  const [today, setToday] = useState(isoToday);
  useEffect(() => { const timer = window.setInterval(() => setToday(isoToday()), 60_000); return () => window.clearInterval(timer); }, []);
  const daysRemaining = Math.round((Date.parse('2027-12-31T00:00:00Z') - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  const journeyStart = Date.parse('2026-12-16T00:00:00Z');
  const journeyEnd = Date.parse('2027-12-31T00:00:00Z');
  const journeyDays = Math.round((journeyEnd - journeyStart) / 86_400_000) + 1;
  const elapsedDays = Math.max(0, Math.min(journeyDays - 1, Math.round((Date.parse(`${today}T00:00:00Z`) - journeyStart) / 86_400_000)));
  const journeyProgress = today > '2027-12-31' ? 100 : elapsedDays / (journeyDays - 1) * 100;
  const [activity, setActivity] = useState<Set<string>>(new Set());
  useEffect(() => {
    const refresh = () => { void Promise.all([loadScheduleHistory(), listOwned<Reflection>('daily_reflections').catch(() => [])]).then(([days, notes]) => setActivity(new Set([...days.map(d => d.entry_date), ...notes.map(n => n.entry_date)]))); };
    refresh(); window.addEventListener('daymark-schedule-changed', refresh);
    return () => window.removeEventListener('daymark-schedule-changed', refresh);
  }, []);
  let streak = 0;
  let streakDate = activity.has(today) ? today : shift(today, -1);
  while (activity.has(streakDate)) { streak++; streakDate = shift(streakDate, -1); }
  const week = useMemo(() => { const first = shift(date, -parse(date).getDay()); return Array.from({ length: 7 }, (_, i) => shift(first, i)); }, [date]);
  const heading = date === today ? `${greeting()}, ${userName}.` : date < today ? 'Looking back.' : 'Planning ahead.';
  return <section className="today-redesign">
    <header className="hero"><div><p className="kicker">{longDate(date)}</p><h1>{heading}</h1><span>A little focus. A meaningful day.</span></div><div className="hero-side"><span className="chip on">✦ Plan · Study · Reflect</span><div className="datenav"><button onClick={() => setDate(shift(date, -1))} aria-label="Previous day">‹</button><input type="date" value={date} onChange={e => setDate(e.target.value || today)}/><button onClick={() => setDate(shift(date, 1))} aria-label="Next day">›</button>{date !== today && <button className="today-btn" onClick={() => setDate(today)}>Today</button>}</div></div></header>
    <div className="streak-card"><span className="streak-flame" aria-hidden="true">✦</span><div><small>YOUR CONSISTENCY</small><strong>{streak} <span>day{streak === 1 ? '' : 's'} in a row</span></strong><p>{streak ? 'Keep showing up for yourself.' : 'Make today the start of something great.'}</p></div><span className="streak-end">ONE DAY AT A TIME ↗</span></div>
    {isPersonalAccount && <section className="year-path countdown-card" aria-label="Your 2027 focus"><div className="countdown-number"><strong>{daysRemaining < 0 ? '✓' : daysRemaining}</strong><span>{daysRemaining < 0 ? 'MILESTONE PASSED' : `${daysRemaining === 1 ? 'DAY' : 'DAYS'} LEFT`}</span></div><div className="countdown-content"><p className="kicker">YOUR JOURNEY · 31 DECEMBER 2027</p><h2>{daysRemaining < 0 ? 'Your next chapter starts here.' : daysRemaining === 0 ? 'Today is your milestone.' : 'Make today count.'}</h2><p>Choose one meaningful step. Study, build, connect and make room to rest.</p><div className="journey-progress"><div className="journey-stats"><span>{journeyDays} days planned</span><span>{today < '2026-12-16' ? 'Not started' : `Day ${Math.min(elapsedDays + 1, journeyDays)} of ${journeyDays}`}</span><span>{today > '2027-12-31' ? journeyDays : elapsedDays} days passed</span></div><div className="journey-track" role="progressbar" aria-label="Time elapsed in your journey" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(journeyProgress)}><span style={{width: `${journeyProgress}%`}} /></div><div className="journey-dates"><span>16 DEC 2026</span><span>TODAY · {shortDate(today)}</span><span>31 DEC 2027</span></div></div><button className="countdown-link" type="button" onClick={() => onGo('goals')}>See my goals <span aria-hidden="true">↗</span></button></div></section>}
    <div className="strip">{week.map(d => <button key={d} className={`day ${d === date ? 'on' : ''}`} onClick={() => setDate(d)}><small>{parse(d).toLocaleDateString(undefined, { weekday: 'short' })}</small><b>{parse(d).getDate()}</b>{activity.has(d) && <i aria-label="Activity recorded"/>}</button>)}</div>
    {date < today && <p>{date === shift(today, -1) ? 'You can update yesterday’s priorities, timetable and journal. Nutrition is read-only.' : 'This day is read-only. You can edit yesterday and today.'}</p>}
    <fieldset disabled={date < shift(today, -1) || (isPersonalAccount && date < '2026-12-09')} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
    <Schedule date={date} isPersonalAccount={isPersonalAccount}/>
    </fieldset>
    <fieldset disabled={date < shift(today, -1) || (isPersonalAccount && date < '2026-12-09')} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
    <DailyReflection date={date} onSaved={() => undefined}/>
    </fieldset>
    <fieldset disabled={date < today || (isPersonalAccount && date < '2026-12-09')} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
    <NutritionDaily date={date}/>
    </fieldset>
    <ReadingShelf/>
    <button className="btn ghost" style={{ marginTop: 18 }} onClick={() => onGo('review')}>Explore your past days →</button>
  </section>;
}

type ReadingLink = { id: string; title: string; url: string; category: string };
const READING = {
  'Computer science': { intro: 'Build the foundations: how computers work, how software is designed, and how systems communicate.', items: [
    ['START HERE · COURSE', 'Berkeley CS61C', 'Computer architecture, machine structures and low-level systems.', 'https://cs61c.org/'],
    ['FOUNDATIONS · COURSE', 'The Missing Semester', 'Practical command line, tools and version control from MIT.', 'https://missing.csail.mit.edu/'],
    ['SYSTEMS · BLOG', 'Julia Evans', 'Friendly explanations of Linux, networking and debugging.', 'https://jvns.ca/'],
    ['ARCHITECTURE · BLOG', 'Martin Fowler', 'Software design, refactoring and architecture.', 'https://martinfowler.com/'],
    ['INFRASTRUCTURE · BLOG', 'Cloudflare', 'Networking, security and the internet in practice.', 'https://blog.cloudflare.com/'],
    ['ENGINEERING · BLOG', 'GitHub Engineering', 'How developer platforms and production systems are built.', 'https://github.blog/engineering/'],
    ['SCALE · BLOG', 'Netflix TechBlog', 'Production systems, reliability and engineering at scale.', 'https://netflixtechblog.com/'],
  ] },
  'AI': { intro: 'Start with practical learning, then explore research and the systems behind AI.', items: [
    ['START HERE · COURSE', 'fast.ai', 'Learn deep learning by building working models.', 'https://course.fast.ai/'],
    ['FOUNDATIONS · COURSE', 'Google ML Crash Course', 'Interactive lessons and exercises on machine learning fundamentals.', 'https://developers.google.com/machine-learning/crash-course'],
    ['RESEARCH · BLOG', 'Google Research', 'Research across machine learning and computer science.', 'https://research.google/blog/'],
    ['DEEP DIVE · BLOG', 'Lil’Log', 'Detailed explanations of machine learning ideas.', 'https://lilianweng.github.io/'],
    ['VISUAL · ARCHIVE', 'Distill', 'Visual, peer-reviewed machine learning explainers; publishing is on hiatus.', 'https://distill.pub/'],
    ['INDUSTRY · NEWS', 'TechCrunch AI', 'News on AI companies, products and the industry.', 'https://techcrunch.com/category/artificial-intelligence/'],
  ] },
  'LLMs': { intro: 'Understand transformers, experiment with models, and learn how AI applications are built.', items: [
    ['START HERE · COURSE', 'Hugging Face LLM Course', 'A guided path through transformers, inference and fine-tuning.', 'https://huggingface.co/learn/llm-course/'],
    ['CLASSIC · EXPLAINER', 'The Illustrated Transformer', 'A visual introduction to transformer architecture.', 'https://jalammar.github.io/illustrated-transformer/'],
    ['BUILD FROM SCRATCH · COURSE', 'Neural Networks: Zero to Hero', 'Andrej Karpathy builds neural networks and language models in code.', 'https://karpathy.ai/zero-to-hero.html'],
    ['PRACTICAL · BLOG', 'Simon Willison', 'Hands-on LLM experiments, tools and software.', 'https://simonwillison.net/'],
    ['ENGINEERING · BLOG', 'Anthropic Engineering', 'Building and evaluating AI systems and agents.', 'https://www.anthropic.com/engineering'],
    ['SYSTEMS · BLOG', 'Chip Huyen', 'Practical thinking about production AI systems.', 'https://huyenchip.com/blog/'],
  ] },
  'Blockchain': { intro: 'Understand decentralized systems and learn how their software works.', items: [
    ['START HERE · GUIDE', 'Ethereum developer documentation', 'Learn blockchain foundations, smart contracts and applications.', 'https://ethereum.org/developers/docs/'],
    ['PROTOCOL · GUIDE', 'Bitcoin developer guide', 'Explore transactions, blocks and the Bitcoin protocol.', 'https://developer.bitcoin.org/devguide/'],
    ['RESEARCH · BLOG', 'Ethereum Foundation Blog', 'Updates from researchers and builders in the Ethereum ecosystem.', 'https://blog.ethereum.org/'],
  ] },
  'Finance': { intro: 'Learn the fundamentals first, then explore businesses and markets with a critical eye.', items: [
    ['START HERE · GUIDE', 'Investor.gov', 'Plain-language investing, risk and diversification basics; US-focused.', 'https://www.investor.gov/introduction-investing'],
    ['INDIA · REGULATOR', 'SEBI Investor', 'Official education on Indian markets, funds and investor protection.', 'https://investor.sebi.gov.in/iematerial.html'],
    ['INDIA · LESSONS', 'Zerodha Varsity', 'Free, structured lessons on markets and financial concepts.', 'https://zerodha.com/varsity/'],
    ['VALUATION · COURSE', 'Aswath Damodaran', 'University resources on valuation and corporate finance.', 'https://pages.stern.nyu.edu/~adamodar/'],
    ['BUSINESS · NEWS', 'TechCrunch', 'Technology companies, startups and business news.', 'https://techcrunch.com/'],
  ] },
} as const;
function ReadingShelf() {
  const [links, setLinks] = useState<ReadingLink[]>([]);
  const [section, setSection] = useState<string>('Computer science');
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState('Computer science');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const categories = [...Object.keys(READING), 'Other'];
  async function load() { try { setLinks(await listOwned<ReadingLink>('reading_links')); setMessage(''); } catch (e) { setMessage(failure(e)); } }
  useEffect(() => { void load(); }, []);
  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); let address: URL;
    try { address = new URL(url); if (!['http:', 'https:'].includes(address.protocol)) throw new Error(); }
    catch { setMessage('Enter a valid http or https link.'); return; }
    setBusy(true);
    try { await saveOwned('reading_links', { title: title.trim(), url: address.href, category }); setTitle(''); setUrl(''); setSection(category); await load(); }
    catch (e) { setMessage(failure(e)); } finally { setBusy(false); }
  }
  async function remove(link: ReadingLink) {
    setBusy(true); try { if (link.id.startsWith('suggested:')) await saveOwned('reading_links', { title: link.title, url: link.url, category: '__hidden' }); else await removeOwned('reading_links', link.id); await load(); }
    catch (e) { setMessage(failure(e)); } finally { setBusy(false); }
  }
  async function clear() {
    if (!window.confirm('Delete all links, including suggested resources, from your reading library?')) return;
    setBusy(true); try {
      for (const link of links.filter(l => l.category !== '__hidden')) await removeOwned('reading_links', link.id);
      const hidden = new Set(links.filter(l => l.category === '__hidden').map(l => l.url));
      for (const [, group] of Object.entries(READING)) for (const [, name, , address] of group.items) if (!hidden.has(address)) await saveOwned('reading_links', { title: name, url: address, category: '__hidden' });
      await load();
    } catch (e) { setMessage(failure(e)); await load(); } finally { setBusy(false); }
  }
  const group = READING[section as keyof typeof READING];
  const hidden = new Set(links.filter(l => l.category === '__hidden').map(l => l.url));
  const suggested: ReadingLink[] = group ? group.items.filter(([, , , address]) => !hidden.has(address)).map(([, name, , address]) => ({ id: `suggested:${address}`, title: name, url: address, category: section })) : [];
  const entries = [...suggested, ...links.filter(l => l.category === section)];
  return <section className="reading-shelf"><div className="reading-intro"><div><p className="kicker">YOUR LEARNING LIBRARY</p><h2>Curiosity, with direction.</h2><p>Choose a subject and explore one idea at a time.</p></div><button type="button" className="reading-edit" aria-label={editing ? 'Close reading library editor' : 'Edit reading library'} aria-expanded={editing} onClick={() => setEditing(!editing)}>✎</button></div>
    {editing && <form className="reading-add" onSubmit={add}><label>Name<input value={title} onChange={e => setTitle(e.target.value)} required maxLength={150} placeholder="Resource name"/></label><label>Link<input type="url" value={url} onChange={e => setUrl(e.target.value)} required placeholder="https://"/></label><label>Subject<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</select></label><button className="btn" disabled={busy}>Add link</button></form>}
    <div className="reading-tabs" role="group" aria-label="Reading subjects">{categories.map(c => <button type="button" className={section === c ? 'active' : ''} aria-pressed={section === c} key={c} onClick={() => setSection(c)}>{c}</button>)}</div>
    <div className="reading-section-head"><div><small>EXPLORE THE COLLECTION</small><h3>{section}</h3><p>{group?.intro ?? 'Your own saved resources.'}</p></div><span>{entries.length} SOURCES</span></div>
    {message && <p role="status">{message}</p>}<div className="reading-grid">{entries.map(link => { const info = group?.items.find(item => item[3] === link.url); return <article className="reading-card" key={link.id}><a href={link.url} target="_blank" rel="noopener noreferrer"><div><small>{info?.[0] ?? 'YOUR RESOURCE'}</small><span>↗</span></div><b>{link.title}</b><p>{info?.[2] ?? 'A resource you saved.'}</p><em>OPEN RESOURCE ↗</em></a>{editing && <button type="button" className="chip" disabled={busy} onClick={() => void remove(link)} aria-label={`Delete ${link.title}`}>Delete</button>}</article>; })}</div>
    {!entries.length && <p className="reading-note">No resources in this subject yet. Use the pencil to add one.</p>}{editing && <button className="chip" disabled={busy} onClick={() => void clear()}>Delete all links</button>}
    <p className="reading-note">✦ Read one useful piece, note how it works, then try it yourself.</p></section>;
}

function DailyReflection({ date, onSaved }: { date: string; onSaved: () => void }) {
  const [form, setForm] = useState({ target: '', done: '', learned: '', next: '' });
  const [message, setMessage] = useState('');
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let valid = true;
    setForm({ target: '', done: '', learned: '', next: '' });
    setMessage('');
    setLoaded(false);
    void getReflection(date).then((r: Reflection | null) => {
      if (valid && r) {
        setForm({ target: r.daily_target ?? '', done: r.completed ?? '', learned: r.learned ?? '', next: r.improve_tomorrow ?? '' });
      }
      if (valid) setLoaded(true);
    }).catch(() => { if (valid) setMessage('Could not load this journal. Please try again.'); });
    return () => { valid = false; };
  }, [date]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (date < shift(isoToday(), -1)) { setMessage('Only today and yesterday can be edited.'); return; }
    try { await saveReflection({ entry_date: date, daily_target: form.target, completed: form.done, learned: form.learned, improve_tomorrow: form.next }); setMessage('Reflection saved ✓'); window.dispatchEvent(new Event('daymark-schedule-changed')); onSaved(); }
    catch (err) { setMessage(failure(err)); }
  }
  return <form className="panel diary-panel" onSubmit={save}>
    <div className="diary-heading"><div><p className="kicker">YOUR DAILY JOURNAL · {shortDate(date)}</p><h2>A little space for you.</h2><p>Write honestly. Your thoughts, small wins and lessons all belong here.</p></div><span aria-hidden="true">✳</span></div>
    <label className="diary-main">Dear diary <span>How are you feeling? What stayed with you today?</span><textarea rows={7} disabled={!loaded} value={form.learned} onChange={e => setForm(p => ({ ...p, learned: e.target.value }))} placeholder="Start anywhere. This space is yours…"/></label>
    <div className="reflection-bottom"><button className="btn" disabled={!loaded}>Save journal</button><span className="ok" role="status">{message}</span></div>
  </form>;
}

function Settings({ theme, setTheme }: { theme: Theme; setTheme: (t: Theme) => void }) {
  const [enabled, setEnabled] = useState(store.get('daymark-reminders') === 'yes');
  const [notice, setNotice] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [resetting, setResetting] = useState(false);
  async function resetHistory() {
    if (!window.confirm('Permanently delete all your saved daily schedules and reflections, including today? Goals, books, expenses and routine templates will be kept.')) return;
    setResetting(true);
    try { await clearDayHistory(); setResetMessage('Day history cleared on this account and this browser.'); }
    catch (e) { setResetMessage(`Could not finish clearing history: ${e instanceof Error ? e.message : 'Please try again.'}`); }
    finally { setResetting(false); }
  }
  async function resetAll() {
    if (!window.confirm('Permanently delete all Daymark data for this signed-in account, including goals, books and files, expenses, routines, drawings, and reflections? Your sign-in will remain. This cannot be undone.')) return;
    setResetting(true);
    try { await clearMyData(); setResetMessage('All account data cleared.'); window.location.reload(); }
    catch (e) { setResetMessage(`Reset stopped: ${failure(e)}. Some items may already have been deleted.`); }
    finally { setResetting(false); }
  }
  async function resetExceptGoals() {
    if (!window.confirm('Permanently delete your saved Daymark data and uploaded files, including routines, books, expenses, meals and journals? Your goals, goal milestones and goal-linked project subtopics will be kept. This cannot be undone.')) return;
    setResetting(true);
    try { await clearMyData(true); setResetMessage('Account data cleared; goals and their progress were kept.'); window.location.reload(); }
    catch (e) { setResetMessage(`Reset stopped: ${failure(e)}. Some items may already have been deleted.`); }
    finally { setResetting(false); }
  }
  async function toggleNotifications() {
    if (enabled) { store.set('daymark-reminders', 'no'); setEnabled(false); }
    else if (!('Notification' in window)) setNotice('Notifications are not supported in this browser.');
    else { const permission = await Notification.requestPermission(); if (permission === 'granted') { store.set('daymark-reminders', 'yes'); setEnabled(true); setNotice(''); } else setNotice('Allow notifications in your browser settings to enable reminders.'); }
    window.dispatchEvent(new Event('daymark-schedule-changed'));
  }
  return <section><Title eyebrow="Daymark" title="Settings" text="Make Daymark feel like yours."/><div className="settings"><article className="setting"><div><h3>Notifications</h3><p>Routine reminders while Daymark is open. {notice}</p></div><button className="chip" onClick={() => void toggleNotifications()}>{enabled ? 'Turn off' : 'Turn on'}</button></article><article className="setting"><div><h3>Appearance</h3><p>Switch between a light and dark theme.</p></div><div className="seg"><button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}>Light</button><button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}>Dark</button></div></article><article className="setting"><div><h3>Clear day history</h3><p>Delete saved daily schedules and reflections, including today. Goals, books, expenses and routines stay. {resetMessage}</p></div><button className="chip" disabled={resetting} onClick={() => void resetHistory()}>{resetting ? 'Clearing…' : 'Clear day history'}</button></article><article className="setting"><div><h3>Clear all my data</h3><p>Permanently remove your saved Daymark records and uploaded files, keeping your sign-in. {resetMessage}</p></div><button className="chip danger-chip" disabled={resetting} onClick={() => void resetAll()}>{resetting ? 'Clearing…' : 'Clear all data'}</button></article><article className="setting"><div><h3>Clear data except goals</h3><p>Permanently remove saved data and uploaded files while keeping goals, milestones and goal-linked project subtopics. {resetMessage}</p></div><button className="chip danger-chip" disabled={resetting} onClick={() => void resetExceptGoals()}>{resetting ? 'Clearing…' : 'Clear data except goals'}</button></article><InstallCard/><Backup/></div></section>;
}

