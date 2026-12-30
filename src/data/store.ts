import type { SQLiteDatabase } from 'expo-sqlite';
import { type Day, planningDay } from '../core/day';
import type { Percent } from '../core/percent';
import { hasDays, isDone, type Milestone, Plan, type Project, type Task } from '../core/plan';
import { type Backup, writeBackup } from './backup';
import {
  fromMilestone, fromProject, fromTask, type MilestoneRow, prepare, type ProjectRow, type TaskRow, toMilestone, toProject, toTask,
} from './database';

/** What the screens show. A change makes a new one. */
export interface Data {
  readonly plan: Plan;
  readonly day: Day;
  readonly lastBackup: Day | null;
}

/** What the app shows after a task is finished. [newLevel] is null when the level stayed the same. */
export interface Finished {
  readonly rowId: number;
  readonly before: Percent;
  readonly newLevel: number | null;
}

/**
 * The only way to the database. Each action saves everything or nothing, and it is saved before the function returns.
 * So nothing is lost when the user closes the app at once.
 */
export class Store {
  data: Data;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly db: SQLiteDatabase,
    private readonly now: () => Date = () => new Date(),
  ) {
    prepare(db);
    this.data = this.read();
    this.eraseOldTexts();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** The app can stay open overnight, so the screens ask for the time again when the user comes back. */
  lookAtClock() {
    if (planningDay(this.now()) !== this.data.day) this.change(() => {});
  }

  saveMilestone(milestone: Milestone): number {
    return this.change(() => this.write('milestones', fromMilestone(milestone)));
  }

  /** Its projects stay. Until it is brought back, they belong to no milestone. */
  deleteMilestone = (milestone: Milestone) => this.saveMilestone({ ...milestone, deletedOn: this.data.day });
  bringBackMilestone = (milestone: Milestone) => this.saveMilestone({ ...milestone, deletedOn: null });

  /** Saves a new or changed project and returns its ID. */
  saveProject(project: Project): number {
    return this.change(() => this.write('projects', fromProject(project)));
  }

  saveTask(task: Task): number {
    return this.change(() => this.write('tasks', fromTask(task)));
  }

  /**
   * Finishes a task, or a habit for today. A second quick tap changes nothing and returns null.
   * With [again], a finished task gets a new result.
   */
  finish(taskId: number, result: number | null = null, again = false): Finished | null {
    return this.change(() => {
      let { plan, day } = this.data;
      const old = plan.task(taskId);
      if (!old) return null;
      const done = plan.doneRow(old, day);
      if (done) {
        if (!again) return null;
        day = done.doneOn ?? day;
        this.takeBack(done);
        plan = this.read().plan;
      }
      const task = plan.task(taskId);
      if (!task) return null;
      const rowId = this.write('tasks', fromTask(plan.finish(task, day, result)));
      const { level } = this.read().plan;
      return { rowId, before: plan.progress(task.projectId), newLevel: level > plan.level ? level : null };
    });
  }

  /** Picks a task for [day]. Null puts it back in the list. */
  pick(taskId: number, day: Day | null) {
    this.change(() => {
      const task = this.data.plan.task(taskId);
      if (task && !isDone(task) && !hasDays(task)) this.write('tasks', fromTask({ ...task, pickedFor: day }));
    });
  }

  /** Takes a finished task back. The day of a habit is removed, and a normal task is open again. */
  undo(done: Task) {
    this.change(() => this.takeBack(done));
  }

  private takeBack(done: Task) {
    if (done.habitId !== null) this.db.runSync('DELETE FROM tasks WHERE id = ? AND habit_id IS NOT NULL', done.id);
    else this.write('tasks', fromTask({ ...done, doneOn: null, result: null, shareWhenDone: null, earned: null }));
  }

  /** The user says that the final result is true. */
  confirm(project: Project) {
    if (project.confirmedOn === null) this.saveProject({ ...project, confirmedOn: this.data.day });
  }

  /** Stops a late project without its result. Everything that was finished stays. */
  closeProject = (project: Project) => this.saveProject({ ...project, closedOn: this.data.day });
  openProjectAgain = (project: Project) => this.saveProject({ ...project, closedOn: null });
  deleteProject = (project: Project) => this.saveProject({ ...project, deletedOn: this.data.day });
  bringBackProject = (project: Project) => this.saveProject({ ...project, deletedOn: null });
  deleteTask = (task: Task) => this.saveTask({ ...task, deletedOn: this.data.day });
  bringBackTask = (task: Task) => this.saveTask({ ...task, deletedOn: null });

  private eraseOldTexts() {
    const { milestones, projects, tasks } = this.data.plan.toErase(this.data.day);
    if (milestones.length + projects.length + tasks.length === 0) return;
    this.change(() => {
      for (const it of milestones) this.write('milestones', fromMilestone(it));
      // The details of a project type can hold texts too, so they go as well.
      for (const it of projects) this.write('projects', { ...fromProject(it), details: null });
      for (const it of tasks) this.write('tasks', { ...fromTask(it), details: null });
    });
  }

  // Backup

  export(): string {
    return writeBackup({ day: this.data.day, ...this.rows() });
  }

  exported() {
    this.change(() => this.set(LAST_BACKUP, String(this.data.day)));
  }

  /** Replaces everything. If anything goes wrong, the old data stays. */
  restore(backup: Backup) {
    this.change(() => {
      this.db.execSync('DELETE FROM tasks; DELETE FROM projects; DELETE FROM milestones');
      for (const it of backup.milestones) this.write('milestones', it);
      for (const it of backup.projects) this.write('projects', it);
      for (const it of backup.tasks) this.write('tasks', it);
    });
  }

  /** The size of everything that is saved. */
  bytes(): number {
    const read = (name: string) => Object.values(this.db.getFirstSync<Record<string, number>>(`PRAGMA ${name}`) ?? {})[0] ?? 0;
    return read('page_count') * read('page_size');
  }

  // The database

  private change<T>(action: () => T): T {
    let answer!: T;
    this.db.withTransactionSync(() => {
      answer = action();
    });
    this.data = this.read();
    this.listeners.forEach((it) => it());
    return answer;
  }

  private read(): Data {
    const { milestones, projects, tasks } = this.rows();
    const saved = this.db.getFirstSync<{ value: string }>('SELECT value FROM settings WHERE name = ?', LAST_BACKUP);
    return {
      plan: new Plan(projects.map(toProject), tasks.map(toTask), milestones.map(toMilestone)),
      day: planningDay(this.now()),
      lastBackup: saved ? Number(saved.value) : null,
    };
  }

  private rows() {
    return {
      milestones: this.db.getAllSync<MilestoneRow>('SELECT * FROM milestones ORDER BY id'),
      projects: this.db.getAllSync<ProjectRow>('SELECT * FROM projects ORDER BY id'),
      tasks: this.db.getAllSync<TaskRow>('SELECT * FROM tasks ORDER BY id'),
    };
  }

  /** Adds a row, or changes the one with the same ID. Columns that are not in [row], such as details, stay as they are. */
  private write(table: 'milestones' | 'projects' | 'tasks', row: Partial<MilestoneRow> | Partial<ProjectRow> | Partial<TaskRow>): number {
    const { id, ...rest } = row;
    const names = ['id', ...Object.keys(rest)];
    this.db.runSync(
      `INSERT INTO ${table} (${names.join()}) VALUES (${names.map(() => '?').join()})
       ON CONFLICT (id) DO UPDATE SET ${Object.keys(rest).map((it) => `${it} = excluded.${it}`).join()}`,
      [id || null, ...Object.values(rest)],
    );
    return id || this.db.getFirstSync<{ id: number }>('SELECT last_insert_rowid() AS id')!.id;
  }

  private set(name: string, value: string) {
    this.db.runSync('INSERT OR REPLACE INTO settings (name, value) VALUES (?, ?)', name, value);
  }
}

const LAST_BACKUP = 'last_backup';
