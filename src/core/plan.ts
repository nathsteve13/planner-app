import { type Day, type Weekday, weekday, weekStart } from './day';
import { FULL, type Percent, total } from './percent';

export const XP_TASK = 20;
export const XP_STANDARD_REACHED = 40;
export const XP_PROJECT = 100;
export const DAYS_TO_BRING_BACK = 30;
/** A task that nobody picked gets a warning from this many days before its due date. */
export const DUE_SOON = 2;

/** How important a task is: must, should or could. */
export type Tier = 0 | 1 | 2;
export const TIERS: readonly Tier[] = [0, 1, 2];

/** A big step with a few projects inside. */
export interface Milestone {
  readonly id: number;
  readonly name: string;
  readonly start: Day;
  readonly end: Day;
  /** What the user does when it is not reached in time. It can be empty. */
  readonly ifMissed: string;
  readonly deletedOn: Day | null;
}

export interface Project {
  readonly id: number;
  readonly type: string;
  readonly name: string;
  readonly colour: number;
  readonly start: Day;
  readonly end: Day;
  readonly finishedWhen: string;
  readonly milestoneId: number | null;
  /** How much it counts for its milestone. Null means an equal part of the rest. */
  readonly share: Percent | null;
  /** The day when the user stopped a late project without its result. */
  readonly closedOn: Day | null;
  /** The day when the user said that the final result is true. */
  readonly confirmedOn: Day | null;
  readonly deletedOn: Day | null;
  /** What only this type of project knows, as JSON. */
  readonly details: string | null;
}

/**
 * One row of the plan. It is one of three things:
 * a task that is done once, a habit, or one finished day of a habit ([habitId]).
 * A habit has either [repeat] days, or a number of [timesAWeek] on days that the user picks.
 */
export interface Task {
  readonly id: number;
  readonly projectId: number;
  readonly title: string;
  /** What the user entered. Null means an equal share. For a habit, this is for all its days together. */
  readonly contribution: Percent | null;
  /** The day when it must be finished. It never puts the task on a day by itself. */
  readonly due: Day | null;
  /** The day when the user wants to do it. After that day an open task is back in the list. */
  readonly pickedFor: Day | null;
  readonly repeat: readonly Weekday[];
  readonly timesAWeek: number | null;
  readonly plannedTimes: number;
  readonly tier: Tier;
  readonly habitId: number | null;
  readonly resultName: string | null;
  readonly standard: number | null;
  /** The contribution when the result is at or above [standard]. */
  readonly reached: Percent | null;
  readonly result: number | null;
  readonly doneOn: Day | null;
  /** The equal share at the moment of finishing. It keeps the shares of the other tasks as they were. */
  readonly shareWhenDone: Percent | null;
  readonly earned: Percent | null;
  readonly deletedOn: Day | null;
  /** What only this type of project knows about a finished task, as JSON. */
  readonly details: string | null;
}

/** An [id] of 0 means that it is not saved yet. */
export const newProject = (
  project: Pick<Project, 'name' | 'start' | 'end' | 'finishedWhen'> & Partial<Project>,
): Project => ({
  id: 0,
  type: 'custom',
  colour: 0,
  milestoneId: null,
  share: null,
  closedOn: null,
  confirmedOn: null,
  deletedOn: null,
  details: null,
  ...project,
});

export const newMilestone = (milestone: Pick<Milestone, 'name' | 'start' | 'end'> & Partial<Milestone>): Milestone => ({
  id: 0,
  ifMissed: '',
  deletedOn: null,
  ...milestone,
});

/** False when its result is confirmed or when the user closed it. Then its tasks are not on any day. */
export const isOpen = (project: Project) => project.confirmedOn === null && project.closedOn === null;
export const isLate = (project: Project, day: Day) => isOpen(project) && project.end < day;

export const newTask = (task: Pick<Task, 'projectId' | 'title'> & Partial<Task>): Task => ({
  id: 0,
  contribution: null,
  due: null,
  pickedFor: null,
  repeat: [],
  timesAWeek: null,
  plannedTimes: 0,
  tier: 1,
  habitId: null,
  resultName: null,
  standard: null,
  reached: null,
  result: null,
  doneOn: null,
  shareWhenDone: null,
  earned: null,
  deletedOn: null,
  details: null,
  ...task,
});

