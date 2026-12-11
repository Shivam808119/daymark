import { updateOwned, removeOwned } from './lib/api';
import { useEffect, useState } from 'react';
import type { Goal, GoalStep } from './lib/types';

const legacy: Record<string, string> = {
  'Frontend Development': '40 days · 80 hours · by 19 Jan 2027', 'Backend Development': '30 days · 60 hours · by 18 Feb 2027',
  'Database Development': '25 days · 50 hours · by 15 Mar 2027', 'Full-Stack Development': '35 days · 70 hours · by 19 Apr 2027',
  'DevOps, Cloud & Deployment': '30 days · 60 hours · by 19 May 2027', 'Advanced Software Engineering': '27 days · 54 hours · by 15 Jun 2027',
  'AI-Integrated Full-Stack Development': '25 days · 50 hours · by 10 Jul 2027',
};
function stageDetails(parts: string[]): string | null {
 const range = parts.find(part => /\d.*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec).*\d{4}/i.test(part));
 const end = range?.match(/(?:–|—|-)\s*(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/);
 const days = parts.find(part => /^\d+\s+days?$/i.test(part));
 const hours = parts.find(part => /^\d+\s+hours?$/i.test(part));
 if (!end || !days || !hours) return null;
 return `${days} · ${hours} · by ${end[1]} ${end[2]} ${end[3]}`;
}
function MilestoneEditor({step, label, display, manageOpen, run}:{step:GoalStep;label:string;display:string;manageOpen:boolean;run:(action:()=>Promise<unknown>)=>Promise<void>}) {
 const [editing,setEditing]=useState(false);
 const [value,setValue]=useState(display);
 useEffect(()=>{setValue(display);setEditing(false)},[step.id,display]);
 const save=async()=>{
  const text=value.trim(); if(!text)return;
  const start=step.title.indexOf(label);
  const prefix=start>=0?step.title.slice(0,start):'';
  const position=label.indexOf(display); const before=position>=0?label.slice(0,position):''; const suffix=position>=0?label.slice(position+display.length):'';
  await run(()=>updateOwned('goal_steps',step.id,{title:prefix+before+text+suffix}));
  setEditing(false);
 };
 if(editing && manageOpen)return <form className="roadmap-topic-editor" onSubmit={e=>{e.preventDefault();void save()}}><label>Milestone name<input autoFocus value={value} onChange={e=>setValue(e.target.value)} maxLength={500}/></label><div><button className="btn" disabled={!value.trim()}>Save</button><button type="button" className="chip" onClick={()=>{setValue(display);setEditing(false)}}>Cancel</button></div></form>;
 return <div className="roadmap-topic"><label><input type="checkbox" checked={step.done} onChange={()=>void run(()=>updateOwned('goal_steps',step.id,{done:!step.done}))}/><span className={step.done?'roadmap-done':''}>{display}</span></label>{manageOpen&&<div className="roadmap-topic-actions"><button type="button" className="chip" onClick={()=>setEditing(true)} aria-label={`Edit ${display}`}>Edit</button><button type="button" className="chip" aria-label={`Delete ${display}`} onClick={()=>void run(()=>removeOwned('goal_steps',step.id))}>Delete</button></div>}</div>;
}
export function RoadmapStages({steps, goal, manageOpen, run}:{steps:GoalStep[];goal:Goal & {notes?:string|null};manageOpen:boolean;run:(action:()=>Promise<unknown>)=>Promise<void>}) {
 const groups = new Map<string, {step:GoalStep; label:string}[]>();
 for (const step of [...steps].sort((a,b)=>/^\d{2} /.test(a.title)&&/^\d{2} /.test(b.title)?a.title.localeCompare(b.title):0)) {
   const pipe = step.title.indexOf('|');
   const dash = step.title.indexOf(' — ');
   const name = pipe > 0 ? step.title.slice(0,pipe) : dash > 0 ? step.title.slice(0,dash) : step.title;
   const label = pipe > 0 ? step.title.slice(pipe+1) : dash > 0 ? step.title.slice(dash+3) : step.title;
   groups.set(name, [...(groups.get(name) ?? []), {step,label}]);
 }
 const stageOrder = ['Computer System Architecture','Python Programming','Mathematics for Computing','C++ Programming','Discrete Mathematics','Probability for Computing','Computer Systems','Advanced Programming',...Object.keys(legacy)];
 const orderedGroups = Array.from(groups).sort(([a],[b]) => {
  const ai=stageOrder.indexOf(a), bi=stageOrder.indexOf(b);
  return ai < 0 && bi < 0 ? 0 : ai < 0 ? 1 : bi < 0 ? -1 : ai-bi;
 });
 for (const [, items] of orderedGroups) items.sort((a,b) => {
  const rank=(label:string)=>label.startsWith('[Reference] ')?2:label.startsWith('[Project] ')?1:0;
  return rank(a.label)-rank(b.label) || a.label.localeCompare(b.label);
 });
 const tracked=steps.filter(s=>!s.title.includes('|[Reference] ')); const count=tracked.filter(s=>s.done).length, percent=tracked.length?Math.round(count/tracked.length*100):Math.round(Number(goal.completion_percentage ?? 0));
 const target = /(?:daily commitment|study target)\s*:\s*(\d+\s*hours?)/i.exec(goal.notes ?? '')?.[1];
 const date = goal.deadline ? new Date(`${goal.deadline}T12:00:00`).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}) : null;
 return <section className="roadmap" aria-label="Goal roadmap"><div className="roadmap-topline"><div><span className="roadmap-kicker">YOUR JOURNEY</span><h3>Progress, one step at a time.</h3><p>Every milestone brings you closer to your goal.</p></div>{target && <div className="roadmap-target"><span>DAILY COMMITMENT</span><strong>{target} <small>daily</small></strong></div>}</div><div className="roadmap-layout"><div className="roadmap-overview"><span className="roadmap-kicker">YOUR OVERALL PROGRESS</span><div className="roadmap-ring" style={{background:`conic-gradient(#197c6d ${percent}%, #e6ddd2 0)`}}><div><span>Overall progress</span><strong>{percent}%</strong><small>{count} of {tracked.length} milestones</small></div></div><div className="roadmap-stats"><span><span>◈ &nbsp; Total stages</span><b>{groups.size}</b></span><span><span>▤ &nbsp; Milestones</span><b>{tracked.length}</b></span><span><span>✓ &nbsp; Completed</span><b>{count}</b></span>{target && <span><span>◷ &nbsp; Daily target</span><b>{target}</b></span>}{date && <span><span>▦ &nbsp; Final target</span><b>{date}</b></span>}</div><div className="roadmap-overview-note">A little progress adds up.<br/><strong>Keep going, at your pace.</strong></div></div><div className="roadmap-content"><div className="roadmap-heading"><div><span className="roadmap-kicker">YOUR PATH FORWARD</span><h3>Your stages</h3></div><span>{count} of {tracked.length} completed</span></div><div className="roadmap-stages">{orderedGroups.map(([name,items],index)=>{const trackedItems=items.filter(i=>!i.label.startsWith('[Reference] ')); const done=trackedItems.filter(i=>i.step.done).length,progress=trackedItems.length?Math.round(done/trackedItems.length*100):0; const metadataItem=items.find(item=>stageDetails(item.label.split(' · '))); const pieces=metadataItem ? metadataItem.label.split(' · ') : items.length===1&&items[0].label!==name ? items[0].label.split(' · ') : [];  return <details className="roadmap-stage" key={name}><summary><span className="roadmap-stage-icon">{String(index+1).padStart(2,'0')}</span><span className="roadmap-stage-title"><strong>{name.replace(/^\d{2} /, "")}</strong><small>{legacy[name] ?? stageDetails(pieces) ?? (pieces.length>1 ? pieces.slice(1).join(' · ') : `${done} of ${trackedItems.length} completed`)}</small></span><span className="roadmap-stage-progress"><b>{progress}%</b><small>{done} / {trackedItems.length} done</small></span><span className="roadmap-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6"/></svg></span></summary><div className="roadmap-stage-body"><div className="roadmap-bar"><i style={{width:`${progress}%`}}/></div>{items.map(({step,label})=>{ const clean=label.replace(/^\[Project\] /,'').replace(/^\d{3} /,''); if(label.startsWith('[Reference] ')){ const text=label.replace(/^\[Reference\] (?:\d{3} )?/,''); const split=text.lastIndexOf(' — '); const link=split>=0?text.slice(split+3):''; return <div className="roadmap-reference" key={step.id}><span>INDUSTRY REFERENCE</span>{/^https?:\/\//i.test(link)?<a href={link} target="_blank" rel="noopener noreferrer">{text.slice(0,split)} ↗</a>:<span>{text}</span>}{manageOpen&&<button type="button" className="chip" onClick={()=>void run(()=>removeOwned('goal_steps',step.id))}>Delete</button>}</div> } return <div key={step.id}>{label.startsWith('[Project] ')&&<span className="roadmap-project-kicker">PROJECT</span>}<MilestoneEditor step={step} label={label} display={metadataItem?.step.id===step.id ? pieces[0] : clean} manageOpen={manageOpen} run={run}/></div>})}</div></details>})}{!steps.length && <p>Add milestones using the pencil to begin tracking your progress.</p>}</div></div></div></section>;
}
