import type { SQLiteDatabase } from 'expo-sqlite';
import type { Day, Weekday } from '../core/day';
import { WEEK } from '../core/day';
import type { Note } from '../core/notes';
import { type Milestone, type Project, type Task, TIERS } from '../core/plan';

/**
 * Each step brings the database one version further. Never change a step that people already have:
 * add a new one, so the data of an older app still opens.
 */
export const STEPS = [
  `CREATE TABLE projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    colour INTEGER NOT NULL,
    start_day INTEGER NOT NULL,
    end_day INTEGER NOT NULL,
    finished_when TEXT NOT NULL,
    confirmed_on INTEGER,
    deleted_on INTEGER,
    details TEXT
  );
  CREATE TABLE tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    contribution INTEGER,
    day INTEGER,
    repeat INTEGER NOT NULL,
    planned_times INTEGER NOT NULL,
    priority INTEGER NOT NULL,
    habit_id INTEGER,
    result_name TEXT,
    standard REAL,
    reached INTEGER,
    result REAL,
    done_on INTEGER,
    share_when_done INTEGER,
    earned INTEGER,
    deleted_on INTEGER,
    details TEXT
  );
  CREATE TABLE settings (name TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);`,
  // Before this step, the day of a task was both its due date and the day to do it. Now the user picks that day.
  `ALTER TABLE tasks ADD COLUMN due_day INTEGER;
  UPDATE tasks SET due_day = day WHERE repeat = 0 AND habit_id IS NULL;
  UPDATE tasks SET day = NULL WHERE done_on IS NULL;`,
  'ALTER TABLE tasks ADD COLUMN times_a_week INTEGER;',
  `CREATE TABLE milestones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    start_day INTEGER NOT NULL,
    end_day INTEGER NOT NULL,
    if_missed TEXT NOT NULL,
    deleted_on INTEGER
  );
  ALTER TABLE projects ADD COLUMN milestone_id INTEGER;
  ALTER TABLE projects ADD COLUMN share INTEGER;
  ALTER TABLE projects ADD COLUMN closed_on INTEGER;`,
  `CREATE TABLE notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day INTEGER NOT NULL,
    category TEXT NOT NULL,
    project_id INTEGER,
    text TEXT NOT NULL,
    improved INTEGER NOT NULL,
    task_id INTEGER
  );`,
];

export class NewerDatabase extends Error {}

export function prepare(db: SQLiteDatabase) {
  // The log keeps the data whole when the phone switches off in the middle of saving.
  db.execSync('PRAGMA journal_mode = WAL');
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  if (version > STEPS.length) throw new NewerDatabase();
  for (let next = version; next < STEPS.length; next++) {
    db.withTransactionSync(() => {
      db.execSync(STEPS[next]);
      db.execSync(`PRAGMA user_version = ${next + 1}`);
    });
  }
}

/** A row as it is saved, in the table and in a backup. */
export interface MilestoneRow {
  id: number;
  name: string;
  start_day: Day;
  end_day: Day;
  if_missed: string;
  deleted_on: Day | null;
}

export interface ProjectRow {
  id: number;
  type: string;
  name: string;
  colour: number;
  start_day: Day;
  end_day: Day;
  finished_when: string;
  milestone_id: number | null;
  share: number | null;
  closed_on: Day | null;
  confirmed_on: Day | null;
  deleted_on: Day | null;
  /** What only this type of project knows, as JSON. */
  details: string | null;
}

export interface TaskRow {
  id: number;
  project_id: number;
  title: string;
  contribution: number | null;
  due_day: Day | null;
  /** The day that the user picked to do it. */
  day: Day | null;
  /** One bit for each weekday. Monday is 1. */
  repeat: number;
  times_a_week: number | null;
  planned_times: number;
  /** 1 is must, 0 is should and 2 is could. The first version had only 0 and 1. */
  priority: number;
  habit_id: number | null;
  result_name: string | null;
  standard: number | null;
  reached: number | null;
  result: number | null;
  done_on: Day | null;
  share_when_done: number | null;
  earned: number | null;
  deleted_on: Day | null;
  details: string | null;
}

