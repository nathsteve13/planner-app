import { countDays, type Day, type Weekday } from './day';
import { parseNumber, parsePercent, type Percent, percentText, plainNumber } from './percent';
import { newGuide, readGuide, writeGuide } from './guide';
import { hasDays, isHabit, isWeekly, type Milestone, newMilestone, newProject, newTask, type Plan, type Project, type Task, type Tier } from './plan';

/** What is wrong with a form. The app shows one at a time, in simple words. */
export type Problem =
  | 'noName'
  | 'endBeforeStart'
  | 'noFinishedWhen'
  | 'badShare'
  | 'noMilestoneName'
  | 'noNote'
  | 'badCategory'
  | 'noAction'
  | 'noExerciseName'
  | 'knownExercise'
  | 'noMuscle'
  | 'noTitle'
  | 'noProject'
  | 'badContribution'
  | 'noDays'
  | 'pastDate'
  | 'badStandard'
  | 'badReached'
  | 'badResult';

export type Checked<T> = { value: T; problem?: undefined } | { problem: Problem };

export type ProjectDraft = Pick<Project, 'id' | 'name' | 'colour' | 'start' | 'end' | 'finishedWhen' | 'milestoneId'> & {
  /** Empty means an equal share. */
  readonly share: string;
};

export function checkProject(draft: ProjectDraft, old?: Project): Checked<Project> {
  const name = draft.name.trim();
  const finishedWhen = draft.finishedWhen.trim();
  if (!name) return { problem: 'noName' };
  if (draft.end < draft.start) return { problem: 'endBeforeStart' };
  if (!finishedWhen) return { problem: 'noFinishedWhen' };
  const share = draft.milestoneId === null ? null : parsePercent(draft.share);
  if (draft.milestoneId !== null && draft.share.trim() && share === null) return { problem: 'badShare' };
  const saved = { ...draft, name, finishedWhen, share };
  return { value: { ...(old ?? newProject(saved)), ...saved } };
}

export type MilestoneDraft = Pick<Milestone, 'id' | 'name' | 'start' | 'end' | 'ifMissed'>;

export function checkMilestone(draft: MilestoneDraft): Checked<Milestone> {
  const name = draft.name.trim();
  if (!name) return { problem: 'noMilestoneName' };
  if (draft.end < draft.start) return { problem: 'endBeforeStart' };
  return { value: newMilestone({ ...draft, name, ifMissed: draft.ifMissed.trim() }) };
}

export const projectDraft = ({ id, name, colour, start, end, finishedWhen, milestoneId, share }: Project): ProjectDraft => ({
  id,
  name,
  colour,
  start,
  end,
  finishedWhen,
  milestoneId,
  share: share === null ? '' : percentText(share),
});

/** Once, on fixed days of the week, or some times a week on days that the user picks. */
export type Kind = 'once' | 'days' | 'week';

/** The task form. Numbers stay text until they are checked, so the user can type freely. */
export interface TaskDraft {
  readonly id: number;
  readonly projectId: number;
  readonly title: string;
  readonly kind: Kind;
  readonly days: readonly Weekday[];
  readonly timesAWeek: number;
  /** Null means the end of the project. */
  readonly due: Day | null;
  readonly pickedFor: Day | null;
  readonly contribution: string;
  readonly hasResult: boolean;
  readonly resultName: string;
  readonly standard: string;
  readonly reached: string;
  readonly tier: Tier;
  readonly about: string;
  /** One box for each line. */
  readonly steps: string;
}

const WORK_DAYS: readonly Weekday[] = [0, 1, 2, 3, 4];

export const newTaskDraft = (draft: Pick<TaskDraft, 'projectId'> & Partial<TaskDraft>): TaskDraft => ({
  id: 0,
  title: '',
  kind: 'once',
  days: WORK_DAYS,
  timesAWeek: 3,
  due: null,
  pickedFor: null,
  contribution: '',
  hasResult: false,
  resultName: '',
  standard: '',
  reached: '',
  tier: 1,
  about: '',
  steps: '',
  ...draft,
});

