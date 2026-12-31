import { EVENING, saveGym, saveHabit, saveLanguageCourse, TODAY } from '../../test/example';
import { testDatabase } from '../../test/database';
import { Store } from '../data/store';
import { comingReminders, QUIET, readReminders, readTime, REMINDERS, type ReminderName, timeText } from './reminders';

// The day is a Wednesday.
let store: Store;
beforeEach(() => (store = new Store(testDatabase(), () => EVENING)));
const EIGHT = 20 * 60;
const all = () => {
  for (const name of REMINDERS) store.setReminder(name, { ...QUIET[name], on: true });
};
const coming = (name: ReminderName, minute = 0) => comingReminders(store.data, minute).filter((it) => it.name === name);

test('nothing comes before the user turns it on, or without a plan', () => {
  all();
  expect(comingReminders(store.data, 0)).toEqual([]);
  store = new Store(testDatabase(), () => EVENING);
  saveLanguageCourse(store);
  expect(comingReminders(store.data, 0)).toEqual([]);
});

test('at most three a day, for two weeks', () => {
  all();
  saveLanguageCourse(store);
  const days = comingReminders(store.data, 0).map((it) => it.day);
  expect(Math.max(...days)).toBe(TODAY + 13);
  for (const day of days) expect(days.filter((it) => it === day).length).toBeLessThanOrEqual(3);
});

test('the morning tells what is picked, and asks when nothing is', () => {
  all();
  saveLanguageCourse(store);
  const [today, tomorrow] = coming('morning');
  expect(today).toMatchObject({ day: TODAY, at: 390, reason: { about: 'tasks', tasks: ['Practice test 1'] } });
  expect(tomorrow.reason).toEqual({ about: 'pickToday' });
  // At 20:00 the morning of today is over.
  expect(coming('morning', EIGHT)[0].day).toBe(TODAY + 1);
});

test('a finished day is quiet', () => {
  all();
  saveLanguageCourse(store);
  const [first, second] = store.data.plan.today(TODAY).concat(store.data.plan.toPick(TODAY + 1)[1]);
  store.finish(first.id, 8);
  store.pick(second.id, TODAY + 1);
  expect(coming('evening')[0].day).toBe(TODAY + 1);
});

test('the evening asks for tomorrow, and then only about what is open', () => {
  all();
  saveLanguageCourse(store);
  expect(coming('evening')[0].reason).toEqual({ about: 'pickTomorrow', left: 1 });
  store.pick(store.data.plan.toPick(TODAY + 1)[1].id, TODAY + 1);
  expect(coming('evening')[0].reason).toEqual({ about: 'left', left: 1 });
});

test('gym alone never asks, because skipping it is fine', () => {
  all();
  saveGym(store);
  expect(coming('morning')).toEqual([]);
  expect(coming('evening')).toEqual([]);
});

test('support: a late project on Monday, a backup on Saturday, the review on Sunday', () => {
  all();
  const id = saveLanguageCourse(store);
  saveHabit(store, id);
  store.finish(store.data.plan.tasks(id)[0].id, 8);
  store.saveProject({ ...store.data.plan.project(id)!, end: TODAY + 1 });
  expect(coming('support').map((it) => [it.day - TODAY, it.reason.about])).toEqual([
    [3, 'backup'], [4, 'review'], [5, 'late'], [10, 'backup'], [11, 'review'], [12, 'late'],
  ]);
  store.exported();
  expect(coming('support').map((it) => it.reason.about)).not.toContain('backup');
});

test('times', () => {
  expect([readTime('7'), readTime('7:30'), readTime('19.30'), readTime('24'), readTime('8:70'), readTime('soon')]).toEqual([420, 450, 1170, null, null, null]);
  expect(timeText(390)).toBe('06:30');
  expect(readReminders('{"morning":{"on":true,"at":9999}}')).toEqual({ ...QUIET, morning: { on: true, at: 390 } });
  expect(readReminders('broken')).toEqual(QUIET);
});
