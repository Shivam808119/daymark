/** The requested home-day schedule. Breaks and the optional session are not required work. */
export type StudyBlock = { id: string; starts: string; ends: string; title: string; kind: 'study' | 'stack' | 'college' | 'break'; optional?: boolean; focus?: 'academic' | 'fullstack' | 'college' | 'optional' };
export const requestedHomeSchedule: StudyBlock[] = [
  { id: 'home-optional', starts: '05:00', ends: '06:00', title: 'Optional revision, research papers or additional learning', kind: 'study', optional: true, focus: 'optional' },
  { id: 'home-academic-1', starts: '10:00', ends: '11:40', title: 'Computer science textbook study', kind: 'study', focus: 'academic' },
  { id: 'home-break-1', starts: '11:40', ends: '12:20', title: 'Break', kind: 'break' },
  { id: 'home-academic-2', starts: '12:20', ends: '14:00', title: 'Computer science textbook study', kind: 'study', focus: 'academic' },
  { id: 'home-break-2', starts: '14:00', ends: '14:50', title: 'Break', kind: 'break' },
  { id: 'home-academic-3', starts: '14:50', ends: '15:30', title: 'Computer science exercises, notes and revision', kind: 'study', focus: 'academic' },
  { id: 'home-break-3', starts: '15:30', ends: '15:45', title: 'Short break', kind: 'break' },
  { id: 'home-transition', starts: '15:45', ends: '16:00', title: 'Transition time', kind: 'break' },
  { id: 'home-college', starts: '16:00', ends: '17:30', title: 'College assignments, practicals and supplementary learning', kind: 'college', focus: 'college' },
  { id: 'home-fullstack', starts: '20:30', ends: '22:30', title: 'Full-stack development', kind: 'stack', focus: 'fullstack' },
];
export function minutesBetween(starts: string, ends: string): number {
  const minutes = (time: string) => { const [hours, minutes] = time.split(':').map(Number); return 60 * hours + minutes; };
  return minutes(ends) - minutes(starts);
}
export function requiredBlocks<T extends { kind?: string; optional?: boolean }>(blocks: T[]): T[] {
  return blocks.filter(block => block.kind !== 'break' && !block.optional);
}
export function requiredCompletion<T extends { id: string; kind?: string; optional?: boolean }>(blocks: T[], completed: string[]) {
  const required = requiredBlocks(blocks);
  const done = required.filter(block => completed.includes(block.id)).length;
  return { done, total: required.length, percent: required.length ? Math.round(100 * done / required.length) : 0 };
}
