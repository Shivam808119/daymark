import { useCallback, useEffect, useMemo, useState } from 'react';
import { academicBooks, academicStages, academicStudyRules, scheduledAcademicBlocks } from './lib/academicBookPlan';
import { academicProjects } from './lib/academicProjects';
import { academicResources } from './lib/academicResources';
import { academicSources } from './lib/academicSources';
import { loadAcademicProgress, saveAcademicBook, saveAcademicChapter, saveAcademicProject, type AcademicRows } from './lib/academicRepository';
import { failure } from './util';
import './academicRoadmap.css';

const emptyRows: AcademicRows = { books: [], chapters: [], projects: [] };
const formatDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const percent = (done: number, total: number) => total ? Math.round(done * 100 / total) : 0;
const belongsToBlock = (bookId: string, stageIndex: number, chapterNumber: string) => {
  const number = Number(chapterNumber);
  if (bookId === 'csapp') return stageIndex === 1 ? number <= 6 : number > 6;
  if (bookId === 'clrs') return stageIndex === 1 ? number <= 21 : stageIndex === 2 ? number >= 22 && number <= 33 : number >= 34;
  return true;
};

/** Deliberately not wired into Goals until every chapter catalogue has been verified. */
export function AcademicRoadmap({ goalId }: { goalId: string }) {
  const [rows, setRows] = useState<AcademicRows>(emptyRows);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const blocks = useMemo(scheduledAcademicBlocks, []);
  const load = useCallback(async () => {
    try { setRows(await loadAcademicProgress(goalId)); setError(''); }
    catch (err) { setError(failure(err)); }
  }, [goalId]);
  useEffect(() => { void load(); }, [load]);
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    try { await action(); await load(); }
    catch (err) { setError(failure(err)); }
    finally { setBusy(false); }
  }
  const chapters = academicSources.flatMap(source => source.chapters.map(chapter => ({ ...chapter, bookId: source.bookId })));
  const complete = chapters.filter(chapter => rows.chapters.some(row => row.book_key === chapter.bookId && row.chapter_key === chapter.number && row.completed)).length;
  const exerciseDone = chapters.filter(chapter => rows.chapters.some(row => row.book_key === chapter.bookId && row.chapter_key === chapter.number && row.exercises_completed)).length;
  const revisionDone = chapters.filter(chapter => rows.chapters.some(row => row.book_key === chapter.bookId && row.chapter_key === chapter.number && row.revision_completed)).length;
  const projectDone = academicProjects.filter(project => rows.projects.some(row => row.book_key === project.bookId && row.project_key === project.id && row.completed)).length;
  const readPages = academicBooks.reduce((sum, book) => sum + Math.min(rows.books.find(row => row.book_key === book.id)?.pages_read ?? 0, blocks.filter(block => block.bookId === book.id).reduce((n, block) => n + block.pages, 0)), 0);
  const plannedPages = blocks.reduce((sum, block) => sum + block.pages, 0);

  return <div className="academic-roadmap">
    <header className="academic-intro"><p className="goal-overline">YOUR READING ROADMAP</p><h3>Knowledge, one book at a time.</h3><p>Four hours each day · 20–25 pages as a guide · target {formatDate(academicStudyRules.targetDate)}</p><p>This new checklist starts separately. Your previously saved milestones and progress remain available below for review.</p>
      <div className="academic-overview"><strong>{academicBooks.length} books</strong><span>{academicStages.length} stages</span><span>{complete}/{chapters.length} chapters · {percent(complete, chapters.length)}%</span><span>{readPages.toLocaleString()}/{plannedPages.toLocaleString()} planned pages</span><span>{exerciseDone}/{chapters.length} exercises</span><span>{revisionDone}/{chapters.length} revisions</span><span>{projectDone}/{academicProjects.length} projects</span></div>
    </header>
    {error && <p className="error" role="alert">{error}</p>}
    {academicStages.map((stage, stageIndex) => {
      const stageBlocks = blocks.filter(block => block.stageIndex === stageIndex);
      const stageChapters = stageBlocks.flatMap(block => (academicSources.find(source => source.bookId === block.bookId)?.chapters ?? []).filter(chapter => belongsToBlock(block.bookId, stageIndex, chapter.number)).map(chapter => ({ ...chapter, bookId: block.bookId })));
      const stageDone = stageChapters.filter(chapter => rows.chapters.some(row => row.book_key === chapter.bookId && row.chapter_key === chapter.number && row.completed)).length;
      return <details className="academic-stage" key={stage.title}>
        <summary><span className="academic-number">{String(stageIndex + 1).padStart(2, '0')}</span><span className="academic-stage-heading"><strong>{stage.title}</strong><small>{stageBlocks.length} books · {formatDate(stageBlocks[0].start)} – {formatDate(stageBlocks.at(-1)!.deadline)}</small><small>{stageDone}/{stageChapters.length} chapters · {percent(stageDone, stageChapters.length)}%</small></span><span className="academic-arrow" aria-hidden="true">⌄</span></summary>
        <p className="academic-outcome">{stage.outcome}</p>
        {stageBlocks.map(block => {
          const book = academicBooks.find(item => item.id === block.bookId)!;
          const source = academicSources.find(item => item.bookId === book.id);
          const bookRow = rows.books.find(row => row.book_key === book.id);
          const bookChapters = source?.chapters.filter(chapter => belongsToBlock(book.id, stageIndex, chapter.number)) ?? [];
          const bookDone = bookChapters.filter(chapter => rows.chapters.some(row => row.book_key === book.id && row.chapter_key === chapter.number && row.completed)).length;
          const projects = academicProjects.filter(project => project.bookId === book.id);
          const resources = academicResources.filter(resource => resource.bookId === book.id);
          const plannedPages = blocks.filter(item => item.bookId === book.id).reduce((sum, item) => sum + item.pages, 0);
          return <details className="academic-book" key={`${stageIndex}-${book.id}`}>
            <summary><span className="academic-book-heading"><strong>{book.title}</strong><small>{book.author} · {formatDate(block.start)} – {formatDate(block.deadline)}</small></span><span className="academic-book-completion">{bookDone}/{bookChapters.length} chapters · {percent(bookDone, bookChapters.length)}%</span><span className="academic-arrow" aria-hidden="true">⌄</span></summary>
            <div className="academic-book-content"><div className="academic-learning"><h4>Learning targets</h4><p>{plannedPages.toLocaleString()} planned pages{book.id === 'csa' ? ' remaining' : ''} · estimates</p>
              <label className="academic-reading">Pages read<input type="number" min="0" defaultValue={bookRow?.pages_read ?? 0} key={`${book.id}-${bookRow?.pages_read ?? 0}`} disabled={busy} onBlur={e => { const value = Number(e.target.value); if (Number.isInteger(value) && value >= 0 && value !== (bookRow?.pages_read ?? 0)) void run(() => saveAcademicBook(goalId, book.id, bookRow, { pages_read: value })); }}/></label>
              {bookChapters.map(chapter => {
                const row = rows.chapters.find(item => item.book_key === book.id && item.chapter_key === chapter.number);
                return <details className="academic-chapter" key={chapter.number}><summary><span>Chapter {chapter.number}</span><strong>{chapter.title}</strong><span className="academic-arrow" aria-hidden="true">⌄</span></summary><div className="academic-chapter-body">
                  {([['completed', 'Chapter complete'], ['exercises_completed', 'Exercises complete'], ['revision_completed', 'Revision complete']] as const).map(([field, label]) => <label key={field}><input type="checkbox" checked={row?.[field] ?? false} disabled={busy} onChange={e => void run(() => saveAcademicChapter(goalId, book.id, chapter.number, row, { [field]: e.target.checked }))}/>{label}</label>)}
                  <label>Personal notes<textarea key={`${book.id}-${chapter.number}-${row?.notes ?? ''}`} defaultValue={row?.notes ?? ''} disabled={busy} onBlur={e => { if (e.target.value !== (row?.notes ?? '')) void run(() => saveAcademicChapter(goalId, book.id, chapter.number, row, { notes: e.target.value })); }}/></label>
                </div></details>;
              })}
            </div><aside className="academic-practice"><h4>Practical learning</h4><h5>Projects</h5>{projects.map(project => {
              const projectRow = rows.projects.find(row => row.book_key === book.id && row.project_key === project.id);
              return <details className="academic-project" key={project.id}><summary><strong>{project.title}</strong><span className="academic-arrow" aria-hidden="true">⌄</span></summary><div><p>{project.objective}</p><p><b>Requirements:</b> {project.requirements.join(' ')}</p><p><b>Tools:</b> {project.technologies.join(', ')}</p><p><b>Deliverables:</b> {project.deliverables.join(' · ')}</p><label><input type="checkbox" checked={projectRow?.completed ?? false} disabled={busy} onChange={e => void run(() => saveAcademicProject(goalId, book.id, project.id, projectRow, { completed: e.target.checked }))}/> Project complete</label></div></details>;
            })}
              {(['learning', 'technical', 'industry'] as const).map(category => { const filtered = resources.filter(resource => resource.category === category); if (!filtered.length) return null; return <section className="academic-resources" key={category}><h5>{category === 'learning' ? 'Learning resources' : category === 'technical' ? 'Technical blogs' : 'Industry and research'}</h5>{filtered.map(resource => <article key={resource.url}><a href={resource.url} target="_blank" rel="noopener noreferrer">{resource.title} ↗</a>{resource.published && <small>{formatDate(resource.published)}</small>}<p>{resource.why}</p></article>)}</section>; })}
            </aside></div>
          </details>;
        })}
      </details>;
    })}
  </div>;
}
