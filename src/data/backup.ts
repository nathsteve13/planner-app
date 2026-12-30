import { type Day, dayOf, parts } from '../core/day';
import { CATEGORIES } from '../core/notes';
import type { MilestoneRow, NoteRow, ProjectRow, TaskRow } from './database';

/** All data of the app, checked. */
export interface Backup {
  readonly day: Day;
  readonly milestones: MilestoneRow[];
  readonly projects: ProjectRow[];
  readonly tasks: TaskRow[];
  readonly notes: NoteRow[];
  /** The categories of the notes. */
  readonly categories: readonly string[];
}

export type ReadBackup = { backup: Backup; problem?: undefined } | { problem: 'bad' | 'newer' };

const APP = 'planner';
/** In format 1, the day of an open task was its due date. Nobody had picked it. Format 3 added milestones, and format 4 notes. */
const FORMAT = 4;

export const dayCode = (day: Day): string => {
  const { year, month, date } = parts(day);
  return `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
};

/** Empty values are left out, which keeps the file small. */
export const writeBackup = ({ day, ...rest }: Backup): string =>
  JSON.stringify({ app: APP, format: FORMAT, day: dayCode(day), ...rest }, (_, value) => value ?? undefined);

/** Checks every value before anything is replaced, because the file can come from anywhere. */
export function readBackup(text: string): ReadBackup {
  try {
    const file = record(JSON.parse(text));
    if (file.app !== APP) return { problem: 'bad' };
    const format = whole(file.format, 1);
    if (format > FORMAT) return { problem: 'newer' };
    const milestones = format < 3 ? [] : list(file.milestones).map(readMilestone);
    const projects = list(file.projects).map(readProject);
    const tasks = list(file.tasks).map((it) => (format === 1 ? fromFormat1(readTask(it)) : readTask(it)));
    const notes = format < 4 ? [] : list(file.notes).map(readNote);
    const categories = format < 4 ? CATEGORIES : list(file.categories).map(words);
    const milestoneIds = new Set(milestones.map((it) => it.id));
    const projectIds = new Set(projects.map((it) => it.id));
    const taskIds = new Set(tasks.map((it) => it.id));
    const fits =
      milestoneIds.size === milestones.length &&
      projects.every((it) => it.milestone_id === null || milestoneIds.has(it.milestone_id)) &&
      projectIds.size === projects.length &&
      taskIds.size === tasks.length &&
      new Set(notes.map((it) => it.id)).size === notes.length &&
      categories.length > 0 &&
      tasks.every((it) => projectIds.has(it.project_id) && (it.habit_id === null || taskIds.has(it.habit_id)));
    if (!fits) return { problem: 'bad' };
    const [, year, month, date] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(words(file.day)) ?? fail();
    return { backup: { day: dayOf(+year, +month, +date), milestones, projects, tasks, notes, categories } };
  } catch {
    return { problem: 'bad' };
  }
}

function readMilestone(value: unknown): MilestoneRow {
  const row = record(value);
  const milestone: MilestoneRow = {
    id: whole(row.id, 1),
    name: words(row.name),
    start_day: day(row.start_day),
    end_day: day(row.end_day),
    if_missed: words(row.if_missed),
    deleted_on: orNull(row.deleted_on, day),
  };
  return milestone.end_day >= milestone.start_day ? milestone : fail();
}

function readNote(value: unknown): NoteRow {
  const row = record(value);
  return {
    id: whole(row.id, 1),
    day: day(row.day),
    category: words(row.category),
    project_id: orNull(row.project_id, (it) => whole(it, 1)),
    text: words(row.text),
    improved: whole(row.improved, 0, 1),
    task_id: orNull(row.task_id, (it) => whole(it, 1)),
  };
}

function readProject(value: unknown): ProjectRow {
  const row = record(value);
  const project: ProjectRow = {
    id: whole(row.id, 1),
    type: words(row.type),
    name: words(row.name),
    colour: whole(row.colour),
    start_day: day(row.start_day),
    end_day: day(row.end_day),
    finished_when: words(row.finished_when),
    milestone_id: orNull(row.milestone_id, (it) => whole(it, 1)),
    share: orNull(row.share, percent),
    closed_on: orNull(row.closed_on, day),
    confirmed_on: orNull(row.confirmed_on, day),
    deleted_on: orNull(row.deleted_on, day),
    details: orNull(row.details, words),
  };
  return project.end_day >= project.start_day ? project : fail();
}

function readTask(value: unknown): TaskRow {
  const row = record(value);
  return {
    id: whole(row.id, 1),
    project_id: whole(row.project_id, 1),
    title: words(row.title),
    contribution: orNull(row.contribution, percent),
    due_day: orNull(row.due_day, day),
    day: orNull(row.day, day),
    repeat: whole(row.repeat, 0, 127),
    times_a_week: orNull(row.times_a_week, (it) => whole(it, 1, 7)),
    planned_times: whole(row.planned_times),
    priority: whole(row.priority, 0, 2),
    habit_id: orNull(row.habit_id, (it) => whole(it, 1)),
    result_name: orNull(row.result_name, words),
    standard: orNull(row.standard, number),
    reached: orNull(row.reached, percent),
    result: orNull(row.result, number),
    done_on: orNull(row.done_on, day),
    share_when_done: orNull(row.share_when_done, percent),
    earned: orNull(row.earned, percent),
    deleted_on: orNull(row.deleted_on, day),
    details: orNull(row.details, words),
  };
}

const fromFormat1 = (task: TaskRow): TaskRow =>
  task.habit_id === null ? { ...task, due_day: task.day, day: task.done_on === null ? null : task.day } : task;

function fail(): never {
  throw new Error('This is not a backup of this app.');
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const record = (value: unknown) => (isRecord(value) ? value : fail());
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : fail());
const words = (value: unknown) => (typeof value === 'string' ? value : fail());
const number = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : fail());
const whole = (value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER) => {
  const it = number(value);
  return Number.isInteger(it) && it >= min && it <= max ? it : fail();
};
const percent = (value: unknown) => whole(value, 0, 100_000);
/** From the year 1970 to the year 2243. */
const day = (value: unknown) => whole(value, 0, 100_000);
const orNull = <T>(value: unknown, read: (value: unknown) => T): T | null => (value === undefined || value === null ? null : read(value));
