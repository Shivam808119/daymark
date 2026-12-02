import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import { failure } from './util';

type Account = { id: string; email: string; created_at: string; last_sign_in_at: string | null };
type Row = Record<string, unknown>;
const labelFor = (key: string) => key.replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
const friendlyNames: Record<string, string> = { schedule_days: 'Daily plan', schedule_templates: 'Routine', daily_reflections: 'Journal entry', reading_links: 'Reading library', reading_log: 'Reading activity', goal_steps: 'Goal step', book_subjects: 'Subject', book_notes: 'Book note', recurring_expenses: 'Recurring expense' };
const labelForRecord = (table: string) => friendlyNames[table] ?? labelFor(table);
function ValueView({ value, field }: { value: unknown; field?: string }) {
  if (value === null || value === undefined || value === '') return <span className="admin-muted">—</span>;
  if (typeof value === 'boolean') return <span className={value ? 'admin-pill done' : 'admin-pill'}>{field === 'active' ? (value ? 'Active' : 'Inactive') : field === 'done' || field === 'completed' ? (value ? 'Completed' : 'Not completed') : (value ? 'Yes' : 'No')}</span>;
  if (Array.isArray(value)) {
    if (!value.length) return <span className="admin-muted">Nothing recorded</span>;
    if (field === 'completed' && value.every(v => typeof v === 'string')) return <span className="admin-pill done">✓ {value.length} {value.length === 1 ? 'activity' : 'activities'} completed</span>;
    return <div className="admin-item-list">{value.map((item, i) => <div className="admin-item" key={i}><ValueView value={item}/></div>)}</div>;
  }
  if (typeof value === 'object') {
    const obj = value as Row;
    if (typeof obj.title === 'string') return <div className="admin-item-content"><div><strong>{obj.title}</strong>{typeof obj.time === 'string' && <small>{obj.time}</small>}{typeof obj.kind === 'string' && <small>{labelFor(obj.kind)}</small>}</div>{typeof obj.done === 'boolean' && <span className={obj.done ? 'admin-pill done' : 'admin-pill'}>{obj.done ? '✓ Completed' : 'Planned'}</span>}</div>;
    return <dl className="admin-nested">{Object.entries(obj).filter(([key, v]) => key !== 'id' && !key.endsWith('_id') && v !== null).map(([key,v]) => <div key={key}><dt>{labelFor(key)}</dt><dd><ValueView value={v} field={key}/></dd></div>)}</dl>;
  }
  if (typeof value === 'string' && field === 'mode') return <span className="admin-pill">{value === 'home' ? '⌂ Home day' : value === 'college' ? '▤ College day' : value}</span>;
  return <>{String(value)}</>;
}
function RecordCard({ row, table, onDelete }: { row: Row; table: string; onDelete: () => void }) {
  const isMetadata = (key: string) => key === 'id' || key.endsWith('_id') || ['created_at','updated_at','board_path'].includes(key);
  const entries = Object.entries(row).filter(([key, value]) => !isMetadata(key) && value !== null && value !== '');
  const metadata = Object.entries(row).filter(([key]) => isMetadata(key));
  return <article className="admin-record"><div className="admin-record-top"><span className="admin-record-icon">✦</span><div><small>ACCOUNT RECORD</small><h3>{labelForRecord(table)}</h3></div></div><dl className="admin-fields">{entries.length ? entries.map(([key,value]) => <div key={key}><dt>{key === 'targets' ? 'Priorities' : key === 'blocks' ? 'Study windows' : key === 'completed' && table === 'schedule_days' ? 'Routine progress' : labelFor(key)}</dt><dd><ValueView value={value} field={key}/>{key === 'completed' && table === 'schedule_days' && Array.isArray(value) && value.length > 0 && <small className="admin-muted admin-note">Activity names are based on the routine and may have changed since this day.</small>}</dd></div>) : <div><dd>No additional details.</dd></div>}</dl><details className="admin-details"><summary>Record details</summary><dl className="admin-fields">{metadata.map(([key,value]) => <div key={key}><dt>{labelFor(key)}</dt><dd><ValueView value={value}/></dd></div>)}</dl></details>{!['books','schedule_days'].includes(table) ? <button className="btn ghost admin-delete" onClick={onDelete}>Delete record</button> : <small>File-backed records must be managed in the regular app.</small>}</article>;
}
const CATEGORIES = [
  { title: 'Daily life', items: [['daily_reflections', 'Journal'], ['schedule_days', 'Daily plans'], ['schedule_templates', 'Routines']] },
  { title: 'Goals & learning', items: [['goals', 'Goals'], ['goal_steps', 'Goal steps'], ['reading_links', 'Reading library'], ['reading_log', 'Reading activity']] },
  { title: 'Books', items: [['books', 'Books'], ['book_subjects', 'Subjects'], ['book_notes', 'Book notes']] },
  { title: 'Money', items: [['expenses', 'Expenses'], ['recurring_expenses', 'Recurring expenses']] },
] as const;

