import { testDatabase } from '../../test/database';
import { dayOf, WEEK } from '../core/day';
import { newProject, newTask } from '../core/plan';
import { readBackup } from './backup';
import { Store } from './store';

let now: Date;
const today = dayOf(2027, 5, 5);
beforeEach(() => {
  now = new Date(2027, 4, 5, 20);
});

function open(db = testDatabase()) {
  const store = new Store(db, () => now);
  const project = store.saveProject(newProject({ name: 'Course', start: today, end: today + 40, finishedWhen: 'I pass' }));
  const task = store.saveTask(newTask({ projectId: project, title: 'Test 1', date: today, standard: 7, reached: 50_000 }));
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
    const id = store.saveTask(newTask({ projectId: project, title: `T${n}`, date: today }));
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
  const { store, task } = open();
  store.finish(task, 8.5);
  const read = readBackup(store.export());
  if (read.problem) throw new Error(read.problem);
  expect(read.backup.day).toBe(today);
  const other = new Store(testDatabase(), () => now);
  other.restore(read.backup);
  expect(other.export()).toBe(store.export());
  expect(other.data.plan.xp).toBe(40);
});

test('a restore that fails keeps the old data', () => {
  const { store } = open();
  const before = store.export();
  const row = { ...JSON.parse(before).tasks[0], id: 1, title: null };
  expect(() => store.restore({ day: today, projects: [], tasks: [row] })).toThrow();
  expect(store.export()).toBe(before);
});

test('wrong files are refused', () => {
  const good = JSON.parse(open().store.export());
  const problem = (change: object) => readBackup(JSON.stringify({ ...good, ...change })).problem;
  expect(problem({})).toBeUndefined();
  expect(readBackup('not a backup').problem).toBe('bad');
  expect(readBackup('null').problem).toBe('bad');
  expect(problem({ app: 'other' })).toBe('bad');
  expect(problem({ format: 2 })).toBe('newer');
  expect(problem({ projects: [] })).toBe('bad'); // tasks without their project
  expect(problem({ tasks: [{ ...good.tasks[0], earned: 200_000 }] })).toBe('bad');
  expect(problem({ tasks: [good.tasks[0], good.tasks[0]] })).toBe('bad');
});