/** A habit that comes by itself on its days. */
export const hasDays = (task: Task) => task.repeat.length > 0;
/** A habit such as gym 3 times a week, on days that the user picks. */
export const isWeekly = (task: Task) => task.timesAWeek !== null;
export const isHabit = (task: Task) => hasDays(task) || isWeekly(task);
export const isDone = (task: Task) => task.doneOn !== null;
export const reachedStandard = (task: Task) =>
  task.standard !== null && task.result !== null && task.result >= task.standard;

/** Everything the user planned and did, with the rules of docs/rules.md. It never changes: saving makes a new one. */
export class Plan {
  readonly projects: readonly Project[];
  readonly deletedProjects: readonly Project[];
  /** In the order of their dates. */
  readonly milestones: readonly Milestone[];
  readonly xp: number;
  readonly level: number;

  private readonly milestoneById: ReadonlyMap<number, Milestone>;
  private readonly projectById: ReadonlyMap<number, Project>;
  private readonly rowById: ReadonlyMap<number, Task>;
  private readonly rowsByProject: ReadonlyMap<number, Task[]>;
  private readonly daysByHabit: ReadonlyMap<number, Task[]>;

  constructor(
    private readonly everyProject: readonly Project[],
    private readonly rows: readonly Task[],
    private readonly everyMilestone: readonly Milestone[] = [],
  ) {
    this.milestones = everyMilestone.filter((it) => it.deletedOn === null).sort(byDate);
    this.milestoneById = new Map(this.milestones.map((it) => [it.id, it]));
    this.projects = everyProject.filter((it) => it.deletedOn === null);
    this.deletedProjects = everyProject.filter((it) => it.deletedOn !== null && it.name !== '');
    this.projectById = new Map(this.projects.map((it) => [it.id, it]));
    this.rowById = new Map(rows.map((it) => [it.id, it]));
    this.rowsByProject = groupBy(
      rows.filter((it) => it.deletedOn === null && this.projectById.has(it.projectId)),
      (it) => it.projectId,
    );
    this.daysByHabit = groupBy(rows, (it) => it.habitId);
    // Deleted rows count too, so XP never goes down. Only undo takes XP back.
    this.xp =
      rows.filter(isDone).reduce((sum, it) => sum + xpOf(it), 0) +
      everyProject.filter((it) => it.confirmedOn !== null).length * XP_PROJECT;
    this.level = levelOf(this.xp);
  }

  /** Everything that was finished, also in projects that are deleted now. */
  get finishedRows(): readonly Task[] {
    return this.rows.filter(isDone);
  }

  project(id: number): Project | undefined {
    return this.projectById.get(id);
  }

  task(id: number): Task | undefined {
    const task = this.rowById.get(id);
    return task && task.deletedOn === null && this.projectById.has(task.projectId) ? task : undefined;
  }

  // Milestones

  milestone(id: number | null): Milestone | undefined {
    return id === null ? undefined : this.milestoneById.get(id);
  }

  /** The projects of a milestone, in the order of their dates. */
  projectsIn(milestoneId: number): Project[] {
    return this.projects.filter((it) => it.milestoneId === milestoneId).sort(byDate);
  }

  /** Projects that belong to no milestone, or to one that was deleted. */
  looseProjects(): Project[] {
    return this.projects.filter((it) => !this.milestone(it.milestoneId)).sort(byDate);
  }

  /** How much a project counts for its milestone. Projects without a share divide the rest equally. */
  share(project: Project): Percent {
    if (project.share !== null) return project.share;
    if (!this.milestone(project.milestoneId)) return 0;
    return this.equalProjectShare(project.milestoneId ?? 0, project.id);
  }

  /** The share of a project without its own number. [id] is the project itself, or 0 for a new one. */
  equalProjectShare(milestoneId: number, id = 0): Percent {
    const others = this.projectsIn(milestoneId).filter((it) => it.id !== id);
    const used = total(others.map((it) => it.share ?? 0));
    return Math.max(0, FULL - used) / (others.filter((it) => it.share === null).length + 1);
  }

  /** Each project's % × its share, added together. */
  milestoneProgress(milestoneId: number): Percent {
    const parts = this.projectsIn(milestoneId).map((it) => (this.progress(it.id) * this.share(it)) / FULL);
    return Math.min(FULL, Math.round(total(parts)));
  }

  /** What all projects of a milestone count together. It should be 100%. */
  shareTotal(milestoneId: number): Percent {
    return Math.round(total(this.projectsIn(milestoneId).map((it) => this.share(it))));
  }

  /** The tasks and habits of a project, without the finished days of its habits. */
  tasks(projectId: number): Task[] {
    return this.rowsOf(projectId).filter((it) => it.habitId === null);
  }