export function AdminConsole() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [account, setAccount] = useState('');
  const [table, setTable] = useState('daily_reflections');
  const [records, setRecords] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(0);
  const [mfaId, setMfaId] = useState('');
  const [qr, setQr] = useState('');
  const [code, setCode] = useState('');
  const [verified, setVerified] = useState(false);
  async function checkMfa() {
    const { data, error } = await supabase!.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) throw error;
    setVerified(data.currentLevel === 'aal2');
    const factors = await supabase!.auth.mfa.listFactors();
    if (factors.error) throw factors.error;
    setMfaId(factors.data.totp.find(f => f.status === 'verified')?.id ?? '');
  }
  useEffect(() => { void checkMfa().catch(e => setError(failure(e))); }, []);
  async function enroll() {
    try {
      const { data, error } = await supabase!.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Daymark admin' });
      if (error) throw error;
      setMfaId(data.id); setQr(data.totp.qr_code); setError('');
    } catch (e) { setError(failure(e)); }
  }
  async function verify() {
    try {
      const { error } = await supabase!.auth.mfa.challengeAndVerify({ factorId: mfaId, code });
      if (error) throw error;
      setQr(''); setCode(''); await checkMfa(); setError('');
    } catch (e) { setError(failure(e)); }
  }
  async function loadAccounts() {
    try { const { data, error } = await supabase!.rpc('daymark_admin_users'); if (error) throw error; setAccounts((data ?? []) as Account[]); setError(''); }
    catch (e) { setError(failure(e)); }
  }
  useEffect(() => { if (verified) void loadAccounts(); }, [verified]);
  async function loadRecords(user = account, name = table, start = offset) {
    if (!user) return;
    try { const { data, error } = await supabase!.rpc('daymark_admin_records', { p_user: user, p_table: name, p_offset: start }); if (error) throw error; setRecords((data ?? []) as Row[]); setError(''); }
    catch (e) { setError(failure(e)); }
  }
  async function deleteRecord(row: Row) {
    if (typeof row.id !== 'string' || !window.confirm(`Permanently delete this ${table} record for the selected account? Related records may also be deleted. This cannot be undone.`)) return;
    try { const { data, error } = await supabase!.rpc('daymark_admin_delete_record', { p_user: account, p_table: table, p_id: row.id }); if (error) throw error; if (!data) throw new Error('The record was not found.'); await loadRecords(); }
    catch (e) { setError(`Could not delete the record: ${e && typeof e === 'object' && 'message' in e && typeof e.message === 'string' ? e.message : failure(e)}`); }
  }
  return <section className="admin-console"><header className="admin-header"><p className="kicker">PRIVATE ADMINISTRATION</p><h1>Daymark control room.</h1><p>Manage accounts and review records with an authenticated administrator session.</p></header>{error && <p role="alert" className="error">{error}</p>}{!verified ? <article className="panel admin-security"><h2>Verify your identity</h2><p>Use an authenticator app to access administration. Your second factor stays with you.</p>{!mfaId && <button className="btn" onClick={() => void enroll()}>Set up authenticator</button>}{qr && <div className="admin-qr"><img src={qr} alt="Authenticator setup QR code"/><p>Scan this code with your authenticator app.</p></div>}{mfaId && <><div className="admin-verify"><label htmlFor="admin-code">Authenticator code</label><p>Enter the six-digit code from your authenticator app.</p><div><input id="admin-code" placeholder="000 000" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} maxLength={6}/><button className="btn" disabled={code.length !== 6} onClick={() => void verify()}>Verify and continue →</button></div></div></>}</article> : <><div className="admin-stats"><article className="panel"><small>ACCOUNTS</small><h2>{accounts.length}</h2><p>Accounts in this view</p></article><article className="panel"><small>ACCESS</small><h2>Protected</h2><p>Administrator session verified</p></article></div><div className="admin-grid"><article className="panel"><h2>Accounts</h2><p>Select an account to inspect its records.</p><div className="admin-accounts">{accounts.map(u => <button className={u.id === account ? 'on' : ''} key={u.id} onClick={() => { setAccount(u.id); setOffset(0); void loadRecords(u.id, table, 0); }}><strong>{u.email || 'No email'}</strong><small>Joined {new Date(u.created_at).toLocaleDateString()}</small></button>)}</div><a className="admin-supabase-link" href="https://supabase.com/dashboard/project/cwdgxsvzqcyowwmvukym/auth/users" target="_blank" rel="noreferrer"><span>Manage accounts in Supabase</span><span aria-hidden="true">↗</span></a></article><article className="panel"><h2>Account records</h2><p>Choose a category. Actions are recorded in the security log.</p><div className="admin-categories" aria-label="Record categories">{CATEGORIES.map(group => <section className="admin-category-group" key={group.title}><h3>{group.title}</h3><div>{group.items.map(([key, label]) => <button type="button" key={key} className={table === key ? 'selected' : ''} aria-pressed={table === key} onClick={() => { setTable(key); setOffset(0); void loadRecords(account, key, 0); }}>{label}</button>)}</div></section>)}</div>{!account ? <p className="empty">Choose an account to begin.</p> : <><div className="admin-records">{records.map((r,i) => <RecordCard key={String(r.id ?? i)} row={r} table={table} onDelete={() => void deleteRecord(r)}/>)}{!records.length && <p className="empty">No records in this category.</p>}</div><div className="admin-pagination"><button className="btn ghost" disabled={offset === 0} onClick={() => { const n=Math.max(0,offset-50); setOffset(n); void loadRecords(account,table,n); }}>Previous</button><span>From {offset+1}</span><button className="btn ghost" disabled={records.length < 50} onClick={() => { const n=offset+50; setOffset(n); void loadRecords(account,table,n); }}>Next</button></div></>}</article></div></>}</section>;
}