export const taskDraft = (task: Task, today: Day): TaskDraft => ({
  id: task.id,
  projectId: task.projectId,
  title: task.title,
  kind: isWeekly(task) ? 'week' : hasDays(task) ? 'days' : 'once',
  days: hasDays(task) ? task.repeat : WORK_DAYS,
  timesAWeek: task.timesAWeek ?? 3,
  due: task.due,
  // A day that has passed means that the task is back in the list.
  pickedFor: task.pickedFor !== null && task.pickedFor >= today ? task.pickedFor : null,
  contribution: task.contribution === null || (isHabit(task) && task.contribution === 0) ? '' : percentText(task.contribution),
  hasResult: task.standard !== null,
  resultName: task.resultName ?? '',
  standard: task.standard === null ? '' : plainNumber(task.standard),
  reached: task.reached === null ? '' : percentText(task.reached),
  tier: task.tier,
  about: readGuide(task.details).about,
  steps: readGuide(task.details).steps.map((it) => it.text).join('\n'),
});

export function checkTask(draft: TaskDraft, plan: Plan, today: Day): Checked<Task> {
  const old = plan.task(draft.id);
  const project = plan.project(draft.projectId);
  const title = draft.title.trim();
  const contribution = parsePercent(draft.contribution);
  if (!title) return { problem: 'noTitle' };
  if (!project) return { problem: 'noProject' };
  if (draft.contribution.trim() && contribution === null) return { problem: 'badContribution' };
  const same = { id: draft.id, projectId: draft.projectId, title, details: writeGuide(newGuide(draft.about, draft.kind === 'once' ? draft.steps.split('\n') : [], old && readGuide(old.details))) };
  if (draft.kind !== 'once') {
    if (draft.kind === 'days' && draft.days.length === 0) return { problem: 'noDays' };
    const habit = { ...same, contribution: contribution ?? 0, plannedTimes: plannedTimesOf(draft, plan, project, today) };
    const { timesAWeek, tier, pickedFor } = draft;
    return { value: newTask(draft.kind === 'days' ? { ...habit, repeat: draft.days } : { ...habit, timesAWeek, tier, pickedFor }) };
  }
  const standard = parseNumber(draft.standard);
  const reached = parsePercent(draft.reached);
  const due = dueOf(draft, project, today);
  if (due < today && due !== old?.due) return { problem: 'pastDate' };
  if (draft.hasResult && standard === null) return { problem: 'badStandard' };
  if (draft.hasResult && reached === null) return { problem: 'badReached' };
  const result = draft.hasResult ? { resultName: draft.resultName.trim() || null, standard, reached } : {};
  return { value: newTask({ ...same, contribution, due, pickedFor: draft.pickedFor, tier: draft.tier, ...result }) };
}

/** The due date that the form shows and saves. */
export const dueOf = (draft: TaskDraft, project: Project, today: Day): Day => draft.due ?? Math.max(project.end, today);

/** The number of planned days changes only when the user changes the days, so one day keeps its value. */
export function plannedTimesOf(draft: TaskDraft, plan: Plan, project: Project, today: Day): number {
  const old = plan.task(draft.id);
  const isWeek = draft.kind === 'week';
  if (old && (isWeek ? old.timesAWeek === draft.timesAWeek : hasDays(old) && sameDays(old.repeat, draft.days))) return old.plannedTimes;
  return plan.habitDays(draft.id) + timesUntilEnd(project, today, isWeek ? draft.timesAWeek : draft.days);
}

/** How often a habit comes from today to the end of its project. */
export function timesUntilEnd(project: Pick<Project, 'start' | 'end'>, today: Day, habit: number | readonly Weekday[]): number {
  const from = Math.max(today, project.start);
  if (typeof habit !== 'number') return countDays(habit, from, project.end);
  return Math.max(0, Math.ceil((project.end - from + 1) / 7)) * habit;
}

const sameDays = (a: readonly Weekday[], b: readonly Weekday[]) => a.length === b.length && a.every((it) => b.includes(it));

/** What one task gives in the preview of the form. Null when the text is not a number. */
export function draftContribution(draft: TaskDraft, share: Percent): Percent | null {
  if (!draft.contribution.trim()) return draft.kind === 'once' ? share : 0;
  return parsePercent(draft.contribution);
}
