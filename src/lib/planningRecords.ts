/** Fields shared by the planner and read-only progress views. */
export type PlanningActionRecord = {
  id: string;
  title: string;
  goal_id: string | null;
  parent_id: string | null;
  scheduled_date: string | null;
  estimated_minutes: number | null;
  actual_minutes: number | null;
  status: string;
};

export function summarizeActions(actions: PlanningActionRecord[]) {
  return {
    total: actions.length,
    completed: actions.filter(action => action.status === 'completed').length,
    unfinished: actions.filter(action => action.status !== 'completed').length,
    estimatedMinutes: actions.reduce((sum, action) => sum + Math.max(0, Number(action.estimated_minutes) || 0), 0),
    actualMinutes: actions.reduce((sum, action) => sum + Math.max(0, Number(action.actual_minutes) || 0), 0),
    hasActualMinutes: actions.some(action => action.actual_minutes !== null),
  };
}
