import { countDays, type Day, type Weekday } from './day';
import { parseNumber, parsePercent, type Percent, percentText, plainNumber } from './percent';
import { isHabit, MAX_PRIORITIES, newProject, newTask, type Plan, type Project, type Task } from './plan';

/** What is wrong with a form. The app shows one at a time, in simple words. */
export type Problem =
  | 'noName'
  | 'endBeforeStart'
  | 'noFinishedWhen'
  | 'noTitle'
  | 'noProject'
  | 'badContribution'
  | 'noDays'
  | 'pastDate'
  | 'tooManyPriorities'
  | 'badStandard'
  | 'badReached'
  | 'badResult';

export type Checked<T> = { value: T; problem?: undefined } | { problem: Problem };

export type ProjectDraft = Pick<Project, 'id' | 'name' | 'colour' | 'start' | 'end' | 'finishedWhen'>;

export function checkProject(draft: ProjectDraft, old?: Project): Checked<Project> {
  const name = draft.name.trim();
  const finishedWhen = draft.finishedWhen.trim();
  if (!name) return { problem: 'noName' };
  if (draft.end < draft.start) return { problem: 'endBeforeStart' };
  if (!finishedWhen) return { problem: 'noFinishedWhen' };
  return { value: { ...(old ?? newProject(draft)), ...draft, name, finishedWhen } };
}

export const projectDraft = ({ id, name, colour, start, end, finishedWhen }: Project): ProjectDraft => ({
  id,
  name,
  colour,
  start,
  end,
  finishedWhen,
});

/** The task form. Numbers stay text until they are checked, so the user can type freely. */
export interface TaskDraft {
  readonly id: number;
  readonly projectId: number;
  readonly title: string;
  readonly repeats: boolean;
  readonly days: readonly Weekday[];
  readonly date: Day;
  readonly contribution: string;
  readonly hasResult: boolean;
  readonly resultName: string;
  readonly standard: string;
  readonly reached: string;
  readonly priority: boolean;
}

const WORK_DAYS: readonly Weekday[] = [0, 1, 2, 3, 4];

export const newTaskDraft = (draft: Pick<TaskDraft, 'projectId' | 'date'> & Partial<TaskDraft>): TaskDraft => ({
  id: 0,
  title: '',
  repeats: false,
  days: WORK_DAYS,
  contribution: '',
  hasResult: false,
  resultName: '',
  standard: '',
  reached: '',
  priority: false,
  ...draft,
});

export const taskDraft = (task: Task, today: Day): TaskDraft => ({
  id: task.id,
  projectId: task.projectId,
  title: task.title,
  repeats: isHabit(task),
  days: isHabit(task) ? task.repeat : WORK_DAYS,
  date: task.date ?? today,
  contribution: task.contribution === null || (isHabit(task) && task.contribution === 0) ? '' : percentText(task.contribution),
  hasResult: task.standard !== null,
  resultName: task.resultName ?? '',
  standard: task.standard === null ? '' : plainNumber(task.standard),
  reached: task.reached === null ? '' : percentText(task.reached),
  priority: task.priority,
});

export function checkTask(draft: TaskDraft, plan: Plan, today: Day): Checked<Task> {
  const old = plan.task(draft.id);
  const project = plan.project(draft.projectId);
  const title = draft.title.trim();
  const contribution = parsePercent(draft.contribution);
  if (!title) return { problem: 'noTitle' };
  if (!project) return { problem: 'noProject' };
  if (draft.contribution.trim() && contribution === null) return { problem: 'badContribution' };
  const same = { id: draft.id, projectId: draft.projectId, title };
  if (draft.repeats) {
    if (draft.days.length === 0) return { problem: 'noDays' };
    const plannedTimes = plannedTimesOf(draft, plan, project, today);
    return { value: newTask({ ...same, contribution: contribution ?? 0, repeat: draft.days, plannedTimes }) };
  }
  const standard = parseNumber(draft.standard);
  const reached = parsePercent(draft.reached);
  if (draft.date < today && draft.date !== old?.date) return { problem: 'pastDate' };
  if (draft.priority && plan.priorities(draft.date, draft.id) >= MAX_PRIORITIES) return { problem: 'tooManyPriorities' };
  if (draft.hasResult && standard === null) return { problem: 'badStandard' };
  if (draft.hasResult && reached === null) return { problem: 'badReached' };
  const result = draft.hasResult ? { resultName: draft.resultName.trim() || null, standard, reached } : {};
  return { value: newTask({ ...same, contribution, date: draft.date, priority: draft.priority, ...result }) };
}

/** The number of planned days changes only when the user changes the days, so one day keeps its value. */
export function plannedTimesOf(draft: TaskDraft, plan: Plan, project: Project, today: Day): number {
  const old = plan.task(draft.id);
  if (old && isHabit(old) && sameDays(old.repeat, draft.days)) return old.plannedTimes;
  return plan.habitDays(draft.id) + countDays(draft.days, Math.max(today, project.start), project.end);
}

const sameDays = (a: readonly Weekday[], b: readonly Weekday[]) => a.length === b.length && a.every((it) => b.includes(it));

/** What one task gives in the preview of the form. Null when the text is not a number. */
export function draftContribution(draft: TaskDraft, share: Percent): Percent | null {
  if (!draft.contribution.trim()) return draft.repeats ? 0 : share;
  return parsePercent(draft.contribution);
}
