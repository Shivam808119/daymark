/** Date-only scheduling calculations. These functions never modify saved plans. */
export type DayKind = 'study' | 'rest' | 'exam' | 'exam-preparation' | 'unavailable';
export interface StudyDay { date: string; kind: DayKind }
export interface StudyCapacity {
  days: StudyDay[];
  availableDays: number;
  blockedDays: number;
  requiredHours: number;
  dailyCapacity: number;
  requiredDailyHours: number | null;
  fits: boolean;
}

export interface BlockingNotice { event_date: string; category: string; status: string; blocks_study: boolean; preparation_days: number }

/** Expand preparation periods and deduplicate dates before scheduling. */
export function blockingDates(notices: BlockingNotice[]): { examDates: string[]; unavailableDates: string[] } {
  const exams = new Set<string>(); const blocked = new Set<string>();
  for (const notice of notices) {
    if (notice.status !== 'active') continue;
    if (!validDate(notice.event_date) || !Number.isInteger(notice.preparation_days) || notice.preparation_days < 0 || notice.preparation_days > 365) throw new Error('Invalid notice date or preparation period.');
    if (notice.category === 'exam') exams.add(notice.event_date);
    if (notice.blocks_study || notice.category === 'exam') {
      blocked.add(notice.event_date);
      const prepDays = notice.category === 'exam' ? Math.max(1, notice.preparation_days) : notice.preparation_days;
      for (let i = 1; i <= prepDays; i++) blocked.add(addDays(notice.event_date, -i));
    }
  }
  return { examDates: [...exams], unavailableDates: [...blocked] };
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Exam days take precedence over preparation, which takes precedence over rest. */
export function calculateStudyCapacity(input: {
  start: string; end: string; examDates: string[]; unavailableDates?: string[];
  requiredHours: number; dailyCapacity: number;
}): StudyCapacity {
  const { start, end, examDates, requiredHours, dailyCapacity } = input;
  if (!validDate(start) || !validDate(end) || end < start ||
      !examDates.every(validDate) || !(input.unavailableDates ?? []).every(validDate) ||
      !Number.isFinite(requiredHours) || requiredHours < 0 || !Number.isFinite(dailyCapacity) || dailyCapacity < 0) {
    throw new Error('Provide valid dates and non-negative study hours.');
  }
  if ((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000 > 3660 || end === '9999-12-31') {
    throw new Error('Choose a planning period of at most ten years.');
  }
  const exams = new Set(examDates);
  const preparation = new Set(examDates.map(date => addDays(date, -1)));
  const unavailable = new Set(input.unavailableDates ?? []);
  const days: StudyDay[] = [];
  for (let date = start; date <= end; date = addDays(date, 1)) {
    const kind: DayKind = exams.has(date) ? 'exam' : preparation.has(date) ? 'exam-preparation'
      : unavailable.has(date) ? 'unavailable' : new Date(`${date}T00:00:00Z`).getUTCDay() === 0 ? 'rest' : 'study';
    days.push({ date, kind });
  }
  const availableDays = days.filter(day => day.kind === 'study').length;
  return { days, availableDays, blockedDays: days.length - availableDays, requiredHours, dailyCapacity,
    requiredDailyHours: availableDays ? requiredHours / availableDays : null,
    fits: requiredHours <= availableDays * dailyCapacity };
}

export interface SchedulableAction {
  id: string; scheduledDate: string | null; minutes: number; status: string; locked: boolean;
}
export interface ProposedMove { id: string; from: string | null; to: string; expectedMinutes: number }

/** Preview future changes only; locked and completed work always retain their dates. */
export function previewSchedule(input: {
  start: string; end: string; examDates: string[]; unavailableDates?: string[];
  dailyMinutes: number; actions: SchedulableAction[];
}): { moves: ProposedMove[]; unplaced: string[] } {
  if (!Number.isInteger(input.dailyMinutes) || input.dailyMinutes < 0 || new Set(input.actions.map(a => a.id)).size !== input.actions.length ||
      input.actions.some(a => !Number.isInteger(a.minutes) || a.minutes < 0 || (a.scheduledDate !== null && !validDate(a.scheduledDate)))) {
    throw new Error('Provide valid dates and non-negative whole minutes.');
  }
  const result = calculateStudyCapacity({ start: input.start, end: input.end, examDates: input.examDates,
    unavailableDates: input.unavailableDates, requiredHours: 0, dailyCapacity: input.dailyMinutes / 60 });
  const remaining = new Map(result.days.filter(d => d.kind === 'study').map(d => [d.date, input.dailyMinutes]));
  const fixed = input.actions.filter(a => a.locked || a.status === 'completed' || (a.scheduledDate !== null && (a.scheduledDate < input.start || a.scheduledDate > input.end)));
  for (const action of fixed) {
    if (action.scheduledDate && remaining.has(action.scheduledDate)) remaining.set(action.scheduledDate, Math.max(0, remaining.get(action.scheduledDate)! - action.minutes));
  }
  const moves: ProposedMove[] = []; const unplaced: string[] = [];
  for (const action of input.actions.filter(a => !fixed.includes(a))) {
    // An unknown duration must not be treated as zero workload.
    if (action.minutes === 0) { unplaced.push(action.id); continue; }
    const slot = [...remaining].find(([, minutes]) => minutes >= action.minutes);
    if (!slot) { unplaced.push(action.id); continue; }
    remaining.set(slot[0], slot[1] - action.minutes);
    if (slot[0] !== action.scheduledDate) moves.push({ id: action.id, from: action.scheduledDate, to: slot[0], expectedMinutes: action.minutes });
  }
  return { moves, unplaced };
}
