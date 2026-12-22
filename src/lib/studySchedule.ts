/** Personal recurring study windows; breaks do not count toward completion. */
export type StudyBlock = { id: string; starts: string; ends: string; title: string; kind: 'study' | 'stack' | 'college' | 'break'; optional?: boolean; focus?: 'academic' | 'fullstack' | 'college' | 'optional' };
export const requestedHomeSchedule: StudyBlock[] = [
  { id: 'home-study-1', starts: '05:00', ends: '06:00', title: 'Study session 1', kind: 'study' },
  { id: 'home-study-2', starts: '10:00', ends: '11:40', title: 'Study session 2', kind: 'study' },
  { id: 'home-break-1', starts: '11:40', ends: '12:30', title: 'Break', kind: 'break' },
  { id: 'home-study-3', starts: '12:30', ends: '14:00', title: 'Study session 3', kind: 'study' },
  { id: 'home-break-2', starts: '14:00', ends: '14:15', title: 'Short break', kind: 'break' },
  { id: 'home-study-4', starts: '14:15', ends: '15:45', title: 'Study session 4', kind: 'study' },
  { id: 'home-break-3', starts: '15:45', ends: '16:00', title: 'Short break', kind: 'break' },
  { id: 'home-study-5', starts: '16:00', ends: '17:30', title: 'Study session 5', kind: 'study' },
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