export interface NoteRow {
  id: number;
  day: Day;
  category: string;
  project_id: number | null;
  text: string;
  /** 1 is improved, and 0 is still a problem. */
  improved: number;
  task_id: number | null;
}

export const toNote = (row: NoteRow): Note => ({
  id: row.id,
  day: row.day,
  category: row.category,
  projectId: row.project_id,
  text: row.text,
  improved: row.improved === 1,
  taskId: row.task_id,
});

export const fromNote = (it: Note): NoteRow => ({
  id: it.id,
  day: it.day,
  category: it.category,
  project_id: it.projectId,
  text: it.text,
  improved: it.improved ? 1 : 0,
  task_id: it.taskId,
});

export const toMilestone = (row: MilestoneRow): Milestone => ({
  id: row.id,
  name: row.name,
  start: row.start_day,
  end: row.end_day,
  ifMissed: row.if_missed,
  deletedOn: row.deleted_on,
});

export const fromMilestone = (it: Milestone): MilestoneRow => ({
  id: it.id,
  name: it.name,
  start_day: it.start,
  end_day: it.end,
  if_missed: it.ifMissed,
  deleted_on: it.deletedOn,
});

export const toProject = (row: ProjectRow): Project => ({
  id: row.id,
  type: row.type,
  name: row.name,
  colour: row.colour,
  start: row.start_day,
  end: row.end_day,
  finishedWhen: row.finished_when,
  milestoneId: row.milestone_id,
  share: row.share,
  closedOn: row.closed_on,
  details: row.details,
  confirmedOn: row.confirmed_on,
  deletedOn: row.deleted_on,
});

export const fromProject = (it: Project): ProjectRow => ({
  id: it.id,
  type: it.type,
  name: it.name,
  colour: it.colour,
  start_day: it.start,
  end_day: it.end,
  finished_when: it.finishedWhen,
  milestone_id: it.milestoneId,
  share: it.share,
  closed_on: it.closedOn,
  details: it.details,
  confirmed_on: it.confirmedOn,
  deleted_on: it.deletedOn,
});

/** The saved number of each tier. */
const PRIORITIES = [1, 0, 2];

export const toTask = (row: TaskRow): Task => ({
  id: row.id,
  projectId: row.project_id,
  title: row.title,
  contribution: row.contribution,
  due: row.due_day,
  pickedFor: row.day,
  repeat: WEEK.filter((it) => row.repeat & (1 << it)),
  timesAWeek: row.times_a_week,
  plannedTimes: row.planned_times,
  tier: TIERS[PRIORITIES.indexOf(row.priority)] ?? 1,
  habitId: row.habit_id,
  resultName: row.result_name,
  standard: row.standard,
  reached: row.reached,
  result: row.result,
  doneOn: row.done_on,
  shareWhenDone: row.share_when_done,
  earned: row.earned,
  details: row.details,
  deletedOn: row.deleted_on,
});

export const fromTask = (it: Task): TaskRow => ({
  id: it.id,
  project_id: it.projectId,
  title: it.title,
  contribution: it.contribution,
  due_day: it.due,
  day: it.pickedFor,
  repeat: it.repeat.reduce((bits: number, day: Weekday) => bits | (1 << day), 0),
  times_a_week: it.timesAWeek,
  planned_times: it.plannedTimes,
  priority: PRIORITIES[it.tier],
  habit_id: it.habitId,
  result_name: it.resultName,
  standard: it.standard,
  reached: it.reached,
  result: it.result,
  done_on: it.doneOn,
  share_when_done: it.shareWhenDone,
  earned: it.earned,
  details: it.details,
  deleted_on: it.deletedOn,
});
