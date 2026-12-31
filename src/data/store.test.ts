import { readPlanFile } from '../core/plan-file';
import { readGuide } from '../core/guide';
import { readFileSync } from 'node:fs';
import { testDatabase } from '../../test/database';
import { dayOf, WEEK } from '../core/day';
import { newNote } from '../core/notes';
import { newMilestone, newProject, newTask } from '../core/plan';
import { readBackup } from './backup';
import { prepare, STEPS } from './database';
import { Store } from './store';

let now: Date;
const today = dayOf(2027, 5, 5);
beforeEach(() => {
  now = new Date(2027, 4, 5, 20);
});

function open(db = testDatabase()) {
  const store = new Store(db, () => now);
  const project = store.saveProject(newProject({ name: 'Course', start: today, end: today + 40, finishedWhen: 'I pass' }));
  const task = store.saveTask(newTask({ projectId: project, title: 'Test 1', pickedFor: today, standard: 7, reached: 50_000 }));
  const habit = store.saveTask(newTask({ projectId: project, title: 'Words', repeat: WEEK }));
  return { db, store, project, task, habit };
}

test('everything is still there when the app starts again', () => {
  const { db, store, project } = open();
  const again = new Store(db, () => now);
  expect(again.data.plan.project(project)).toEqual(store.data.plan.project(project));
  expect(again.data.plan.tasks(project)).toEqual(store.data.plan.tasks(project));
});

test('a second tap changes nothing, also for a habit', () => {
  const { store, task, habit } = open();
  expect(store.finish(task, 8.5)).toMatchObject({ before: 0, newLevel: null });
  expect(store.finish(task, 8.5)).toBeNull();
  expect(store.finish(habit)).not.toBeNull();
  expect(store.finish(habit)).toBeNull();
  expect(store.data.plan.xp).toBe(60);
});

test('undo gives the day of a habit back and keeps the habit', () => {
  const { store, habit, project } = open();
  store.finish(habit);
  store.undo(store.data.plan.doneRow(store.data.plan.task(habit)!, today)!);
  expect(store.data.plan.xp).toBe(0);
  expect(store.data.plan.tasks(project)).toHaveLength(2);
});

test('a new level is reported once', () => {
  const { store, project } = open();
  const levels = [1, 2, 3, 4, 5].map((n) => {
    const id = store.saveTask(newTask({ projectId: project, title: `T${n}`, pickedFor: today }));
    return store.finish(id)?.newLevel;
  });
  expect(levels).toEqual([null, null, null, null, 2]);
});

test('texts of a deleted project are erased after 30 days, and its XP stays', () => {
  const { db, store, project, habit } = open();
  store.finish(habit);
  store.deleteProject(store.data.plan.project(project)!);
  now = new Date(2027, 5, 5, 20);
  const after = new Store(db, () => now);
  expect(after.data.plan.deletedProjects).toHaveLength(0);
  expect(after.data.plan.xp).toBe(20);
  expect(after.export()).not.toMatch(/Course|Words|I pass/);
});

test('a backup brings everything back, on a new phone too', () => {
  const { store, task, project } = open();
  const milestoneId = store.saveMilestone(newMilestone({ name: 'Speak well', start: today, end: today + 90 }));
  store.saveProject({ ...store.data.plan.project(project)!, milestoneId, share: 40_000 });
  store.finish(task, 8.5);
  store.addCategory('Health');
  store.saveNote(newNote({ day: today, category: 'Health', text: 'Sleep before 11', projectId: project, improved: true }));
  const read = readBackup(store.export());
  if (read.problem) throw new Error(read.problem);
  expect(read.backup.day).toBe(today);
  const other = new Store(testDatabase(), () => now);
  other.restore(read.backup);
  expect(other.export()).toBe(store.export());
  expect(other.data.plan.xp).toBe(40);
  expect(other.data.categories).toContain('Health');
});

test('a restore that fails keeps the old data', () => {
  const { store } = open();
  const before = store.export();
  const row = { ...JSON.parse(before).tasks[0], id: 1, title: null };
  expect(() => store.restore({ day: today, milestones: [], projects: [], tasks: [row], notes: [], categories: ['Work'] })).toThrow();
  expect(store.export()).toBe(before);
});

test('wrong files are refused', () => {
  const good = JSON.parse(open().store.export());
  const problem = (change: object) => readBackup(JSON.stringify({ ...good, ...change })).problem;
  expect(problem({})).toBeUndefined();
  expect(readBackup('not a backup').problem).toBe('bad');
  expect(readBackup('null').problem).toBe('bad');
  expect(problem({ app: 'other' })).toBe('bad');
  expect(problem({ format: 5 })).toBe('newer');
  expect(problem({ projects: [] })).toBe('bad'); // tasks without their project
  expect(problem({ tasks: [{ ...good.tasks[0], earned: 200_000 }] })).toBe('bad');
  expect(problem({ tasks: [good.tasks[0], good.tasks[0]] })).toBe('bad');
});

