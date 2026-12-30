import { dayOf } from './day';
import { EXERCISES, MUSCLES } from './exercises';
import { canFinish, EXAMPLE_DAYS, Gym, KG, muscleLevel, type OpenSession, readOpenSession, readRoutine, type Routine, type WorkSet, writeOpenSession, writeRoutine, writeSession } from './gym';
import { newProject, newTask } from './plan';
import { FIGURES } from '../ui/gym/figures';

const day = dayOf(2027, 5, 5); // a Wednesday
const project = newProject({ id: 1, type: 'gym', name: 'Get fit', start: day, end: day + 90, finishedWhen: '10 pull-ups' });
const habit = newTask({ id: 1, projectId: 1, title: 'Gym', timesAWeek: 3 });
const routine: Routine = { habitId: 1, days: EXAMPLE_DAYS, own: {} };

const sets = (count: number, kg: number, reps: number): WorkSet[] => Array.from({ length: count }, () => [kg * KG, reps]);
const open = (exercises: Record<string, readonly WorkSet[]>, name = ''): OpenSession => ({
  rowId: 0,
  day,
  name,
  exercises: Object.entries(exercises).map(([id, all]) => ({ id, sets: all.map(([weight, reps]) => ({ weight, reps, done: true })) })),
});
/** Each session is [days from Wednesday, its sets, its name]. */
const gym = (...sessions: [number, Record<string, readonly WorkSet[]>, string?][]) =>
  new Gym(project, habit, routine, sessions.map(([ago, all, name], i) => newTask({ id: 10 + i, projectId: 1, title: '', habitId: 1, doneOn: day + ago, details: writeSession(open(all, name)) })));

test('4 sets of bench press give the chest 4 points, and the shoulders and triceps 2 each', () => {
  expect(gym([0, { bench: sets(4, 40, 8) }]).points).toMatchObject({ chest: 4, shoulders: 2, triceps: 2, quads: 0 });
});

test('a new best gives 2 more points, but the first time does not', () => {
  const it = gym([-7, { bench: sets(4, 40, 8) }], [0, { bench: sets(4, 42.5, 8) }]);
  expect(it.results.map((one) => one.growth.chest?.points)).toEqual([6, 4]);
  expect(it.results.map((one) => one.records)).toEqual([['bench'], []]);
});

test('the same weight with more repetitions is a new best, and less weight never is', () => {
  const after = (kg: number, reps: number) => gym([-7, { bench: sets(1, 40, 8) }], [0, { bench: sets(1, kg, reps) }]).results[0].records;
  expect(after(40, 9)).toEqual(['bench']);
  expect(after(40, 8)).toEqual([]);
  expect(after(35, 30)).toEqual([]);
});

test('one muscle earns at most 15 points a week', () => {
  const chest = sets(10, 40, 8);
  expect(gym([-1, { bench: chest }], [0, { fly: chest }]).points.chest).toBe(15);
  expect(gym([-7, { bench: chest }], [0, { fly: chest }]).points.chest).toBe(20);
});

test('level 2 needs 4 points, and level 3 needs 8 more', () => {
  expect([0, 3.5, 4, 11.5, 12, 24].map(muscleLevel)).toEqual([1, 1, 2, 2, 3, 4]);
});

test('after Day A comes Day B, also when days were skipped or a free session was between', () => {
  expect(gym().nextDay()?.name).toBe('Day A');
  expect(gym([-9, { bench: sets(1, 40, 8) }, 'Day A']).nextDay()?.name).toBe('Day B');
  expect(gym([-9, { bench: sets(1, 40, 8) }, 'Day A'], [-2, { curl: sets(1, 10, 8) }]).nextDay()?.name).toBe('Day B');
  expect(gym([0, { curl: sets(1, 10, 8) }, 'Day C']).nextDay()?.name).toBe('Day A');
});

test('a session starts with the numbers of last time', () => {
  const start = gym([-2, { bench: [[160, 8], [170, 6]] }]).start(day, EXAMPLE_DAYS[0]);
  expect(start.exercises[0].sets.map((it) => [it.weight, it.reps])).toEqual([[160, 8], [170, 6], [170, 6], [170, 6]]);
  expect(start.exercises[1].sets[0]).toEqual({ weight: 30 * KG, reps: 8, done: false });
});

test('a session needs 2 exercises, or 1 when it has only one', () => {
  const two = open({ bench: sets(1, 40, 8), row: sets(1, 40, 8) });
  expect(canFinish(two)).toBe(true);
  expect(canFinish({ ...two, exercises: [two.exercises[0], { id: 'row', sets: [{ weight: 0, reps: 8, done: false }] }] })).toBe(false);
  expect(canFinish(open({ bench: sets(1, 40, 8) }))).toBe(true);
  expect(canFinish(open({}))).toBe(false);
});

test('a routine and an open session stay the same after saving', () => {
  const mine: Routine = { ...routine, own: { 'own-1': { name: 'Rope climb', main: ['biceps'], helping: ['forearms'], weight: 0, unit: 'sec', steps: [] } } };
  expect(readRoutine(writeRoutine(mine))).toEqual(mine);
  const session = gym().start(day, EXAMPLE_DAYS[1]);
  expect(readOpenSession(writeOpenSession(session))).toEqual(session);
});

test('broken details are never read', () => {
  expect(readRoutine(null)).toBeNull();
  expect(readRoutine('{"v":1,"habit":"x","days":[]}')).toBeNull();
  expect(readOpenSession('{')).toBeNull();
  const broken = newTask({ id: 9, projectId: 1, title: '', habitId: 1, doneOn: day, details: '{"v":1,"name":"","sets":{"bench":[[-1,5]]}}' });
  expect(new Gym(project, habit, routine, [broken]).emptyDays).toEqual([broken]);
});

test('every muscle has an exercise, and every exercise has two drawings', () => {
  const all = Object.values(EXERCISES);
  expect(MUSCLES.filter((it) => !all.some((one) => one.main.includes(it)))).toEqual([]);
  expect(Object.keys(FIGURES).sort()).toEqual(Object.keys(EXERCISES).sort());
});
