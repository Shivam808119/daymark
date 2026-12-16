export type PlanningRecord = { id: string; parent_id: string | null; goal_id: string | null };

/** Protect a goal-linked action's whole tree because deleting a parent cascades. */
export function unrelatedPlanningIds(actions: PlanningRecord[]): string[] {
  const protectedIds = new Set(actions.filter(action => action.goal_id).map(action => action.id));
  let changed = true;
  while (changed) {
    changed = false;
    for (const action of actions) {
      if (!action.parent_id) continue;
      if (protectedIds.has(action.id) && !protectedIds.has(action.parent_id)) { protectedIds.add(action.parent_id); changed = true; }
      if (protectedIds.has(action.parent_id) && !protectedIds.has(action.id)) { protectedIds.add(action.id); changed = true; }
    }
  }
  return actions.filter(action => !protectedIds.has(action.id)).map(action => action.id);
}