test('a deleted milestone keeps its projects, and its text is erased after 30 days', () => {
  const { db, store, project } = open();
  const id = store.saveMilestone(newMilestone({ name: 'Speak well', start: today, end: today + 90, ifMissed: 'Try again' }));
  store.saveProject({ ...store.data.plan.project(project)!, milestoneId: id });
  const milestone = store.data.plan.milestone(id)!;
  store.deleteMilestone(milestone);
  expect(store.data.plan.looseProjects()).toHaveLength(1);
  store.bringBackMilestone(milestone);
  expect(store.data.plan.projectsIn(id)).toHaveLength(1);
  store.deleteMilestone(milestone);
  now = new Date(2027, 5, 5, 20);
  expect(new Store(db, () => now).export()).not.toMatch(/Speak well|Try again/);
});

test('a backup of version 0.4 opens, without milestones and notes', () => {
  const { milestones, projects, notes, categories, ...old } = JSON.parse(open().store.export());
  expect([milestones, notes]).toEqual([[], []]);
  expect(categories).toHaveLength(5);
  const read = readBackup(JSON.stringify({ ...old, format: 2, projects }));
  if (read.problem) throw new Error(read.problem);
  const store = new Store(testDatabase(), () => now);
  store.restore(read.backup);
  expect(store.data.plan.looseProjects()).toHaveLength(1);
});

describe('data of the first version', () => {
  // The first version knew one day for each task, and Normal (0) or Top 3 (1).
  const rows = [
    { id: 1, project_id: 1, title: 'Open', day: today + 3, repeat: 0, planned_times: 0, priority: 1 },
    { id: 2, project_id: 1, title: 'Done', day: today, repeat: 0, planned_times: 0, priority: 0, done_on: today, earned: 25_000 },
    { id: 3, project_id: 1, title: 'Words', repeat: 127, planned_times: 9, priority: 0 },
  ];
  const project = { id: 1, type: 'custom', name: 'Course', colour: 0, start_day: today, end_day: today + 40, finished_when: 'I pass' };
  const check = (store: Store) => {
    expect(store.data.plan.tasks(1)).toMatchObject([
      { title: 'Open', due: today + 3, pickedFor: null, tier: 0 },
      { title: 'Done', due: today, pickedFor: today, tier: 1, earned: 25_000 },
      { title: 'Words', due: null, pickedFor: null },
    ]);
    expect(store.data.plan.today(today).map((it) => it.title)).toEqual(['Done', 'Words']);
  };

  test('an update of the app keeps it, and the old day becomes the due date', () => {
    const db = testDatabase();
    db.execSync(STEPS[0]);
    db.execSync('PRAGMA user_version = 1');
    const add = (table: string, row: object) =>
      db.runSync(`INSERT INTO ${table} (${Object.keys(row).join()}) VALUES (${Object.keys(row).map(() => '?').join()})`, Object.values(row));
    add('projects', project);
    for (const row of rows) add('tasks', row);
    prepare(db);
    check(new Store(db, () => now));
  });

  test('its backup opens too', () => {
    const read = readBackup(JSON.stringify({ app: 'planner', format: 1, day: '2027-05-05', projects: [project], tasks: rows }));
    if (read.problem) throw new Error(read.problem);
    const store = new Store(testDatabase(), () => now);
    store.restore(read.backup);
    check(store);
  });
});

test('an update from version 0.4.0 keeps everything', () => {
  const db = testDatabase();
  db.execSync(readFileSync('test/version-0.4.0.sql', 'utf8'));
  const { plan, notes, gym } = new Store(db, () => now).data;
  expect(plan.projects.map((it) => [it.name, it.milestoneId, it.closedOn])).toEqual([['Old course', null, null], ['Stay strong', null, null]]);
  expect(plan.progress(1)).toBe(50_000);
  expect(plan.habitDays(3)).toBe(1);
  expect(plan.xp).toBe(40);
  expect(notes).toEqual([]);
  expect(gym).toBeNull();
});

test('a second import keeps the ticks of a task', () => {
  const store = new Store(testDatabase(), () => now);
  const bring = (steps: string[]) => {
    const task = { title: 'Test 1', about: 'Read it', done_when: steps };
    const project = { name: 'Course', start: '2027-05-05', end: '2027-08-31', finished_when: 'I pass', tasks: [task] };
    store.importPlan(readPlanFile(JSON.stringify({ format: 1, projects: [project] }), store.data.plan, null).file!);
  };
  const guide = () => readGuide(store.data.plan.tasks(1)[0].details);
  bring(['A', 'B']);
  store.tickStep(store.data.plan.tasks(1)[0].id, 1);
  bring(['B', 'C']);
  expect(guide()).toEqual({ about: 'Read it', steps: [{ text: 'B', done: true }, { text: 'C', done: false }] });
});

test('a gym in a file can have dates', () => {
  const store = new Store(testDatabase(), () => now);
  const gym = { type: 'gym', name: 'Gym', start: '2027-05-05', end: '2027-12-31', finished_when: 'I went', days: [{ exercises: [{ name: 'Squat', sets: 3, reps: 8 }] }] };
  store.importPlan(readPlanFile(JSON.stringify({ format: 1, projects: [gym] }), store.data.plan, null).file!);
  expect(store.data.plan.projects).toMatchObject([{ type: 'gym', start: today, end: dayOf(2027, 12, 31), finishedWhen: 'I went' }]);
});
