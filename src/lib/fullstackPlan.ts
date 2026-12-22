/** The owner's full-stack plan; existing milestone IDs and completion remain authoritative. */
export const fullstackPlan = [
  { stage: 'Frontend Development', days: 35, deadline: '2027-01-25' },
  { stage: 'Backend Development', days: 50, deadline: '2027-03-16' },
  { stage: 'Database Development', days: 35, deadline: '2027-04-20' },
  { stage: 'Full-Stack Development', days: 55, deadline: '2027-06-14' },
  { stage: 'DevOps, Cloud & Deployment', days: 40, deadline: '2027-07-24' },
  { stage: 'Advanced Software Engineering', days: 35, deadline: '2027-08-28' },
  { stage: 'AI-Integrated Full-Stack Development', days: 35, deadline: '2027-10-02' },
] as const;
export const fullstackStudyMinutes = 120;
export const fullstackStartDate = '2026-12-22';

export function fullstackStages() {
  let start = fullstackStartDate;
  return fullstackPlan.map(stage => {
    const result = { ...stage, start, hours: stage.days * fullstackStudyMinutes / 60 };
    const next = new Date(`${stage.deadline}T00:00:00.000Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    start = next.toISOString().slice(0, 10);
    return result;
  });
}
