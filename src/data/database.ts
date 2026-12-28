import type { SQLiteDatabase } from 'expo-sqlite';
import type { Day, Weekday } from '../core/day';
import { WEEK } from '../core/day';
import type { Project, Task } from '../core/plan';

/**
 * Each step brings the database one version further. Never change a step that people already have:
 * add a new one, so the data of an older app still opens.
 */
const STEPS = [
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
export interface ProjectRow {
  id: number;
  type: string;
  name: string;
  colour: number;
  start_day: Day;
  end_day: Day;
  finished_when: string;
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
  day: Day | null;
  /** One bit for each weekday. Monday is 1. */
  repeat: number;
  planned_times: number;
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

export const toProject = (row: ProjectRow): Project => ({
  id: row.id,
  type: row.type,
  name: row.name,
  colour: row.colour,
  start: row.start_day,
  end: row.end_day,
  finishedWhen: row.finished_when,
  confirmedOn: row.confirmed_on,
  deletedOn: row.deleted_on,
});

export const fromProject = (it: Project): Omit<ProjectRow, 'details'> => ({
  id: it.id,
  type: it.type,
  name: it.name,
  colour: it.colour,
  start_day: it.start,
  end_day: it.end,
  finished_when: it.finishedWhen,
  confirmed_on: it.confirmedOn,
  deleted_on: it.deletedOn,
});

export const toTask = (row: TaskRow): Task => ({
  id: row.id,
  projectId: row.project_id,
  title: row.title,
  contribution: row.contribution,
  date: row.day,
  repeat: WEEK.filter((it) => row.repeat & (1 << it)),
  plannedTimes: row.planned_times,
  priority: row.priority === 1,
  habitId: row.habit_id,
  resultName: row.result_name,
  standard: row.standard,
  reached: row.reached,
  result: row.result,
  doneOn: row.done_on,
  shareWhenDone: row.share_when_done,
  earned: row.earned,
  deletedOn: row.deleted_on,
});

export const fromTask = (it: Task): Omit<TaskRow, 'details'> => ({
  id: it.id,
  project_id: it.projectId,
  title: it.title,
  contribution: it.contribution,
  day: it.date,
  repeat: it.repeat.reduce((bits: number, day: Weekday) => bits | (1 << day), 0),
  planned_times: it.plannedTimes,
  priority: it.priority ? 1 : 0,
  habit_id: it.habitId,
  result_name: it.resultName,
  standard: it.standard,
  reached: it.reached,
  result: it.result,
  done_on: it.doneOn,
  share_when_done: it.shareWhenDone,
  earned: it.earned,
  deleted_on: it.deletedOn,
});