  openTasks(projectId: number): Task[] {
    return this.tasks(projectId)
      .filter((it) => !isDone(it))
      .sort((a, b) => +isHabit(b) - +isHabit(a) || byTier(a, b));
  }

  finishedTasks(projectId: number): Task[] {
    return this.tasks(projectId)
      .filter(isDone)
      .sort((a, b) => (b.doneOn ?? 0) - (a.doneOn ?? 0) || b.id - a.id);
  }

  // Progress

  progress(projectId: number): Percent {
    // The user can say that the result is true before every task is done.
    if (this.projectById.get(projectId)?.confirmedOn != null) return FULL;
    return Math.min(FULL, earnedIn(this.rowsOf(projectId)));
  }

  isFull(projectId: number): boolean {
    return this.progress(projectId) >= FULL;
  }

  /** The share of one more task without a contribution. [except] is a task that is being edited. */
  equalShare(projectId: number, except = 0): Percent {
    const others = this.tasks(projectId).filter((it) => it.id !== except);
    return divideRest(others, others.filter(waitsForShare).length + 1);
  }

  /** What finishing [task] gives when it has no result, or a result below the standard. */
  contribution(task: Task): Percent {
    if (isHabit(task)) return this.perDay(task);
    const own = task.contribution ?? task.shareWhenDone;
    if (own !== null) return own;
    const all = this.tasks(task.projectId);
    return divideRest(all, Math.max(1, all.filter(waitsForShare).length));
  }

  /** What all tasks of the project can give together, without good results. */
  plannedTotal(projectId: number): Percent {
    return total(this.tasks(projectId).map((it) => (isHabit(it) ? (it.contribution ?? 0) : this.contribution(it))));
  }

  habitEarned(habitId: number): Percent {
    return earnedIn(this.daysByHabit.get(habitId) ?? []);
  }

  /** The finished days of a habit. */
  habitRows(habitId: number): readonly Task[] {
    return this.daysByHabit.get(habitId) ?? [];
  }

  habitDays(habitId: number): number {
    return this.daysByHabit.get(habitId)?.length ?? 0;
  }

  /** How often the user finished a habit in the week of [day]. A week starts on Monday. */
  doneThisWeek(habitId: number, day: Day): number {
    const start = weekStart(day);
    return (this.daysByHabit.get(habitId) ?? []).filter((it) => it.doneOn !== null && it.doneOn >= start && it.doneOn < start + 7).length;
  }

  /** One day of a habit. The last day gives what is left, so all days together give exactly the contribution. */
  private perDay(habit: Task): Percent {
    if (habit.contribution === null || habit.plannedTimes === 0) return 0;
    const left = Math.max(0, habit.contribution - this.habitEarned(habit.id));
    return Math.min(left, Math.ceil(habit.contribution / habit.plannedTimes));
  }

  private rowsOf(projectId: number): Task[] {
    return this.rowsByProject.get(projectId) ?? [];
  }

  // Today

  isDue(task: Task, day: Day): boolean {
    const project = this.projectById.get(task.projectId);
    if (!project || task.habitId !== null) return false;
    if (isWeekly(task)) return isOpen(project) && (task.pickedFor === day || this.doneRow(task, day) !== undefined);
    if (hasDays(task)) return task.repeat.includes(weekday(day)) && project.start <= day && isOpen(project);
    return isDone(task) ? task.doneOn === day : isOpen(project) && task.pickedFor === day;
  }

  /** What the user picked for [day], with the most important first, and then the habits that come by themselves. */
  today(day: Day): Task[] {
    return this.allTasks()
      .filter((it) => this.isDue(it, day))
      .sort((a, b) => +hasDays(a) - +hasDays(b) || byTier(a, b));
  }

  /**
   * Everything that the user can pick for [day], the most important and the most urgent first.
   * A weekly habit is there until it is finished on that day, also when its goal is reached: one more is a bonus.
   */
  toPick(day: Day): Task[] {
    return this.projects
      .filter(isOpen)
      .flatMap((it) => this.tasks(it.id))
      .filter((it) => !hasDays(it) && !this.doneRow(it, day))
      .sort(byTier);
  }

  /** A task of a project that has not started on [day]. The list keeps these apart, because a long plan has many. */
  isForLater(task: Task, day: Day): boolean {
    const isSoon = task.due !== null && task.due <= day + DUE_SOON;
    return task.pickedFor === null && !isSoon && (this.projectById.get(task.projectId)?.start ?? day) > day;
  }

