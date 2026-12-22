import { useCallback, useEffect, useMemo, useState } from 'react';
import { academicBooks, academicStages, scheduledAcademicBlocks } from './lib/academicBookPlan';
import { academicProjects } from './lib/academicProjects';
import { academicResources } from './lib/academicResources';
import { academicSources } from './lib/academicSources';
import { loadAcademicProgress, saveAcademicBook, saveAcademicChapter, saveAcademicProject, type AcademicRows } from './lib/academicRepository';
import { failure } from './util';
import { AcademicBookEditor } from './AcademicBookEditor';
import { loadBookCustomizations, saveBookCustomization, type CustomizationRow, type BookCustomization } from './lib/academicCustomizations';
import './academicRoadmap.css';

const emptyRows: AcademicRows = { books: [], chapters: [], projects: [] };
const formatDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const percent = (done: number, total: number) => total ? Math.round(done * 100 / total) : 0;
const belongsToBlock = (bookId: string, stageIndex: number, chapterNumber: string) => {
  if (chapterNumber.startsWith('custom-')) return chapterNumber.startsWith(`custom-${stageIndex}-`);
  const number = Number(chapterNumber);
  if (bookId === 'csapp') return stageIndex === 1 ? number <= 6 : number > 6;
  if (bookId === 'clrs') return stageIndex === 1 ? number <= 21 : stageIndex === 2 ? number >= 22 && number <= 33 : number >= 34;
  return true;
};
const Chevron = () => <span className="academic-chevron" aria-hidden="true" />;

