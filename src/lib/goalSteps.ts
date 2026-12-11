import type { GoalStep } from './types';

/** Only merge known alternate spellings of the same optional topic within a stage. */
export function optionalTopicKey(step: GoalStep): string | null {
  const split = step.title.indexOf('|');
  if (split < 0) return null;
  const stage = step.title.slice(0, split).trim().toLowerCase();
  const label = step.title.slice(split + 1).trim().replace(/^\d{3}\s+/, '');
  const match = /^(bootstrap|jquery|sass)\s*(?:\(optional\)|[—–-]\s*optional)$/i.exec(label);
  return match ? `${step.goal_id}|${stage}|${match[1].toLowerCase()}` : null;
}
export function dedupeGoalSteps(steps: GoalStep[]): GoalStep[] {
  const seen = new Map<string, GoalStep>();
  const result: GoalStep[] = [];
  for (const step of steps) {
    const key = optionalTopicKey(step);
    if (!key) { result.push(step); continue; }
    const old = seen.get(key);
    if (!old) { const copy = { ...step }; seen.set(key, copy); result.push(copy); }
    else if (step.done) old.done = true;
  }
  return result;
}
export function matchingGoalSteps(step: GoalStep, steps: GoalStep[]): GoalStep[] {
  const key = optionalTopicKey(step);
  return key ? steps.filter(item => optionalTopicKey(item) === key) : [step];
}
