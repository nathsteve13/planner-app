import type { ReactElement } from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
// @ts-expect-error The library does not export this. It makes what Android gets to draw.
import { buildWidgetTree } from 'react-native-android-widget/lib/commonjs/api/build-widget-tree';
import { testDatabase } from '../../test/database';
import { EVENING, saveGym, saveGymHistory, saveHabit, saveLanguageCourse, TODAY } from '../../test/example';
import { newTask } from '../core/plan';
import { Store } from '../data/store';
import { widgetHandler } from './home-screen';

let now: Date;
let store: Store;
let drawn: string;
beforeEach(() => {
  now = EVENING;
  store = new Store(testDatabase(), () => now);
});

/** What Android calls. [click] is the place that the user taps. */
async function widget(click?: Pick<WidgetTaskHandlerProps, 'clickAction' | 'clickActionData'>, height = 192) {
  await widgetHandler(store)({
    widgetInfo: { width: 348, height } as WidgetTaskHandlerProps['widgetInfo'],
    widgetAction: click ? 'WIDGET_CLICK' : 'WIDGET_UPDATE',
    ...click,
    renderWidget: (it) => {
      drawn = JSON.stringify(buildWidgetTree(it as ReactElement));
    },
  });
}

const texts = () => [...drawn.matchAll(/"text":"([^"]*)"/g)].map((it) => it[1]);

test('it shows the tasks of today, the streak and the progress of the day', async () => {
  const project = saveLanguageCourse(store);
  store.finish(saveHabit(store, project));
  await widget();
  expect(texts()).toEqual(['50%', 'Wed 5 May', '1', 'Practice test 1', 'Learn 10 words']);
});

test('a tap finishes a task, also when the app is closed', async () => {
  const habit = saveHabit(store, saveLanguageCourse(store));
  await widget({ clickAction: 'FINISH', clickActionData: { taskId: habit } });
  expect(store.data.plan.habitDays(habit)).toBe(1);
  expect(texts()[0]).toBe('50%');
  expect(drawn).toContain('Learn 10 words, done');
});

test('a second quick tap changes nothing', async () => {
  const habit = saveHabit(store, saveLanguageCourse(store));
  await widget({ clickAction: 'FINISH', clickActionData: { taskId: habit } });
  await widget({ clickAction: 'FINISH', clickActionData: { taskId: habit } });
  expect(store.data.plan.xp).toBe(20);
});

test('a task with a standard opens the app to ask for the result', async () => {
  saveLanguageCourse(store);
  await widget();
  expect(drawn).toContain('planner://result/1');
  expect(drawn).not.toContain('FINISH');
});

test('the gym opens the app, because it needs sets', async () => {
  saveGym(store);
  saveGymHistory(store);
  store.pick(store.data.gym!.habit.id, TODAY);
  await widget();
  expect(drawn).toContain('planner://gym');
  expect(drawn).not.toContain('FINISH');
});

test('when not everything fits, the open tasks come first', async () => {
  const project = saveLanguageCourse(store);
  const [a] = ['A', 'B', 'C', 'D'].map((title) => store.saveTask(newTask({ projectId: project, title, pickedFor: TODAY })));
  store.finish(a);
  await widget();
  expect(texts().slice(3)).toEqual(['Practice test 1', 'B', 'C']);
});

test('the next day shows only what the user picked for it', async () => {
  saveLanguageCourse(store);
  store.pick(3, TODAY + 1);
  now = new Date(2027, 4, 6, 7);
  await widget();
  expect(texts()).toEqual(['0%', 'Thu 6 May', '0', 'Practice test 3']);
});

test('an empty day says what to do', async () => {
  await widget();
  expect(texts()).toContain('Nothing is picked for today. Tap to pick your tasks.');
});