export function AcademicRoadmap({ goalId, manageOpen = false }: { goalId: string; manageOpen?: boolean }) {
  const [custom, setCustom] = useState<CustomizationRow[]>([]);
  const [customError, setCustomError] = useState('');
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<AcademicRows>(emptyRows);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [selectedKey, setSelectedKey] = useState('0:csa');
  const [chapterOpen, setChapterOpen] = useState<string | null>(null);
  const blocks = useMemo(scheduledAcademicBlocks, []);
  const load = useCallback(async () => {
    try { setRows(await loadAcademicProgress(goalId)); setError(''); }
    catch (err) { setError(failure(err)); }
  }, [goalId]);
  useEffect(() => { void load(); }, [load]);
  const loadCustom = useCallback(async () => { try { setCustom(await loadBookCustomizations(goalId)); setCustomError(''); } catch (err) { setCustomError(failure(err)); } }, [goalId]);
  useEffect(() => { void loadCustom(); }, [loadCustom]);
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try { await action(); await load(); }
    catch (err) { setError(failure(err)); }
    finally { setBusy(false); }
  }
  const bookConfig = (bookId: string): BookCustomization => { const original = academicBooks.find(item => item.id === bookId)!; return custom.find(row => row.book_key === bookId)?.content ?? {title: original.title, author: original.author, chapters: academicSources.find(source => source.bookId === bookId)?.chapters ?? [], projects: academicProjects.filter(item => item.bookId === bookId), resources: academicResources.filter(item => item.bookId === bookId)}; };
  const chapters = academicSources.flatMap(source => bookConfig(source.bookId).chapters.map(chapter => ({ ...chapter, bookId: source.bookId })));
  const isDone = (bookId: string, chapter: string) => rows.chapters.some(row => row.book_key === bookId && row.chapter_key === chapter && row.completed);
  const completed = chapters.filter(chapter => isDone(chapter.bookId, chapter.number)).length;
  const selection = blocks.find(block => `${block.stageIndex}:${block.bookId}` === selectedKey) ?? blocks[0];
  const bookBase = academicBooks.find(item => item.id === selection.bookId)!;
  const config = bookConfig(bookBase.id);
  const book = {...bookBase, title: config.title, author: config.author};
  const bookChapters = config.chapters.filter(chapter => belongsToBlock(book.id, selection.stageIndex, chapter.number));
  const bookDone = bookChapters.filter(chapter => isDone(book.id, chapter.number)).length;
  const bookRow = rows.books.find(row => row.book_key === book.id);
  const projects = config.projects;
  const resources = config.resources;
  const plannedPages = blocks.filter(item => item.bookId === book.id).reduce((sum, item) => sum + item.pages, 0);
  const pagesRead = bookRow?.pages_read ?? 0;
  const chooseBook = (stage: number, bookId: string) => { setStageIndex(stage); setSelectedKey(`${stage}:${bookId}`); setChapterOpen(null); setEditing(false); };

  return <section className="roadmap roadmap-v2 academic-roadmap" aria-label="Academic books roadmap">
    <div className="roadmap-hero"><div><span className="roadmap-kicker">YOUR LEARNING ROADMAP</span><h3>Computer Science Academic Book</h3><p>Build your knowledge, one book at a time.</p><div className="roadmap-hero-meta"><span>◷ &nbsp;By 29 Dec 2028</span><span>⚑ &nbsp;{academicStages.length} stages</span><span>▤ &nbsp;{academicBooks.length} books</span><span>✓ &nbsp;{chapters.length} chapters</span></div></div><div className="roadmap-hero-progress" aria-label={`${percent(completed, chapters.length)}% complete`}><strong>{percent(completed, chapters.length)}%</strong><span>{completed} / {chapters.length} completed</span></div></div>
    {error && <p className="error" role="alert">Could not sync your progress: {error}</p>}
    {customError && <p className="error" role="alert">Could not load book edits: {customError}</p>}
    <div className="roadmap-heading roadmap-v2-heading"><div><span className="roadmap-kicker">YOUR PATH FORWARD</span><h3>Your stages</h3></div><span>{completed} of {chapters.length} completed</span></div>
    <div className="roadmap-stages">{academicStages.map((stage, index) => {
      const stageBlocks = blocks.filter(block => block.stageIndex === index);
      const stageChapters = stageBlocks.flatMap(block => bookConfig(block.bookId).chapters.filter(chapter => belongsToBlock(block.bookId, index, chapter.number)).map(chapter => ({...chapter, bookId: block.bookId})));
      const stageDone = stageChapters.filter(chapter => isDone(chapter.bookId, chapter.number)).length;
      const stagePercent = percent(stageDone, stageChapters.length);
      const expanded = stageIndex === index;
      return <div className={`academic-stage-card ${expanded ? 'is-open' : ''}`} key={stage.title}>
        <button type="button" className="academic-stage-header" aria-expanded={expanded} onClick={() => { if (expanded) setStageIndex(-1); else { setStageIndex(index); if (selection.stageIndex !== index && stageBlocks[0]) chooseBook(index, stageBlocks[0].bookId); } }}>
          <span className="roadmap-stage-icon">{String(index + 1).padStart(2, '0')}</span><span className="roadmap-stage-title"><strong>{stage.title}</strong><small>{stageBlocks.length} books · {stageChapters.length} chapters</small></span><span className="roadmap-stage-progress"><b>{stagePercent}%</b><small>{stageDone} / {stageChapters.length} done</small></span><span className="roadmap-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6"/></svg></span>
        </button>
        {expanded && <div className="academic-stage-content"><div className="roadmap-bar"><i style={{width:`${stagePercent}%`}}/></div><div className="academic-book-list" aria-label={`${stage.title} books`}>{stageBlocks.map(block => { const item = academicBooks.find(b => b.id === block.bookId)!; const active = selectedKey === `${index}:${item.id}`; return <button className={`academic-book-choice ${active ? 'is-active' : ''}`} type="button" key={`${index}-${item.id}`} aria-pressed={active} onClick={() => chooseBook(index, item.id)}><span className="academic-book-choice-icon" aria-hidden="true">▤</span><span><strong>{bookConfig(item.id).title}</strong><small>By {formatDate(block.deadline)}</small></span><span className="academic-book-choice-arrow" aria-hidden="true">›</span></button>; })}</div>
      <article className="academic-reader" key={selectedKey}>
        <header className="academic-reader-header"><div className="academic-book-icon" aria-hidden="true">▤</div><div><span className="academic-eyebrow">STAGE {String(selection.stageIndex + 1).padStart(2, '0')} · SELECTED BOOK</span><h3>{book.title}</h3><p>{book.author}</p></div></header>
        {manageOpen && !editing && <button type="button" className="chip academic-edit-button" onClick={() => setEditing(true)} disabled={!!customError}>✎ Edit this book</button>}
        {manageOpen && editing && <AcademicBookEditor key={book.id} bookId={book.id} stageIndex={selection.stageIndex} value={config} saving={busy} onClose={() => setEditing(false)} onSave={async value => { setBusy(true); try { await saveBookCustomization(goalId, book.id, value); setCustom(await loadBookCustomizations(goalId)); setCustomError(''); } finally { setBusy(false); } }}/>}
        <div className="academic-book-meta"><span>◷ &nbsp;{formatDate(selection.start)} – {formatDate(selection.deadline)}</span><span>▤ &nbsp;{Math.max(0, plannedPages - pagesRead).toLocaleString()} planned pages remaining</span><span>✓ &nbsp;{bookDone} / {bookChapters.length} chapters</span></div>
        <div className="academic-book-progress"><div className="academic-progress"><i style={{ width: `${percent(bookDone, bookChapters.length)}%` }}/></div><span>{percent(bookDone, bookChapters.length)}%</span></div>
        <div className="academic-reader-grid">
          <section className="academic-learning"><div className="academic-section-head"><div><span className="academic-eyebrow">YOUR LEARNING</span><h4>Learning targets</h4><p>Track chapters and keep your notes together.</p></div></div>
            <label className="academic-reading"><span>Pages read <small>of {plannedPages.toLocaleString()} planned</small></span><input type="number" min="0" aria-label={`Pages read for ${book.title}`} defaultValue={pagesRead} key={`${book.id}-${pagesRead}`} disabled={busy} onBlur={e => { const value = Number(e.target.value); if (Number.isInteger(value) && value >= 0 && value !== pagesRead) void run(() => saveAcademicBook(goalId, book.id, bookRow, { pages_read: value })); }}/></label>
            <div className="academic-chapters">{bookChapters.map(chapter => {
              const row = rows.chapters.find(item => item.book_key === book.id && item.chapter_key === chapter.number);
              const expanded = chapterOpen === chapter.number;
              return <div className={`academic-chapter ${expanded ? 'is-open' : ''}`} key={chapter.number}><div className="academic-chapter-row"><input type="checkbox" aria-label={`Complete chapter ${chapter.number}: ${chapter.title}`} checked={row?.completed ?? false} disabled={busy} onChange={e => void run(() => saveAcademicChapter(goalId, book.id, chapter.number, row, { completed: e.target.checked }))}/><button type="button" className="academic-chapter-toggle" aria-expanded={expanded} onClick={() => setChapterOpen(expanded ? null : chapter.number)}><span><small>{chapter.number.startsWith('custom-') ? 'ADDED CHAPTER' : `CHAPTER ${chapter.number}`}</small><strong>{chapter.title}</strong></span><Chevron/></button></div>
                {expanded && <div className="academic-chapter-body"><div className="academic-checks">{([['exercises_completed', 'Exercises complete'], ['revision_completed', 'Revision complete']] as const).map(([field, label]) => <label key={field}><input type="checkbox" checked={row?.[field] ?? false} disabled={busy} onChange={e => void run(() => saveAcademicChapter(goalId, book.id, chapter.number, row, { [field]: e.target.checked }))}/>{label}</label>)}</div><label className="academic-notes">Personal notes<textarea placeholder="Capture an idea, question or insight…" key={`${book.id}-${chapter.number}-${row?.notes ?? ''}`} defaultValue={row?.notes ?? ''} disabled={busy} onBlur={e => { if (e.target.value !== (row?.notes ?? '')) void run(() => saveAcademicChapter(goalId, book.id, chapter.number, row, { notes: e.target.value })); }}/></label></div>}
              </div>;
            })}</div>
          </section>
          <section className="academic-practice" aria-label="Practice and resources"><div className="academic-section-head"><div><span className="academic-eyebrow">PUT IT INTO PRACTICE</span><h4>Practice & resources</h4><p>Ideas and references for this book.</p></div></div>
            <section className="academic-resource-group"><div className="academic-group-heading"><span className="academic-group-icon" aria-hidden="true">⌘</span><div><h5>Practical projects</h5><p>Build as you learn</p></div></div>{projects.map(project => { const projectRow = rows.projects.find(row => row.book_key === book.id && row.project_key === project.id); return <details className="academic-project" key={project.id}><summary><span><strong>{project.title}</strong><small>{projectRow?.completed ? 'Completed' : 'View project details'}</small></span><Chevron/></summary><div className="academic-project-body"><p>{project.objective}</p><p><b>What to include</b><br/>{project.requirements.join(' ')}</p><p><b>Tools</b><br/>{project.technologies.join(', ')}</p><p><b>Outcome</b><br/>{project.deliverables.join(' · ')}</p><label><input type="checkbox" checked={projectRow?.completed ?? false} disabled={busy} onChange={e => void run(() => saveAcademicProject(goalId, book.id, project.id, projectRow, { completed: e.target.checked }))}/> Project complete</label></div></details>; })}</section>
            {(['learning', 'technical', 'industry'] as const).map(category => { const filtered = resources.filter(resource => resource.category === category); if (!filtered.length) return null; const label = category === 'learning' ? 'Learning resources' : category === 'technical' ? 'Technical blogs' : 'Industry & research'; return <section className="academic-resource-group" key={category}><div className="academic-group-heading"><span className="academic-group-icon" aria-hidden="true">{category === 'learning' ? '▤' : category === 'technical' ? '✎' : '◇'}</span><div><h5>{label}</h5><p>{category === 'industry' ? 'Connect ideas to the real world' : 'Go deeper at your own pace'}</p></div></div>{filtered.map(resource => <a className="academic-resource-link" key={resource.url} href={resource.url} target="_blank" rel="noopener noreferrer"><span><strong>{resource.title}</strong><small>{resource.why}</small></span><span aria-hidden="true">↗</span></a>)}</section>; })}
          </section>
        </div>
      </article>
        </div>}
      </div>;
    })}</div>
  </section>;
}
