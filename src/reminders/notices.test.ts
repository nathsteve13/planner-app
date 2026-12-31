import { saveLanguageCourse } from '../../test/example';
import { testDatabase } from '../../test/database';
import { type Notice, schedule } from '../../modules/reminders';
import { Store } from '../data/store';
import { connectReminders } from './notices';

jest.mock('../../modules/reminders');
const last = () => jest.mocked(schedule).mock.lastCall![0] as Notice[];

test('Android gets the new list after every change', () => {
  let now = new Date(2027, 4, 5, 6);
  const store = new Store(testDatabase(), () => now);
  saveLanguageCourse(store);
  connectReminders(store, () => now);
  expect(last()).toEqual([]);
  store.setReminder('morning', { on: true, at: 390 });
  expect(last()[0]).toEqual({ at: '2027-05-05T06:30', kind: 'morning', title: 'Plan your day', text: '1 task for today: Practice test 1', link: 'planner://pick/today' });
  store.finish(store.data.plan.today(store.data.day)[0].id, 8);
  expect(last()[0]).toMatchObject({ at: '2027-05-06T06:30', title: 'Plan your day', link: 'planner://pick/today' });
  // At 00:30 the day before still goes on, and its reminders are over.
  now = new Date(2027, 4, 6, 0, 30);
  store.setReminder('evening', { on: true, at: 1230 });
  expect(last()[0].at).toBe('2027-05-06T06:30');
});
