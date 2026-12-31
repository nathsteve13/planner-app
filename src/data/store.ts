import type { SQLiteDatabase } from 'expo-sqlite';
import { type Day, planningDay } from '../core/day';
import { timesUntilEnd } from '../core/drafts';
import type { Percent } from '../core/percent';
import { exerciseId, type FileGym, type FileTask, type PlanFile, sameName } from '../core/plan-file';
import { type Gym, gymChoices, gymOf, looksLikeGym, nextOwnId, type OpenSession, ownExercise, readOpenSession, type Routine, writeOpenSession, writeRoutine, writeSession } from '../core/gym';
import { CATEGORIES, type Note } from '../core/notes';
import { type Mood, MOODS } from '../core/mood';
import { newGuide, readGuide, writeGuide } from '../core/guide';
import { readReminders, type Reminder, type ReminderName, type Reminders } from '../core/reminders';
import { hasDays, isDone, type Milestone, newMilestone, newProject, newTask, Plan, type Project, type Task } from '../core/plan';
import { type Backup, writeBackup } from './backup';
import {
  fromMilestone, fromNote, fromProject, fromTask, type MilestoneRow, type NoteRow, prepare, type ProjectRow, type TaskRow, toMilestone, toNote, toProject, toTask,
} from './database';

/** What the screens show. A change makes a new one. */
export interface Data {
  readonly plan: Plan;
  readonly day: Day;
  readonly lastBackup: Day | null;
  /** Null until the user sets it up. */
  readonly gym: Gym | null;
  /** The gym session that is not finished yet. */
  readonly session: OpenSession | null;
  readonly notes: readonly Note[];
  readonly categories: readonly string[];
  readonly mood: Mood;
  readonly reminders: Reminders;
  /** False until the user said yes or no to a notification. */
  readonly remindersChosen: boolean;
  /** What went wrong the last time that the app broke. It leaves the phone only when the user saves it as a file. */
  readonly report: string | null;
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
      for (const it of projects) this.write('projects', fromProject(it));
      for (const it of tasks) this.write('tasks', fromTask(it));
    });
  }

  // Gym

  /** Makes a habit and its project the gym. Its finished days and its goal stay. */
  setUpGym(habitId: number) {
    this.change(() => {
      const { plan } = this.data;
      const project = plan.project(plan.task(habitId)?.projectId ?? 0);
      if (project) this.write('projects', fromProject({ ...project, type: 'gym', details: writeRoutine({ habitId, days: [], own: {} }) }));
    });
  }

  /** A new gym project with a goal of [timesAWeek]. It never ends by itself. */
  createGym(names: { project: string; task: string; finishedWhen: string }, timesAWeek: number) {
    this.change(() => {
      const { day } = this.data;
      const project = newProject({ type: 'gym', name: names.project, colour: 2, start: day, end: day + 3650, finishedWhen: names.finishedWhen });
      const id = this.write('projects', fromProject(project));
      const habitId = this.write('tasks', fromTask(newTask({ projectId: id, title: names.task, timesAWeek, contribution: 0 })));
      this.write('projects', fromProject({ ...project, id, details: writeRoutine({ habitId, days: [], own: {} }) }));
    });
  }

  saveRoutine(change: Partial<Pick<Routine, 'days' | 'own'>>) {
    const { gym } = this.data;
    if (gym) this.saveProject({ ...gym.project, details: writeRoutine({ ...gym.routine, ...change }) });
  }

  /** Saves each tap of a session, so a closed app loses nothing. Null forgets it. */
  saveSession(session: OpenSession | null) {
    this.change(() => this.setSession(session));
  }

  /** Finishes the gym habit on the day of the session. Null when another session has that day already. */
  finishSession(): Finished | null {
    return this.change(() => {
      const { session, gym, plan } = this.data;
      if (!session || !gym) return null;
      const { habit, project } = gym;
      if (plan.habitRows(habit.id).some((it) => it.doneOn === session.day && it.id !== session.rowId)) return null;
      const old = plan.task(session.rowId);
      const row = old ? { ...old, doneOn: session.day } : plan.finish(habit, session.day);
      const rowId = this.write('tasks', fromTask({ ...row, details: writeSession(session) }));
      this.setSession(null);
      const { level } = this.read().plan;
      return { rowId, before: plan.progress(project.id), newLevel: level > plan.level ? level : null };
    });
  }

  /** Puts a finished day back that was just deleted. */
  restoreRow(row: Task) {
    this.change(() => this.write('tasks', fromTask(row)));
  }

  private setSession(session: OpenSession | null) {
    if (session) this.set(SESSION, writeOpenSession(session));
    else this.db.runSync('DELETE FROM settings WHERE name = ?', SESSION);
  }

  /** The mood is only for today. Tomorrow starts normal again. */
  setMood(mood: Mood) {
    this.change(() => this.set(MOOD, `${this.data.day} ${mood}`));
  }

  /** Keeps only the newest report. Null removes it. */
  keepReport(report: string | null) {
    this.change(() => (report === null ? this.db.runSync('DELETE FROM settings WHERE name = ?', REPORT) : this.set(REPORT, report)));
  }

  setReminder(name: ReminderName, reminder: Reminder) {
    this.change(() => this.set(REMINDERS_KEY, JSON.stringify({ ...this.data.reminders, [name]: reminder })));
  }

  // A plan from a file

  /**
   * Adds everything of a plan file, or updates what has the same name. Finished tasks and records always stay.
   * [asNew] has the names of projects that the user wants twice. [exercises] has the known exercise for each unknown name,
   * and a name that is not there becomes a new exercise.
   */
  importPlan(file: PlanFile, asNew: ReadonlySet<string> = new Set(), exercises: ReadonlyMap<string, string> = new Map()) {
    this.change(() => {
      const { plan, day } = this.data;
      const milestones = new Map(plan.milestones.map((it) => [it.name.trim().toLowerCase(), it.id]));
      const milestone = (it: { name: string; start?: Day; end?: Day; ifMissed?: string }) => {
        const key = it.name.trim().toLowerCase();
        const old = plan.milestone(milestones.get(key) ?? null);
        const next = { ...(old ?? newMilestone({ name: it.name, start: day, end: day })), ...defined({ start: it.start, end: it.end, ifMissed: it.ifMissed }) };
        milestones.set(key, this.write('milestones', fromMilestone({ ...next, end: Math.max(next.start, next.end) })));
      };
      file.milestones.forEach(milestone);
      for (const { milestone: name } of file.projects) {
        if (!name || milestones.has(name.toLowerCase())) continue;
        const dates = file.projects.filter((it) => it.milestone && sameName(it.milestone, name));
        milestone({ name, start: Math.min(...dates.flatMap((it) => it.start ?? [])), end: Math.max(...dates.flatMap((it) => it.end ?? [])) });
      }
      let colour = plan.projects.length;
      for (const it of file.projects) {
        const old = it.sameId === undefined || asNew.has(it.name) ? undefined : plan.project(it.sameId);
        const change = defined({
          start: it.start,
          end: it.end,
          finishedWhen: it.finishedWhen,
          milestoneId: it.milestone && milestones.get(it.milestone.toLowerCase()),
          share: it.share,
        });
        const base = old ?? newProject({ name: it.name, colour: colour++ % 8, start: day, end: day, finishedWhen: '' });
        const project = { ...base, ...change };
        project.end = Math.max(project.start, project.end);
        project.id = this.write('projects', fromProject(project));
        for (const task of it.tasks) this.importTask(task, project, old ? plan.tasks(old.id) : []);
      }
      if (file.gym) this.importGym(file.gym, exercises);
    });
  }

  private importTask({ title, timesAWeek, repeat, resultName, about, doneWhen, ...rest }: FileTask, project: Project, tasks: readonly Task[]) {
    const { day } = this.data;
    const old = tasks.find((it) => sameName(it.title, title));
    if (old && isDone(old)) return;
    const habit = timesAWeek ?? repeat;
    const base = old ?? newTask({ projectId: project.id, title, contribution: habit === undefined ? null : 0, due: habit === undefined ? Math.max(day, project.end) : null });
    const guide = readGuide(base.details);
    const details = writeGuide(newGuide(about ?? guide.about, habit === undefined ? (doneWhen ?? guide.steps.map((it) => it.text)) : [], guide));
    const next = { ...base, ...defined({ ...rest, resultName }), details };
    if (habit === undefined) return void this.write('tasks', fromTask(next));
    this.write(
      'tasks',
      fromTask({
        ...next,
        due: null,
        standard: null,
        reached: null,
        resultName: null,
        timesAWeek: timesAWeek ?? null,
        repeat: timesAWeek === undefined ? (repeat ?? []) : [],
        plannedTimes: (old ? this.data.plan.habitDays(old.id) : 0) + timesUntilEnd(project, day, habit),
      }),
    );
  }

  /** Ticks one box of a task, or takes the tick away. */
  tickStep(id: number, index: number) {
    const task = this.data.plan.task(id);
    if (!task) return;
    const guide = readGuide(task.details);
    const steps = guide.steps.map((it, i) => (i === index ? { ...it, done: !it.done } : it));
    this.change(() => this.write('tasks', fromTask({ ...task, details: writeGuide({ ...guide, steps }) })));
  }

  /** The routine is replaced. Sessions and own exercises stay, and an old gym habit becomes the gym. */
  private importGym(file: FileGym, exercises: ReadonlyMap<string, string>) {
    const { plan, day, gym } = this.data;
    const own = { ...gym?.routine.own };
    const idOf = (it: FileGym['days'][number]['exercises'][number]) => {
      const known = exercises.get(it.name) ?? exerciseId(it.name, gym) ?? Object.keys(own).find((id) => sameName(own[id].name, it.name));
      if (known) return known;
      const id = nextOwnId(own);
      own[id] = ownExercise(it.name, it.main, it.helping, it.isSeconds ? 'sec' : 'reps');
      return id;
    };
    const days = file.days.map(({ name, exercises: all }) => {
      const list = all.map((it) => ({ id: idOf(it), sets: it.sets, reps: it.reps }));
      return { name, exercises: list.filter((it, i) => list.findIndex((one) => one.id === it.id) === i) };
    });
    const habit = gym?.habit ?? gymChoices(plan).find((it) => looksLikeGym(plan, it));
    const project = habit && plan.project(habit.projectId);
    const dates = defined({ start: file.start, end: file.end, finishedWhen: file.finishedWhen });
    if (habit && project) return void this.write('projects', fromProject({ ...project, ...dates, type: 'gym', details: writeRoutine({ habitId: habit.id, days, own }) }));
    const created = newProject({ type: 'gym', name: file.name, colour: 2, start: day, end: day + 3650, finishedWhen: '', ...dates });
    const id = this.write('projects', fromProject(created));
    const habitId = this.write('tasks', fromTask(newTask({ projectId: id, title: file.name, timesAWeek: file.timesAWeek, contribution: 0 })));
    this.write('projects', fromProject({ ...created, id, details: writeRoutine({ habitId, days, own }) }));
  }

  // Notes

  /** Saves a new or changed note, or one that was just deleted. */
  saveNote(note: Note): number {
    return this.change(() => this.write('notes', fromNote(note)));
  }

  deleteNote(note: Note) {
    this.change(() => this.db.runSync('DELETE FROM notes WHERE id = ?', note.id));
  }

  addCategory(name: string) {
    this.change(() => this.set(CATEGORIES_KEY, JSON.stringify([...this.data.categories, name])));
  }

  /** Makes a task of a note, and the note remembers it. */
  taskFromNote(note: Note, task: Task) {
    this.change(() => {
      const taskId = this.write('tasks', fromTask(task));
      this.write('notes', fromNote({ ...note, taskId }));
    });
  }

  // Backup

  export(): string {
    return writeBackup({ day: this.data.day, ...this.rows(), categories: this.data.categories });
  }

  exported() {
    this.change(() => this.set(LAST_BACKUP, String(this.data.day)));
  }

  /** Replaces everything. If anything goes wrong, the old data stays. */
  restore(backup: Backup) {
    this.change(() => {
      this.db.execSync('DELETE FROM tasks; DELETE FROM projects; DELETE FROM milestones; DELETE FROM notes');
      this.setSession(null);
      for (const it of backup.milestones) this.write('milestones', it);
      for (const it of backup.projects) this.write('projects', it);
      for (const it of backup.tasks) this.write('tasks', it);
      for (const it of backup.notes) this.write('notes', it);
      this.set(CATEGORIES_KEY, JSON.stringify(backup.categories));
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
    const { milestones, projects, tasks, notes } = this.rows();
    const categories = this.setting(CATEGORIES_KEY);
    const plan = new Plan(projects.map(toProject), tasks.map(toTask), milestones.map(toMilestone));
    const lastBackup = this.setting(LAST_BACKUP);
    const gym = gymOf(plan);
    return {
      plan,
      day: planningDay(this.now()),
      lastBackup: lastBackup === null ? null : Number(lastBackup),
      gym,
      mood: MOODS.find((it) => this.setting(MOOD) === `${planningDay(this.now())} ${it}`) ?? 1,
      reminders: readReminders(this.setting(REMINDERS_KEY)),
      report: this.setting(REPORT),
      remindersChosen: this.setting(REMINDERS_KEY) !== null,
      notes: notes.map(toNote),
      categories: categories === null ? CATEGORIES : (JSON.parse(categories) as string[]),
      session: gym && readOpenSession(this.setting(SESSION)),
    };
  }

  private rows() {
    return {
      milestones: this.db.getAllSync<MilestoneRow>('SELECT * FROM milestones ORDER BY id'),
      projects: this.db.getAllSync<ProjectRow>('SELECT * FROM projects ORDER BY id'),
      tasks: this.db.getAllSync<TaskRow>('SELECT * FROM tasks ORDER BY id'),
      notes: this.db.getAllSync<NoteRow>('SELECT * FROM notes ORDER BY id'),
    };
  }

  /** Adds a row, or changes the one with the same ID. Columns that are not in [row], such as details, stay as they are. */
  private write(table: 'milestones' | 'projects' | 'tasks' | 'notes', row: Partial<NoteRow> | Partial<MilestoneRow> | Partial<ProjectRow> | Partial<TaskRow>): number {
    const { id, ...rest } = row;
    const names = ['id', ...Object.keys(rest)];
    this.db.runSync(
      `INSERT INTO ${table} (${names.join()}) VALUES (${names.map(() => '?').join()})
       ON CONFLICT (id) DO UPDATE SET ${Object.keys(rest).map((it) => `${it} = excluded.${it}`).join()}`,
      [id || null, ...Object.values(rest)],
    );
    return id || this.db.getFirstSync<{ id: number }>('SELECT last_insert_rowid() AS id')!.id;
  }

  private setting(name: string): string | null {
    return this.db.getFirstSync<{ value: string }>('SELECT value FROM settings WHERE name = ?', name)?.value ?? null;
  }

  private set(name: string, value: string) {
    this.db.runSync('INSERT OR REPLACE INTO settings (name, value) VALUES (?, ?)', name, value);
  }
}

/** Leaves out what the file does not say, so the old value stays. */
const defined = <T extends object>(it: T) => Object.fromEntries(Object.entries(it).filter(([, value]) => value !== undefined && value !== '')) as { [K in keyof T]?: Exclude<T[K], undefined | ''> };

const LAST_BACKUP = 'last_backup';
const SESSION = 'gym_session';
const REPORT = 'report';
const MOOD = 'mood';
const REMINDERS_KEY = 'reminders';
const CATEGORIES_KEY = 'categories';
