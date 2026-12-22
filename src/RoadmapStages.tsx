import { updateOwned, removeOwned, saveOwned, listOwned } from './lib/api';
import { ProjectSubtopics, projectTag } from './ProjectSubtopics';
import { projectReferences } from './projectReferences';
import { projectBriefs } from './projectBriefs';
import { dedupeGoalSteps, matchingGoalSteps } from './lib/goalSteps';
import { useEffect, useState } from 'react';
import type { Goal, GoalStep } from './lib/types';
import { fullstackStages } from './lib/fullstackPlan';

const legacy: Record<string, string> = {
  'Frontend Development': '40 days · 80 hours · by 19 Jan 2027', 'Backend Development': '30 days · 60 hours · by 18 Feb 2027',
  'Database Development': '25 days · 50 hours · by 15 Mar 2027', 'Full-Stack Development': '35 days · 70 hours · by 19 Apr 2027',
  'DevOps, Cloud & Deployment': '30 days · 60 hours · by 19 May 2027', 'Advanced Software Engineering': '27 days · 54 hours · by 15 Jun 2027',
  'AI-Integrated Full-Stack Development': '25 days · 50 hours · by 10 Jul 2027',
};
const referenceLinks: [RegExp, string, string][] = [
 [/modern ai accelerator|rubin gpu/i, 'https://www.nvidia.com/en-us/technologies/', 'NVIDIA GPU architectures'],
 [/risc-v|open instruction-set|modern risc instruction/i, 'https://riscv.org/', 'RISC-V International'],
 [/gem5|simulate and evaluate modern computer systems/i, 'https://www.gem5.org/', 'gem5 simulator'],
 [/arm — processor|actual processors are designed/i, 'https://www.arm.com/architecture/cpu', 'Arm CPU architecture'],
 [/nvidia — grace/i, 'https://developer.nvidia.com/blog/nvidia-grace-cpu-superchip-architecture-in-depth/', 'NVIDIA Grace architecture'],
 [/^industry: design systems and reusable component libraries$/i, 'https://github.com/shadcn-ui/ui', 'shadcn/ui component library'],
 [/^industry: responsive and accessible web applications$/i, 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Accessibility', 'MDN web accessibility'],
 [/^industry: authentication and identity systems$/i, 'https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html', 'OWASP authentication guidance'],
 [/^industry: high-speed application caching$/i, 'https://redis.io/docs/latest/', 'Redis documentation'],
 [/^industry: automated software releases$/i, 'https://docs.github.com/en/actions', 'GitHub Actions documentation'],
 [/^industry: container-based production environments$/i, 'https://docs.docker.com/', 'Docker documentation'],
 [/^industry: enterprise document intelligence$/i, 'https://github.com/deepset-ai/haystack', 'Haystack document search'],
 [/^industry: reliable and scalable services$/i, 'https://sre.google/books/', 'Google SRE books'],
 [/^industry: reliable business automation$/i, 'https://www.rabbitmq.com/tutorials', 'RabbitMQ tutorials'],
 [/^industry: multi-tenant enterprise data management$/i, 'https://supabase.com/docs/guides/database/postgres/row-level-security', 'Supabase row-level security'],
 [/^industry: saas dashboards and administrative panels$/i, 'https://www.patterns.dev/react/', 'React application patterns'],
 [/^industry: e-commerce and customer-facing websites$/i, 'https://web.dev/learn/design', 'Responsive web design'],
 [/^industry: interactive ai application interfaces$/i, 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API', 'Building interfaces with Fetch'],
 [/^industry: backend services for saas products$/i, 'https://expressjs.com/en/guide/routing.html', 'Express routing'],
 [/^industry: payment and order-processing apis$/i, 'https://docs.stripe.com/payments', 'Stripe payments documentation'],
 [/^industry: real-time messaging and notification services$/i, 'https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API', 'MDN WebSockets guide'],
 [/^industry: connecting ai models to production applications$/i, 'https://platform.openai.com/docs/overview', 'OpenAI API documentation'],
 [/^industry: financial transaction storage and reconciliation$/i, 'https://www.postgresql.org/docs/current/tutorial-transactions.html', 'PostgreSQL transactions'],
 [/^industry: e-commerce product and inventory databases$/i, 'https://www.mongodb.com/docs/manual/data-modeling/', 'MongoDB data modeling'],
 [/^industry: educational records and user progress$/i, 'https://www.postgresql.org/docs/current/tutorial.html', 'PostgreSQL tutorial'],
 [/^industry: commercial saas platforms$/i, 'https://nextjs.org/learn', 'Next.js application tutorial'],
 [/^industry: enterprise management software$/i, 'https://martinfowler.com/eaaCatalog/', 'Enterprise application patterns'],
 [/^industry: e-commerce platforms and payment systems$/i, 'https://docs.stripe.com/payments', 'Stripe payments documentation'],
 [/^industry: education and productivity applications$/i, 'https://react.dev/learn', 'React learning guide'],
 [/^industry: secure customer portals$/i, 'https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html', 'OWASP authorization guidance'],
 [/^industry: cloud infrastructure for software companies$/i, 'https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html', 'AWS Well-Architected Framework'],
 [/^industry: application hosting and monitoring$/i, 'https://opentelemetry.io/docs/', 'OpenTelemetry documentation'],
 [/^industry: large-scale software engineering$/i, 'https://sre.google/books/', 'Google SRE books'],
 [/^industry: high-traffic web applications$/i, 'https://sre.google/sre-book/introduction/', 'Google SRE introduction'],
 [/^industry: distributed transaction-processing systems$/i, 'https://www.postgresql.org/docs/current/tutorial-transactions.html', 'PostgreSQL transactions'],
 [/^industry: enterprise software architecture$/i, 'https://martinfowler.com/eaaCatalog/', 'Enterprise application patterns'],
 [/^industry: ai-powered educational platforms$/i, 'https://platform.openai.com/docs/overview', 'OpenAI API documentation'],
 [/^industry: business workflow automation$/i, 'https://www.rabbitmq.com/tutorials', 'RabbitMQ tutorials'],
 [/^industry: intelligent customer support$/i, 'https://platform.openai.com/docs/overview', 'OpenAI API documentation'],
 [/^industry: multimodal ai applications$/i, 'https://platform.openai.com/docs/guides/images-vision', 'OpenAI vision guide'],
 [/^industry: ai-assisted financial record organization$/i, 'https://platform.openai.com/docs/guides/structured-outputs', 'Structured outputs guide'],

];
const sourcePlanReferences: Record<string, [string,string]> = {
 "arm — processor architecture": [
  "https://www.arm.com/architecture/cpu",
  "Arm — Processor Architecture"
 ],
 "study how modern risc instruction sets, registers, memory models and processor architecture work.": [
  "https://www.arm.com/architecture/cpu",
  "Arm — Processor Architecture"
 ],
 "nvidia — grace cpu architecture": [
  "https://developer.nvidia.com/blog/nvidia-grace-cpu-superchip-architecture-in-depth",
  "NVIDIA — Grace CPU Architecture"
 ],
 "understand how actual processors are designed for high-performance computing and ai workloads.": [
  "https://developer.nvidia.com/blog/nvidia-grace-cpu-superchip-architecture-in-depth",
  "NVIDIA — Grace CPU Architecture"
 ],
 "nvidia — rubin gpu architecture": [
  "https://developer.nvidia.com/blog/inside-nvidia-rubin-gpu-architecture-powering-the-era-of-agentic-ai/",
  "NVIDIA — Rubin GPU Architecture"
 ],
 "explore modern ai accelerator architecture and how hardware supports ai applications.": [
  "https://developer.nvidia.com/blog/inside-nvidia-rubin-gpu-architecture-powering-the-era-of-agentic-ai/",
  "NVIDIA — Rubin GPU Architecture"
 ],
 "risc-v international": [
  "https://riscv.org/",
  "RISC-V International"
 ],
 "explore open instruction-set architecture and processor development.": [
  "https://riscv.org/",
  "RISC-V International"
 ],
 "gem5 computer architecture simulator": [
  "https://www.gem5.org/",
  "gem5 Computer Architecture Simulator"
 ],
 "see how researchers simulate and evaluate modern computer systems.": [
  "https://www.gem5.org/",
  "gem5 Computer Architecture Simulator"
 ],
 "netflix — python at netflix": [
  "https://netflixtechblog.com/python-at-netflix-bba45dae649e",
  "Netflix — Python at Netflix"
 ],
 "see how netflix uses python across automation, infrastructure, machine learning and data science.": [
  "https://netflixtechblog.com/python-at-netflix-bba45dae649e",
  "Netflix — Python at Netflix"
 ],
 "netflix — supporting diverse ml systems": [
  "https://netflixtechblog.com/supporting-diverse-ml-systems-at-netflix-2d2e6b6d205d",
  "Netflix — Supporting Diverse ML Systems"
 ],
 "understand how python-based data tools support production machine learning applications.": [
  "https://netflixtechblog.com/supporting-diverse-ml-systems-at-netflix-2d2e6b6d205d",
  "Netflix — Supporting Diverse ML Systems"
 ],
 "netflix — data engineering and media machine learning": [
  "https://netflixtechblog.com/from-facts-metrics-to-media-machine-learning-evolving-the-data-engineering-function-at-netflix-6dcc91058d8d",
  "Netflix — Data Engineering and Media Machine Learning"
 ],
 "explore the connection between data processing, software engineering and production ai.": [
  "https://netflixtechblog.com/from-facts-metrics-to-media-machine-learning-evolving-the-data-engineering-function-at-netflix-6dcc91058d8d",
  "Netflix — Data Engineering and Media Machine Learning"
 ],
 "nvidia — cublas": [
  "https://developer.nvidia.com/cublas",
  "NVIDIA — cuBLAS"
 ],
 "explore how gpu-accelerated matrix operations support neural networks, machine learning and scientific computing.": [
  "https://developer.nvidia.com/cublas",
  "NVIDIA — cuBLAS"
 ],
 "nvidia — machine learning and analytics": [
  "https://developer.nvidia.com/machine-learning",
  "NVIDIA — Machine Learning and Analytics"
 ],
 "see how mathematical computation is accelerated for real ai and data science applications.": [
  "https://developer.nvidia.com/machine-learning",
  "NVIDIA — Machine Learning and Analytics"
 ],
 "nvidia — cuda libraries": [
  "https://docs.nvidia.com/cuda-libraries/index.html",
  "NVIDIA — CUDA Libraries"
 ],
 "understand how linear algebra and tensor operations become high-performance computing libraries.": [
  "https://docs.nvidia.com/cuda-libraries/index.html",
  "NVIDIA — CUDA Libraries"
 ],
 "microsoft — c++ engineering": [
  "https://developer.microsoft.com/en-us/cpp",
  "Microsoft — C++ Engineering"
 ],
 "explore professional c++ development, compiler technology, game development tools and performance engineering.": [
  "https://developer.microsoft.com/en-us/cpp",
  "Microsoft — C++ Engineering"
 ],
 "microsoft — c++ team blog": [
  "https://devblogs.microsoft.com/cppblog/",
  "Microsoft — C++ Team Blog"
 ],
 "follow real engineering work on compiler optimization, language features and production c++ development.": [
  "https://devblogs.microsoft.com/cppblog/",
  "Microsoft — C++ Team Blog"
 ],
 "nvidia — cuda optimization": [
  "https://developer.nvidia.com/blog/the-modern-cuda-toolbox-in-practice-a-step-by-step-optimization-walkthrough",
  "NVIDIA — CUDA Optimization"
 ],
 "understand how performance-critical programs are profiled, debugged and optimized for gpu workloads.": [
  "https://developer.nvidia.com/blog/the-modern-cuda-toolbox-in-practice-a-step-by-step-optimization-walkthrough",
  "NVIDIA — CUDA Optimization"
 ],
 "llvm — industrial compiler infrastructure": [
  "https://llvm.org/docs/",
  "LLVM — Industrial Compiler Infrastructure"
 ],
 "explore how modern compilers translate and optimize programming languages.": [
  "https://llvm.org/docs/",
  "LLVM — Industrial Compiler Infrastructure"
 ],
 "google research — algorithms and optimization": [
  "https://research.google/teams/algorithms-optimization/",
  "Google Research — Algorithms and Optimization"
 ],
 "explore research on algorithms, graph analysis, optimization and their applications across google's business.": [
  "https://research.google/teams/algorithms-optimization/",
  "Google Research — Algorithms and Optimization"
 ],
 "google or-tools": [
  "https://developers.google.com/optimization",
  "Google OR-Tools"
 ],
 "understand how mathematical optimization solves scheduling, routing and resource allocation problems.": [
  "https://developers.google.com/optimization",
  "Google OR-Tools"
 ],
 "llvm compiler infrastructure": [
  "https://llvm.org/docs/",
  "LLVM Compiler Infrastructure"
 ],
 "observe how discrete structures, graphs and formal rules are applied in compiler engineering.": [
  "https://llvm.org/docs/",
  "LLVM Compiler Infrastructure"
 ],
 "netflix — a/b testing and data science": [
  "https://netflixtechblog.com/a-b-testing-and-beyond-improving-the-netflix-streaming-experience-with-experimentation-and-data-5b0ae9295bdf",
  "Netflix — A/B Testing and Data Science"
 ],
 "understand how controlled experiments and statistical reasoning improve streaming products.": [
  "https://netflixtechblog.com/a-b-testing-and-beyond-improving-the-netflix-streaming-experience-with-experimentation-and-data-5b0ae9295bdf",
  "Netflix — A/B Testing and Data Science"
 ],
 "netflix — experimentation at scale": [
  "https://netflixtechblog.com/experimentation-is-a-major-focus-of-data-science-across-netflix-f67923f8e985",
  "Netflix — Experimentation at Scale"
 ],
 "see how a technology company develops infrastructure to run and measure experiments.": [
  "https://netflixtechblog.com/experimentation-is-a-major-focus-of-data-science-across-netflix-f67923f8e985",
  "Netflix — Experimentation at Scale"
 ],
 "netflix — decision making": [
  "https://netflixtechblog.com/decision-making-at-netflix-33065fa06481",
  "Netflix — Decision Making"
 ],
 "study how statistical experiments and causal reasoning inform product decisions.": [
  "https://netflixtechblog.com/decision-making-at-netflix-33065fa06481",
  "Netflix — Decision Making"
 ],
 "arm — cpu architecture": [
  "https://www.arm.com/architecture/cpu",
  "Arm — CPU Architecture"
 ],
 "connect your simulated processor with real instruction-set architecture.": [
  "https://www.arm.com/architecture/cpu",
  "Arm — CPU Architecture"
 ],
 "nvidia — cpu architecture": [
  "https://developer.nvidia.com/blog/nvidia-grace-cpu-superchip-architecture-in-depth",
  "NVIDIA — CPU Architecture"
 ],
 "explore modern processor design, memory systems and computing infrastructure.": [
  "https://developer.nvidia.com/blog/nvidia-grace-cpu-superchip-architecture-in-depth",
  "NVIDIA — CPU Architecture"
 ],
 "llvm — compiler engineering": [
  "https://llvm.org/docs/",
  "LLVM — Compiler Engineering"
 ],
 "compare your educational compiler and code generator with industrial compiler infrastructure.": [
  "https://llvm.org/docs/",
  "LLVM — Compiler Engineering"
 ],
 "llvm — industry projects": [
  "https://www.llvm.org/ProjectsWithLLVM/",
  "LLVM — Industry Projects"
 ],
 "explore real applications that use llvm technology.": [
  "https://www.llvm.org/ProjectsWithLLVM/",
  "LLVM — Industry Projects"
 ],
 "linux kernel documentation": [
  "https://docs.kernel.org/",
  "Linux Kernel Documentation"
 ],
 "explore real operating system components, device drivers and memory management.": [
  "https://docs.kernel.org/",
  "Linux Kernel Documentation"
 ],
 "google v8 — javascript engine": [
  "https://v8.dev/",
  "Google V8 — JavaScript Engine"
 ],
 "explore the technology that executes javascript in chrome and node.js.": [
  "https://v8.dev/",
  "Google V8 — JavaScript Engine"
 ],
 "google v8 — engineering blog": [
  "https://v8.dev/blog",
  "Google V8 — Engineering Blog"
 ],
 "follow real compiler, garbage collection and runtime optimization work.": [
  "https://v8.dev/blog",
  "Google V8 — Engineering Blog"
 ],
 "google v8 — maglev compiler": [
  "https://v8.dev/blog/maglev",
  "Google V8 — Maglev Compiler"
 ],
 "understand how an industrial javascript compiler optimizes code execution.": [
  "https://v8.dev/blog/maglev",
  "Google V8 — Maglev Compiler"
 ],
 "google v8 — compiler architecture improvements": [
  "https://v8.dev/blog/leaving-the-sea-of-nodes",
  "Google V8 — Compiler Architecture Improvements"
 ],
 "study a real engineering decision about changing an optimizing compiler's internal representation.": [
  "https://v8.dev/blog/leaving-the-sea-of-nodes",
  "Google V8 — Compiler Architecture Improvements"
 ],
 "llvm — compiler infrastructure": [
  "https://llvm.org/docs/",
  "LLVM — Compiler Infrastructure"
 ],
 "understand how programming abstractions eventually become optimized machine instructions.": [
  "https://llvm.org/docs/",
  "LLVM — Compiler Infrastructure"
 ]
};
function referenceSuggestion(text: string): [string,string] | null {
 const exact=sourcePlanReferences[text.replace(/^Industry:\s*/i, "").trim().toLowerCase()]; if(exact) return exact;
 const item = referenceLinks.find(([pattern]) => pattern.test(text));
 return item ? [item[1], item[2]] : null;
}
function stageDetails(parts: string[]): string | null {
 const range = parts.find(part => /\d.*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec).*\d{4}/i.test(part));
 const end = range?.match(/(?:–|—|-)\s*(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/);
 const days = parts.find(part => /^\d+\s+days?$/i.test(part));
 const hours = parts.find(part => /^\d+\s+hours?$/i.test(part));
 if (!end || !days || !hours) return null;
 return `${days} · ${hours} · by ${end[1]} ${end[2]} ${end[3]}`;
}
function ReferenceEditor({step, label, run}: {step:GoalStep; label:string; run:(action:()=>Promise<unknown>)=>Promise<void>}) {
 const raw=label.replace(/^\[Reference\] (?:\d{3} )?/, ''); const split=raw.lastIndexOf(' — ');
 const [editing,setEditing]=useState(false); const [title,setTitle]=useState(split>=0?raw.slice(0,split):raw); const [url,setUrl]=useState(split>=0?raw.slice(split+3):'');
 if (!editing) return <button type="button" className="chip" onClick={()=>setEditing(true)}>Edit</button>;
 return <form className="reference-add" onSubmit={e=>{e.preventDefault(); if (!/^https?:\/\//i.test(url)) return; const start=step.title.indexOf(label); const prefix=start>=0?step.title.slice(0,start):''; const ordinal=/^\[Reference\] (\d{3} )/.exec(label)?.[1] ?? ''; void run(()=>updateOwned('goal_steps',step.id,{title:`${prefix}[Reference] ${ordinal}${title.trim()} — ${url.trim()}`})).then(()=>setEditing(false));}}><label>Reference name<input required value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Link<input required type="url" pattern="https?://.*" value={url} onChange={e=>setUrl(e.target.value)}/></label><div><button className="chip on">Save</button> <button type="button" className="chip" onClick={()=>setEditing(false)}>Cancel</button></div></form>;
}
function MilestoneEditor({step, label, display, manageOpen, run, allSteps, shortText}:{step:GoalStep;label:string;display:string;manageOpen:boolean;run:(action:()=>Promise<unknown>)=>Promise<void>;allSteps:GoalStep[];shortText?:string}) {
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
 return <div className="roadmap-topic"><label><input type="checkbox" checked={step.done} onChange={()=>void run(async()=>{ for (const item of matchingGoalSteps(step,allSteps)) await updateOwned('goal_steps',item.id,{done:!step.done},true); })}/><span className={step.done?'roadmap-done':''}>{shortText ?? display}</span></label>{manageOpen&&<div className="roadmap-topic-actions"><button type="button" className="chip" onClick={()=>setEditing(true)} aria-label={`Edit ${display}`}>Edit</button><button type="button" className="chip" aria-label={`Delete ${display}`} onClick={()=>void run(async()=>{if(label.startsWith('[Project] ')){const actions=await listOwned<{description?:string}>('planning_actions');if(actions.some(action=>action.description===projectTag(step.id)))throw new Error('Delete this project’s subtopics before deleting the project.');} await removeOwned('goal_steps',step.id)})}>Delete</button></div>}</div>;
}
const csaProjectOverviews: Record<string, { original: string; description: string }> = {
 'alu & register circuit': {original: 'Implement arithmetic logic, registers and control signals using a hardware simulator.', description: 'A small simulated processor component that combines an arithmetic logic unit with registers. It shows how a computer holds values, performs calculations and logical operations, and moves the results between registers. The finished circuit gives you a tangible view of how data changes inside a CPU.'},
 'basic computer cpu simulation': {original: "Extend your CPUSim implementation of Morris Mano's Basic Computer. Implement registers, memory, instruction decoding, arithmetic operations and the fetch-execute cycle.", description: 'A simulation of a basic computer based on Morris Mano’s architecture. The finished model represents the CPU, its registers and memory, and shows a small program progressing through the fetch, decode and execute cycle. You can observe how instructions change the machine’s state as the program runs.'},
 'cache memory simulator': {original: 'Optional — Create a Python simulator comparing direct-mapped and set-associative caches using hit rates and miss rates.', description: 'A simulator that compares direct-mapped and set-associative caches using the same sequence of memory accesses. It presents cache hits and misses so you can see how a cache’s organization affects performance. The result is a practical way to connect memory hierarchy concepts with measurable outcomes.'},
 'binary representation explorer': {original: 'An interactive tool for exploring binary, hexadecimal, signed numbers and how computers represent data.', description: 'An interactive explorer for seeing the same value in binary, hexadecimal and signed number representations. It helps make the relationship between bits and numbers visible, including how a fixed number of bits changes the range of values a computer can represent.'},
 'instruction decoder & assembler': {original: 'A tool that translates a simple assembly language into machine code and reveals how instructions are represented.', description: 'A small assembler and decoder for a simple instruction set. It shows the relationship between a readable assembly instruction and its machine-code representation, making the roles of operation codes and operands easier to understand.'},
 'cpu pipeline visualizer': {original: 'An interactive simulation of instructions moving through processor stages, showing pipeline timing and stalls.', description: 'An interactive visualization of several instructions moving through a CPU pipeline over time. It shows the stages occupied in each cycle and where a stall interrupts the flow, so the effect of overlapping instruction execution is visible rather than abstract.'},
};
const academicProjectOverviews: Record<string, string> = {
 'python problem-solving repository': 'A collection of independently solved Python problems, organized by syllabus topic. It becomes a personal practice portfolio you can revisit to see how your problem-solving and programming skills have grown.',
 'object-oriented academic management program': 'A student and course management application that keeps academic records and models the relationships between students and courses. It brings together object-oriented design and reliable handling of stored information.',
 'data processing & report generator': 'A program that turns structured data files into useful summaries and reports. It shows how a real application can identify invalid records and present the results in a form people can understand.',
 'linear algebra computational notebook': 'An illustrated computational notebook exploring vectors, matrices, linear systems and eigenvalues. It connects the mathematical methods in your book to concrete examples and calculations.',
 'mathematical visualization laboratory': 'A visual collection of interactive diagrams for vectors, projections and transformations. It gives you an intuitive view of how linear algebra changes points and shapes.',
 'c++ management application': 'A C++ application for managing a collection of records, with an organized object-oriented design and saved data. It demonstrates how a complete program can model real entities and handle invalid input.',
 'c++ data structures library': 'A small collection of data structures with examples and comparisons against standard C++ containers. It gives you a practical view of data organization, common operations and their performance.',
 'performance comparison': 'A comparison of the same computational task written in Python and C++. The result is a measured report showing differences in runtime and explaining the limits of the comparison.',
 'discrete mathematics problem portfolio': 'A collection of worked problems covering proofs, counting, recurrences and graphs. It records both the reasoning and final results, creating a useful reference for later study.',
 'graph-based curriculum planner': 'A planner that represents subjects as a graph of prerequisites. It shows valid learning sequences and illustrates how dependency relationships affect the order in which topics can be studied.',
 'graph algorithm visualization': 'An interactive view of graph traversal, shortest paths and dependencies. It makes the changing state of each algorithm visible as it explores a graph.',
 'probability simulation notebook': 'A notebook of simulations exploring random variables, probability distributions and repeated experiments. It compares observed results with theoretical expectations to make probability concepts concrete.',
 'statistical experiment analysis': 'An analysis of a simulated learning or business experiment, presenting its results and uncertainty. It illustrates how evidence can support a conclusion without treating a sample result as certainty.',
 'queueing simulation': 'A simulation of requests arriving at a service and waiting for available servers. It reveals how arrival rates and service capacity influence waiting times and utilization.',
 'functional programming laboratory': 'A collection of small programs exploring recursion, higher-order functions, data abstraction and streams. Together they demonstrate different ways to express computation and organize behavior.',
 'mini javascript interpreter': 'An interpreter for a small subset of JavaScript that evaluates expressions and handles variables and functions. It reveals how a programming language can represent and evaluate the meaning of a program.',
 'register machine & compiler': 'An advanced model connecting a simple register machine with a compiler. It makes the relationship between higher-level program expressions and lower-level machine operations visible.',
 'project 1 — boolean logic': 'A set of digital logic gates built from a single NAND primitive. The finished circuits demonstrate how fundamental logical operations can be composed into larger hardware components.',
 'project 2 — boolean arithmetic': 'A family of simulated arithmetic circuits ending in an arithmetic logic unit. The project connects binary addition and logical operations to the computation performed inside a processor.',
 'project 3 — memory': 'A simulated memory hierarchy made from registers and RAM, including a program counter. It shows how a computer stores values and keeps track of the next instruction.',
 'project 4 — machine language': 'A set of programs written in the Hack computer’s assembly language. They demonstrate how low-level instructions control memory and perform useful operations on the machine.',
 'project 5 — computer architecture': 'A working simulated computer that brings together a CPU, instruction execution and memory. It shows how the separate hardware components cooperate to run machine-language programs.',
 'project 6 — assembler': 'An assembler that translates Hack assembly programs into machine code. It illustrates the connection between human-readable instructions, symbols and executable binary instructions.',
 'project 7 — vm stack arithmetic': 'The arithmetic and memory-access portion of a virtual-machine translator. It shows how stack-based operations can be expressed as instructions for the underlying machine.',
 'project 8 — vm program control': 'A virtual-machine translator with branching, function calls and program control. The finished translator connects high-level control structures to machine-level execution.',
 'project 9 — high-level programming': 'A small application written in the Jack language for the computer you are building. It demonstrates how higher-level programs can run on top of the underlying system.',
 'project 10 — compiler syntax analysis': 'A syntax analyzer that turns Jack source code into a structured representation of its grammar. It makes tokenization and the structure of a program visible.',
 'project 11 — compiler code generation': 'A compiler component that translates Jack programs into virtual-machine instructions. It completes the bridge from high-level source code to the platform’s execution model.',
 'project 12 — operating system': 'A collection of operating-system services for the Jack platform. It illustrates the support a high-level program needs from software beneath it, such as memory and basic input or output.',
};
const fullStackProjectOverviews: Record<string, string> = {
 'professional portfolio website': 'A public portfolio that introduces you, showcases your work and gives visitors a way to get in touch. It is a place to present finished projects clearly on both phones and larger screens.',
 'deepwork notes application': 'A notes workspace for organizing ideas by topic and finding them later. It demonstrates how a responsive React application can keep a user’s work available across visits.',
 'industry project: daymark frontend dashboard': 'A dashboard prototype for seeing goals, activity and progress together. Its screens give you practice presenting real application data and handling different interface states.',
 'rest api service': 'A documented backend service that allows clients to create, read, update and delete records. It demonstrates the contract between an application’s interface and server, including validation and predictable errors.',
 'real-time notification system': 'A service that sends account-specific updates to connected users as events happen. It illustrates real-time communication and the role of background processing in a web application.',
 'industry project: authenticated ai service backend': 'An authenticated backend connecting a web application with an AI processing service. It demonstrates user permissions, file processing and streamed responses in a multi-service product.',
 'student management database': 'A database for students, courses and assessments, modeled using both relational and document approaches. It provides a practical way to compare how related academic records are stored and queried.',
 'database performance laboratory': 'A collection of database experiments comparing queries with and without indexes and exploring transactions and caching. The result is a record of measurements and what each design choice changes.',
 'industry project: multi-tenant application database': 'A PostgreSQL data model for an application used by multiple organizations. It focuses on keeping each organization’s data separate while supporting secure access and dependable operations.',
 'complete mern application': 'A deployed application bringing together a React interface, server and database. Users can sign in and work with their own saved data through a complete workflow.',
 'daymark production upgrade': 'A production-minded improvement to Daymark that brings together account security, saved goals, progress views and automated checks. It turns a familiar product into a practical full-stack case study.',
 'industry project: commercial saas platform': 'A subscription-style application with account roles, stored files and an end-to-end user workflow. Payment integration is explored in a sandbox, making it a safe prototype of a commercial product.',
 'dockerized full-stack application': 'A full-stack application packaged into separate containers for its interface, server and supporting services. It demonstrates how a consistent environment helps the application run across machines.',
 'automated deployment pipeline': 'An automated workflow that checks and builds an application before deployment. It demonstrates how repeatable delivery can reduce manual mistakes and make changes easier to review.',
 'industry project: reliable cloud application': 'A cloud-hosted application with operational features such as secure configuration, monitoring and recovery. It provides a practical view of what is needed to keep a deployed product dependable.',
 'software architecture refactoring': 'A reorganized application with clear module responsibilities and tests around important behavior. It shows how an existing codebase can become easier to understand and maintain.',
 'background job processing system': 'A system that processes work outside the main request, with visible job status and handling for failures. It demonstrates queues, retries and safeguards against performing the same work twice.',
 'industry project: scalable business processing platform': 'A platform that processes batches of business records asynchronously and reports their results. It explores reliable handling of larger workloads, failures and an audit trail.',
 'daymark ai nutrition assistant': 'A nutrition journal assistant that turns meal descriptions into reviewable estimates and stores a user’s entries. It demonstrates structured AI output, validation and private application data.',
 'ai document learning assistant': 'A study assistant that answers questions using documents the user is allowed to access. It presents relevant source citations so the user can check where an answer came from.',
 'industry project: intelligent ai saas application': 'An AI-assisted product built around a specific education or business problem. It brings together user permissions, structured workflows, evaluation and reliable application behavior.',
};
const academicOriginals: Record<string, string> = {
  "basic computer cpu simulation": "Extend your CPUSim implementation of Morris Mano's Basic Computer. Implement registers, memory, instruction decoding, arithmetic operations and the fetch-execute cycle.",
  "alu & register circuit": "Implement arithmetic logic, registers and control signals using a hardware simulator.",
  "cache memory simulator": "Optional — Create a Python simulator comparing direct-mapped and set-associative caches using hit rates and miss rates.",
  "python problem-solving repository": "Solve representative programming problems from every syllabus unit independently.",
  "object-oriented academic management program": "Build a student and course management application using classes, inheritance, files, validation and exception handling.",
  "data processing & report generator": "Read CSV and JSON files, validate records, calculate summaries and generate reports with automated tests.",
  "linear algebra computational notebook": "Implement matrix operations, Gaussian elimination, rank, vector calculations and eigenvalue examples using Python.",
  "mathematical visualization laboratory": "Optional — Visualize vectors, linear transformations, projections and geometric relationships using interactive diagrams.",
  "c++ management application": "Build a management program using classes, inheritance, templates, file storage and exception handling.",
  "c++ data structures library": "Implement selected data structures and compare their performance with standard library containers.",
  "performance comparison": "Optional — Implement the same numerical or data-processing task in Python and C++. Benchmark and explain the differences.",
  "discrete mathematics problem portfolio": "Independently solve representative proofs, counting problems, recurrence relations and graph problems.",
  "graph-based curriculum planner": "Optional — Represent subjects as a dependency graph and determine valid learning sequences using topological sorting.",
  "graph algorithm visualization": "Optional — Visualize shortest paths, graph traversal and dependency resolution.",
  "probability simulation notebook": "Simulate random variables, probability distributions and the law of large numbers using Python.",
  "statistical experiment analysis": "Optional — Analyze a simulated student-learning or business experiment and quantify uncertainty.",
  "queueing simulation": "Optional — Simulate incoming requests and service times to understand waiting times and server utilization.",
  "project 1 — boolean logic": "Build elementary logic gates from NAND gates.",
  "project 2 — boolean arithmetic": "Build adders and an arithmetic logic unit.",
  "project 3 — memory": "Build registers, RAM and a program counter.",
  "project 4 — machine language": "Write programs in Hack assembly language.",
  "project 5 — computer architecture": "Integrate the CPU, memory and instruction execution into a working computer.",
  "project 6 — assembler": "Build a translator from assembly to machine code.",
  "project 7 — vm stack arithmetic": "Build a virtual machine translator for stack operations.",
  "project 8 — vm program control": "Implement functions, branching and program control.",
  "project 9 — high-level programming": "Build a small application using Jack.",
  "project 10 — compiler syntax analysis": "Implement tokenization and parsing.",
  "project 11 — compiler code generation": "Translate Jack programs into virtual machine instructions.",
  "project 12 — operating system": "Implement selected operating system services.",
  "functional programming laboratory": "Implement higher-order functions, recursive processes, data abstraction and selected stream exercises.",
  "mini javascript interpreter": "Build an interpreter for a small JavaScript subset with expression evaluation, variables, environments and functions.",
  "register machine & compiler": "Advanced Extension — Implement selected register machine and compilation exercises from the textbook."
};
const fullStackOriginals: Record<string, string> = {
  "professional portfolio website": "Build a responsive, accessible portfolio using HTML, CSS and JavaScript.",
  "deepwork notes application": "Build a React-based notes editor with topic organization, search, routing and autosave.",
  "industry project: daymark frontend dashboard": "Develop a professional dashboard with goal tracking, charts, interactive components, responsive layouts, loading states and error handling.",
  "rest api service": "Build a tested backend supporting CRUD operations, validation and API documentation.",
  "real-time notification system": "Implement notifications, WebSockets, background jobs and user-specific events.",
  "industry project: authenticated ai service backend": "Build a secure Node.js backend connected to a Python FastAPI service, supporting user authentication, permissions, file processing and streaming responses.",
  "student management database": "Design and implement relational and document-based schemas for users, courses and assessments.",
  "database performance laboratory": "Compare indexed and non-indexed queries, experiment with transactions and implement Redis caching.",
  "industry project: multi-tenant application database": "Develop a PostgreSQL database that isolates organization data, supports secure access, migrations, transactions and tested backups.",
  "complete mern application": "Build and deploy an application with authentication, frontend, backend, database and user dashboards.",
  "daymark production upgrade": "Add secure user accounts, persistent goals, progress tracking, notifications, analytics and automated tests.",
  "industry project: commercial saas platform": "Build a subscription-based application with payments in sandbox mode, role-based permissions, file storage, admin controls and a complete user workflow.",
  "dockerized full-stack application": "Package the frontend, backend and supporting services into containers.",
  "automated deployment pipeline": "Configure GitHub Actions to run tests, build the application and deploy it securely.",
  "industry project: reliable cloud application": "Deploy a real application with HTTPS, managed secrets, automated deployment, monitoring, backups, failure recovery and cost limits.",
  "software architecture refactoring": "Refactor an existing application into maintainable modules with documented responsibilities and tests.",
  "background job processing system": "Implement queues, retries, caching, duplicate-job protection and monitoring.",
  "industry project: scalable business processing platform": "Design and implement a system that processes large batches of records asynchronously, handles failures and provides reliable results and audit logs.",
  "daymark ai nutrition assistant": "Use structured AI responses to estimate nutrition, validate output and store meal records securely.",
  "ai document learning assistant": "Build an application that answers questions about authorized study documents, retrieves relevant text and provides source citations.",
  "industry project: intelligent ai saas application": "Develop an application that solves a validated education or business problem using AI, structured workflows, user permissions, evaluation, reliable calculations and production deployment."
};
function ProjectCard({step,label,goalId,manageOpen,run,allSteps,references,isCsa=false}:{step:GoalStep;label:string;goalId:string;manageOpen:boolean;run:(action:()=>Promise<unknown>)=>Promise<void>;allSteps:GoalStep[];references:{step:GoalStep;label:string}[];isCsa?:boolean}) {
 const [open,setOpen]=useState(false);
 const clean=label.replace(/^\[Project\] /,'').replace(/^\d{3} /,''); const projectParts=clean.split(' — '); const projectName=/^Project \d+$/i.test(projectParts[0]) && projectParts.length>2 ? projectParts.slice(0,2).join(' — ') : projectParts[0];
 const projectKey=projectName.normalize('NFKC').trim().toLowerCase();
 const fullProject=clean.normalize('NFKC').trim().toLowerCase();
 const matchingKey=Object.keys(projectReferences).filter(key=>fullProject===key || fullProject.startsWith(`${key} — `)).sort((a,b)=>b.length-a.length)[0];
 const specificLinks=projectReferences[matchingKey || projectKey] || [];
 const brief=projectBriefs[matchingKey || projectKey];
 const savedDescription=clean.startsWith(`${projectName} — `)?clean.slice(projectName.length+3):'';
 const csaOverview=csaProjectOverviews[projectKey];
 const academicOriginal=academicOriginals[projectKey];
 const overview=csaOverview && savedDescription===csaOverview.original ? csaOverview.description : isCsa && academicOriginal === savedDescription && academicProjectOverviews[projectKey] ? academicProjectOverviews[projectKey] : isCsa && fullStackOriginals[projectKey] === savedDescription && fullStackProjectOverviews[projectKey] ? fullStackProjectOverviews[projectKey] : savedDescription || brief?.outcome || 'Add a description when editing this project.';
 const links = Array.from(new Map(references.flatMap(({label: ref}) => {
  const text=ref.replace(/^\[Reference\] (?:\d{3} )?/,''); const split=text.lastIndexOf(' — ');
  const candidate=split>=0?text.slice(split+3):text; const suggested=referenceSuggestion(text);
  const url=/^https?:\/\//i.test(candidate)?candidate:suggested?.[0]; if(!url)return [];
  const label=split>=0?text.slice(0,split):suggested?.[1]||url;
  const name=/^https?:\/\//i.test(label)?new URL(url).hostname.replace(/^www\./,''):label;
  return [[url,{name,url}] as const];
 })).values());
 return <details className="roadmap-project" onToggle={e=>setOpen(e.currentTarget.open)}><summary><span className="project-icon">◇</span><span><strong>{projectName}</strong><small>{isCsa?'View project overview':clean.includes(' — ')?clean.slice(clean.indexOf(' — ')+3):'Open to see project details'}</small></span><span className="project-expand" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></summary>{open && <div className="roadmap-project-content"><MilestoneEditor step={step} label={label} display={clean} shortText={isCsa?projectName:undefined} manageOpen={manageOpen} run={run} allSteps={allSteps}/>{isCsa ? <section className="csa-project-overview"><span>PROJECT OVERVIEW</span><h5>What you will build</h5><p>{overview}</p></section> : brief && <section className="project-resource-list project-brief"><strong>What you will build</strong><p>{brief.outcome}</p><ol>{brief.steps.map(item=><li key={item}>{item}</li>)}</ol></section>}<ProjectSubtopics goalId={goalId} projectId={step.id} projectTitle={projectName} manageOpen={manageOpen}/>{!isCsa && specificLinks.length>0 && <div className="project-resource-list project-specific-resources"><strong>Selected for this project</strong><p>Start with these resources for the skills this project uses.</p><div>{specificLinks.map(link=><a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.name} ↗</a>)}</div></div>}{!isCsa && links.length>0 && <div className="project-resource-list"><strong>Resources for this stage</strong><p>Use these references while building this project.</p><div>{links.map(link=><a key={link.url} href={link.url} target="_blank" rel="noopener noreferrer">{link.name} ↗</a>)}</div></div>}</div>}</details>;
}
const csaResourceNotes: Record<string, {name:string; description:string}> = {
 'nand2tetris.org/course': {name:'Nand2Tetris projects',description:'Follow practical hardware and computer-building projects, from logic gates to a working computer.'},
 'nand2tetris.org/': {name:'Nand2Tetris course',description:'Learn the complete path from basic logic to a computer system with course materials.'},
 'nand2tetris.github.io/web-ide': {name:'Hardware simulator',description:'Experiment with circuits and test your hardware designs in your browser.'},
 'riscv.org/': {name:'RISC-V International',description:'Explore an open instruction-set architecture and its specifications.'},
 'arm.com/architecture/cpu': {name:'Arm CPU architecture',description:'See how an industry processor architecture connects to the concepts you study.'},
 'gem5.org/': {name:'gem5 simulator',description:'Explore a simulator used to study computer systems and processor architecture.'},
 'nvidia-grace-cpu': {name:'NVIDIA Grace CPU',description:'Read a real-world example of CPU and system architecture.'},
 'nvidia-rubin-gpu': {name:'NVIDIA Rubin GPU',description:'Explore how modern accelerator architecture supports AI workloads.'},
};
function academicResourceDescription(url: string): string {
 const host = url.toLowerCase();
 if (host.includes('developer.mozilla.org')) return 'Learn web fundamentals, browser APIs and accessible frontend practices.';
 if (host.includes('react.dev')) return 'Learn React components, state and application patterns from the official guide.';
 if (host.includes('nextjs.org')) return 'Explore routing, rendering and full-stack features in Next.js.';
 if (host.includes('typescriptlang.org')) return 'Learn how TypeScript adds types to JavaScript projects.';
 if (host.includes('nodejs.org')) return 'Study the Node.js runtime and its server-side APIs.';
 if (host.includes('expressjs.com')) return 'Learn how to create HTTP servers and APIs with Express.';
 if (host.includes('fastapi.tiangolo.com')) return 'Learn to build and document Python APIs with FastAPI.';
 if (host.includes('socket.io')) return 'Explore real-time communication between clients and servers.';
 if (host.includes('postgresql.org')) return 'Consult the official PostgreSQL guide for SQL and database administration.';
 if (host.includes('mongodb.com')) return 'Learn document database modeling and MongoDB queries.';
 if (host.includes('mongoosejs.com')) return 'Explore models and validation for MongoDB applications.';
 if (host.includes('prisma.io')) return 'Learn schema modeling, migrations and database access with Prisma.';
 if (host.includes('redis.io')) return 'Explore Redis data structures and their uses in caching and queues.';
 if (host.includes('supabase.com')) return 'Learn Supabase database, authentication and storage features.';
 if (host.includes('owasp.org')) return 'Learn common application security risks and ways to address them.';
 if (host.includes('playwright.dev')) return 'Learn to test application behavior in real browsers.';
 if (host.includes('docker.com')) return 'Learn how containers package and run applications consistently.';
 if (host.includes('docs.github.com/en/actions')) return 'Learn how GitHub Actions automates builds, tests and deployments.';
 if (host.includes('kubernetes.io')) return 'Explore deployment and management of containerized applications.';
 if (host.includes('rabbitmq.com')) return 'Learn messaging patterns and background task processing.';
 if (host.includes('ai.google.dev')) return 'Learn how to integrate the Gemini API and its supported features.';
 if (host.includes('huggingface.co')) return 'Study machine-learning and AI concepts through guided courses.';
 if (host.includes('docs.python.org/3/library')) return 'Find the built-in Python modules available for files, data and everyday programming tasks.';
 if (host.includes('docs.python.org')) return 'Learn Python concepts and language features from the official documentation.';
 if (host.includes('mml-book')) return 'Read the mathematics foundations used in machine learning, with examples and exercises.';
 if (host.includes('3blue1brown')) return 'Build geometric intuition for vectors, matrices and linear transformations.';
 if (host.includes('ocw.mit.edu')) return 'Study course notes, lectures and exercises from MIT OpenCourseWare.';
 if (host.includes('cppreference.com')) return 'Look up C++ language features and standard library behavior.';
 if (host.includes('learncpp.com')) return 'Work through guided explanations and examples of modern C++.';
 if (host.includes('cppcoreguidelines')) return 'Study practical guidelines for designing safer, clearer C++ programs.';
 if (host.includes('exercism.org')) return 'Practise Python with exercises and feedback on solutions.';
 if (host.includes('pytest.org')) return 'Learn to test Python programs and check their behavior automatically.';
 if (host.includes('effectivepython.com')) return 'Explore practical techniques for writing clearer and more effective Python.';
 if (host.includes('numpy.org/doc/stable/reference/random')) return 'Learn to generate random samples for simulations and probability experiments.';
 if (host.includes('numpy.org')) return 'Use numerical array and linear-algebra tools in Python.';
 if (host.includes('scipy') && host.includes('stats')) return 'Explore probability distributions and statistical functions in SciPy.';
 if (host.includes('scipy')) return 'Explore scientific computing tools for numerical work in Python.';
 if (host.includes('networkx')) return 'Learn to model, analyze and visualize graphs using Python.';
 if (host.includes('visualgo')) return 'See graph and data-structure algorithms animated step by step.';
 if (host.includes('sympy')) return 'Use symbolic mathematics to manipulate expressions and explore algebra.';
 if (host.includes('stat110')) return 'Study probability through Harvard lectures and practice materials.';
 if (host.includes('seeing-theory')) return 'Explore probability and statistics using interactive visual explanations.';
 if (host.includes('craftinginterpreters')) return 'Learn how interpreters work, from language syntax to execution.';
 if (host.includes('v8.dev')) return 'Explore how a production JavaScript engine implements and optimizes code.';
 if (host.includes('llvm.org')) return 'Explore compiler infrastructure, tools and their documentation.';
 if (host.includes('netflixtechblog')) return 'Read an industry engineering example and consider how its ideas apply in practice.';
 if (host.includes('github.com')) return 'Examine the source code and documentation of a real software project.';
 if (host.includes('nand2tetris')) return 'Explore the course and projects for building a computer system from its foundations.';
 if (host.includes('sourceacademy') || host.includes('sicp')) return 'Explore the concepts and exercises from Structure and Interpretation of Computer Programs.';
 return 'Open this reference to explore the concepts and examples for this stage.';
}
function compactResourceName(text: string, link: string, split: number): string {
 const title = split >= 0 ? text.slice(0,split) : '';
 if (title && !/^https?:\/\//i.test(title)) return title;
 try { return new URL(link).hostname.replace(/^www\./,''); } catch { return 'Open reference'; }
}
function CsaResources({references}:{references:{step:GoalStep;label:string}[]}) {
 const seen=new Set<string>();
 const links=references.flatMap(({label})=>{
  const text=label.replace(/^\[Reference\] (?:\d{3} )?/, ''); const split=text.lastIndexOf(' — ');
  const raw=split>=0?text.slice(split+3):text; const suggested=referenceSuggestion(text);
  const url=/^https?:\/\//i.test(raw)?raw:suggested?.[0]; if(!url)return [];
  const key=url.replace(/\/$/,'').toLowerCase(); if(seen.has(key))return []; seen.add(key);
  const known=Object.entries(csaResourceNotes).find(([part])=>key.includes(part.replace(/\/$/,'')))?.[1];
  let fallback='Learning resource'; try { fallback=new URL(url).hostname.replace(/^www\./,''); } catch { return []; }
  const name=known?.name || (split>=0 && !/^https?:/i.test(text.slice(0,split))?text.slice(0,split):suggested?.[1]||fallback);
  return [{url,name,description:known?.description || 'Explore this resource for more context on computer architecture.'}];
 });
 return <details className="roadmap-resources csa-resources"><summary><span className="resource-heading"><strong>Resources &amp; industry references</strong><small>Handy places to learn and explore</small></span><span className="resource-count">{links.length} <span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></span></summary><div className="csa-resource-grid">{links.map(link=><article key={link.url}><div><strong>{link.name}</strong><p>{link.description}</p></div><a href={link.url} target="_blank" rel="noopener noreferrer">Open resource ↗</a></article>)}</div></details>;
}
export function RoadmapStages({steps, goal, manageOpen, run, isPersonalAccount = false}:{steps:GoalStep[];goal:Goal & {notes?:string|null};manageOpen:boolean;run:(action:()=>Promise<unknown>)=>Promise<void>;isPersonalAccount?:boolean}) {
 const groups = new Map<string, {step:GoalStep; label:string}[]>();
 for (const step of dedupeGoalSteps(steps).sort((a,b)=>/^\d{2} /.test(a.title)&&/^\d{2} /.test(b.title)?a.title.localeCompare(b.title):0)) {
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
 const tracked=dedupeGoalSteps(steps).filter(s=>!s.title.includes('|[Reference] ')); const count=tracked.filter(s=>s.done).length, percent=tracked.length?Math.round(count/tracked.length*100):Math.round(Number(goal.completion_percentage ?? 0));
 const target = /(?:daily commitment|study target)\s*:\s*(\d+\s*hours?)/i.exec(goal.notes ?? '')?.[1];
 const isPersonalFullStack = isPersonalAccount && goal.title.trim().toLowerCase() === 'full stack developer';
 const shownDeadline = isPersonalFullStack ? '2027-10-02' : goal.deadline;
 const date = shownDeadline ? new Date(`${shownDeadline}T12:00:00`).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}) : null;
 return <section className="roadmap roadmap-v2" aria-label="Goal roadmap">
  <div className="roadmap-hero"><div><span className="roadmap-kicker">YOUR LEARNING ROADMAP</span><h3>{goal.title}</h3><p>Build your skills one meaningful step at a time.</p><div className="roadmap-hero-meta">{date && <span>◷ &nbsp;By {date}</span>}{target && <span>◉ &nbsp;{target} daily</span>}<span>⚑ &nbsp;{groups.size} stages</span><span>▤ &nbsp;{tracked.length} milestones</span></div></div><div className="roadmap-hero-progress" aria-label={`${percent}% complete`}><strong>{percent}%</strong><span>{count} / {tracked.length} completed</span></div></div>
  <div className="roadmap-heading roadmap-v2-heading"><div><span className="roadmap-kicker">YOUR PATH FORWARD</span><h3>Your stages</h3></div><span>{count} of {tracked.length} completed</span></div>
  <div className="roadmap-stages">{orderedGroups.map(([name,items],index)=>{
    const trackedItems=items.filter(i=>!i.label.startsWith('[Reference] '));
    const done=trackedItems.filter(i=>i.step.done).length, progress=trackedItems.length?Math.round(done/trackedItems.length*100):0;
    const metadataItem=items.find(item=>stageDetails(item.label.split(' · ')));
    const pieces=metadataItem ? metadataItem.label.split(' · ') : items.length===1&&items[0].label!==name ? items[0].label.split(' · ') : [];
    const topics=items.filter(i=>!i.label.startsWith('[Reference] ')&&!i.label.startsWith('[Project] '));
    const projects=items.filter(i=>i.label.startsWith('[Project] '));
    const references=items.filter(i=>i.label.startsWith('[Reference] '));
    const isAcademic=goal.title.trim().toLowerCase() === "computer science academic book";
    const isCsa=isAcademic && name.trim() === "Computer System Architecture";
    const isFullStack=goal.title.trim().toLowerCase() === "full stack developer";
    const isGuided=isAcademic || isFullStack;
    const revisedStage = isPersonalAccount && isFullStack ? fullstackStages().find(stage => stage.stage === name) : undefined;
    const plannedInfo = revisedStage ? `${revisedStage.days} days · ${revisedStage.hours} hours · by ${new Date(`${revisedStage.deadline}T12:00:00`).toLocaleDateString(undefined, {day:'numeric',month:'short',year:'numeric'})}` : undefined;
    return <details className="roadmap-stage" key={name}>
      <summary><span className="roadmap-stage-icon">{String(index+1).padStart(2,'0')}</span><span className="roadmap-stage-title"><strong>{name.replace(/^\d{2} /,'')}</strong><small>{plannedInfo ?? legacy[name] ?? stageDetails(pieces) ?? (pieces.length>1 ? pieces.slice(1).join(' · ') : `${done} of ${trackedItems.length} completed`)}</small></span><span className="roadmap-stage-progress"><b>{progress}%</b><small>{done} / {trackedItems.length} done</small></span><span className="roadmap-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6"/></svg></span></summary>
      <div className="roadmap-stage-body"><div className="roadmap-bar"><i style={{width:`${progress}%`}}/></div><div className="roadmap-columns">
        <div className="roadmap-list"><div className="roadmap-section-title"><h4>Learning targets</h4><span>{topics.length}</span></div>{topics.map(({step,label})=><MilestoneEditor key={step.id} step={step} label={label} display={metadataItem?.step.id===step.id ? pieces[0] : label.replace(/^\d{3} /,'')} manageOpen={manageOpen} run={run} allSteps={steps}/>)}{manageOpen && <form className="project-subtopic-add" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const title=String(new FormData(form).get('title')||'').trim();if(title){void run(()=>saveOwned('goal_steps',{goal_id:goal.id,title:`${name}|${title}`,done:false}));form.reset();}}}><input name="title" aria-label={`Add a learning target to ${name}`} placeholder="New learning target" maxLength={200} required/><button className="chip on">+ Target</button></form>}</div>
        <div className="roadmap-list roadmap-project-list"><div className="roadmap-section-title"><h4>Projects</h4><span>{projects.length}</span></div>{projects.map(({step,label})=><ProjectCard key={step.id} step={step} label={label} goalId={goal.id} manageOpen={manageOpen} run={run} allSteps={steps} references={references} isCsa={isGuided}/>)}{!projects.length && <p className="roadmap-empty">No projects in this stage yet.</p>}
        {manageOpen && <form className="project-subtopic-add" onSubmit={e=>{e.preventDefault(); const form=e.currentTarget; const title=String(new FormData(form).get('title')||'').trim(); if(title) {void run(()=>saveOwned('goal_steps',{goal_id:goal.id,title:`${name}|[Project] ${title}`,done:false})); form.reset();}}}><input name="title" aria-label={`Add a project to ${name}`} placeholder="New project name" maxLength={200} required/><button className="chip on">+ Project</button></form>}
      {isCsa && <CsaResources references={references}/>}
      {(!isCsa || manageOpen) && (references.length>0 || manageOpen) && <details className="roadmap-resources"><summary><span className="resource-heading"><strong>Resources &amp; industry references</strong><small>Explore links and inspiration for this stage</small></span><span className="resource-count">{references.length} <span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></span></summary><div>{references.map(({step,label})=>{const text=label.replace(/^\[Reference\] (?:\d{3} )?/,''); const split=text.lastIndexOf(' — '); const link=split>=0?text.slice(split+3):(/^https?:\/\//i.test(text)?text:''); const suggested=referenceSuggestion(text);return <div className="roadmap-reference" key={step.id}><span>REFERENCE</span>{/^https?:\/\//i.test(link)?<div className="academic-reference-body"><a href={link} target="_blank" rel="noopener noreferrer">{isGuided ? compactResourceName(text,link,split) : split>=0?text.slice(0,split):link.replace(/^https?:\/\//i,'').split('/')[0].replace(/^www\./,'')} ↗</a>{isGuided && <p>{academicResourceDescription(link)}</p>}</div>:<span className="reference-description">{text}{suggested && <a href={suggested[0]} target="_blank" rel="noopener noreferrer">{suggested[1]} ↗</a>}</span>}{manageOpen&&<><ReferenceEditor step={step} label={label} run={run}/><button type="button" className="chip" onClick={()=>void run(()=>removeOwned('goal_steps',step.id))}>Delete</button></>}</div>})}{manageOpen && <form className="reference-add" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const data=new FormData(form);const title=String(data.get("title")||"").trim();const url=String(data.get("url")||"").trim();if(title && /^https?:\/\//i.test(url)){void run(()=>saveOwned("goal_steps",{goal_id:goal.id,title:`${name}|[Reference] ${title} — ${url}`,done:false}));form.reset();}}}><label>Reference name<input name="title" required maxLength={200} placeholder="e.g. GPU architecture" /></label><label>Reference link<input name="url" type="url" required pattern="https?://.*" placeholder="https://" /></label><button className="chip on">+ Add reference</button></form>}</div></details>}</div>
      </div></div>
    </details>})}{!steps.length && <p>Add milestones using the pencil to begin tracking your progress.</p>}</div>
 </section>;
}