  /**
   * The tasks that wait in the list on [day] and need attention: picked for an earlier day, or due soon.
   * A weekly habit is never one of them, because skipping it is fine.
   */
  forgotten(day: Day): { notFinished: Task[]; dueSoon: Task[] } {
    const waiting = this.toPick(day).filter((it) => !isWeekly(it) && (it.pickedFor === null || it.pickedFor < day));
    const isSoon = (it: Task) => it.due !== null && it.due <= day + DUE_SOON;
    return { notFinished: waiting.filter((it) => it.pickedFor !== null && !isSoon(it)), dueSoon: waiting.filter(isSoon) };
  }

  /** The row that says that [task] is finished on [day]. A habit has one such row for each day. */
  doneRow(task: Task, day: Day): Task | undefined {
    if (isHabit(task)) return this.daysByHabit.get(task.id)?.find((it) => it.doneOn === day);
    return isDone(task) ? task : undefined;
  }

  private allTasks(): Task[] {
    return this.projects.flatMap((it) => this.tasks(it.id));
  }

  /** The row to save when the user finishes [task]. */
  finish(task: Task, day: Day, result: number | null = null): Task {
    if (isHabit(task)) {
      return newTask({ projectId: task.projectId, title: '', habitId: task.id, doneOn: day, earned: this.perDay(task) });
    }
    const normal = this.contribution(task);
    const done: Task = {
      ...task,
      pickedFor: day,
      result,
      doneOn: day,
      shareWhenDone: task.contribution === null ? normal : null,
    };
    return { ...done, earned: reachedStandard(done) ? (task.reached ?? normal) : normal };
  }

  // Game

  /** Finished days in a row. One empty day is safe, and two in a row end the streak. */
  streak(day: Day): number {
    const days = new Set(this.rows.map((it) => it.doneOn).filter((it): it is Day => it !== null && it <= day));
    let next = day;
    let count = 0;
    for (const done of [...days].sort((a, b) => b - a)) {
      if (next - done > 2) break;
      next = done;
      count++;
    }
    return count;
  }

  /** Names and texts of things that were deleted too long ago. The numbers stay, because XP must not go down. */
  toErase(day: Day): { milestones: Milestone[]; projects: Project[]; tasks: Task[] } {
    const isOld = (it: { deletedOn: Day | null }) => it.deletedOn !== null && it.deletedOn + DAYS_TO_BRING_BACK < day;
    const gone = this.everyProject.filter(isOld);
    const ids = new Set(gone.map((it) => it.id));
    return {
      milestones: this.everyMilestone.filter((it) => isOld(it) && it.name !== '').map((it) => ({ ...it, name: '', ifMissed: '' })),
      projects: gone.filter((it) => it.name !== '').map((it) => ({ ...it, name: '', finishedWhen: '', details: null })),
      tasks: this.rows
        .filter((it) => (isOld(it) || ids.has(it.projectId)) && (it.title !== '' || it.resultName !== null || it.details !== null))
        .map((it) => ({ ...it, title: '', resultName: null, details: null })),
    };
  }
}

export const xpOf = (done: Task): number => (reachedStandard(done) ? XP_STANDARD_REACHED : XP_TASK);

/** The XP where [level] begins: 0, 100, 300, 600 and so on. */
export const xpForLevel = (level: number): number => 50 * level * (level - 1);

export function levelOf(xp: number): number {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  return level;
}

/** The most important first, then the earliest due date. Tasks without a due date come last. */
const byTier = (a: Task, b: Task) => a.tier - b.tier || (a.due ?? Infinity) - (b.due ?? Infinity) || a.id - b.id;

const byDate = (a: Milestone | Project, b: Milestone | Project) => a.start - b.start || a.end - b.end || a.id - b.id;

const earnedIn = (rows: Task[]): Percent => total(rows.map((it) => it.earned ?? 0));

const waitsForShare = (task: Task) => !isHabit(task) && task.contribution === null && task.shareWhenDone === null;

function divideRest(tasks: Task[], count: number): Percent {
  const used = total(tasks.map((it) => it.contribution ?? it.shareWhenDone ?? 0));
  return Math.ceil(Math.max(0, FULL - used) / count);
}

function groupBy<T>(items: readonly T[], key: (item: T) => number | null): Map<number, T[]> {
  const groups = new Map<number, T[]>();
  for (const item of items) {
    const at = key(item);
    if (at === null) continue;
    const group = groups.get(at);
    if (group) group.push(item);
    else groups.set(at, [item]);
  }
  return groups;
}
