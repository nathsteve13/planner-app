import { dayOf, WEEK } from './day';
import { EXAMPLE_DAYS } from './gym';
import { moodDay, shortWorkout } from './mood';
import { newProject, newTask, Plan, type Task } from './plan';

const day = dayOf(2027, 5, 5);
const project = newProject({ id: 1, name: 'Course', start: day, end: day + 30, finishedWhen: 'I pass' });
const task = (id: number, change: Partial<Task>) => newTask({ id, projectId: 1, title: `T${id}`, ...change });
const plan = new Plan(
  [project],
  [
    task(1, { pickedFor: day, tier: 0 }),
    task(2, { repeat: WEEK }),
    task(3, { timesAWeek: 3, pickedFor: day }),
    task(4, { tier: 2 }),
    task(5, { tier: 0 }),
    task(6, { tier: 1 }),
    task(7, { timesAWeek: 2 }),
    task(8, { pickedFor: day, doneOn: day }),
  ],
);
const ids = (tasks: readonly Task[]) => tasks.map((it) => it.id).sort();

test('not in the mood shows habits, the picked gym and what is finished, and the rest can wait', () => {
  const { now, later, extra } = moodDay(plan, day, 0);
  expect([ids(now), ids(later), ids(extra)]).toEqual([[2, 3, 8], [1], []]);
});

test('normal shows everything, and super offers the 2 most important tasks of the list', () => {
  expect(ids(moodDay(plan, day, 1).now)).toEqual([1, 2, 3, 8]);
  expect(moodDay(plan, day, 1).extra).toEqual([]);
  expect(moodDay(plan, day, 2).extra.map((it) => it.id)).toEqual([5, 6]);
});

test('a short session has 2 exercises with 2 sets', () => {
  expect(shortWorkout(EXAMPLE_DAYS[0]).exercises).toEqual([
    { id: 'bench', sets: 2, reps: 8 },
    { id: 'row', sets: 2, reps: 8 },
  ]);
});
