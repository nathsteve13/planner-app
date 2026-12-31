import { readFileSync } from 'node:fs';
import { dayOf } from './day';
import { type FileMistake, examplePlan, readPlanFile } from './plan-file';
import { newProject, Plan } from './plan';

const day = dayOf(2027, 5, 5);
const empty = new Plan([], []);
const course = { name: 'Course', start: '2027-05-05', end: '2027-08-31', finished_when: 'I pass' };
const read = (file: object, plan = empty) => readPlanFile(JSON.stringify({ format: 1, ...file }), plan, null);
const mistake = (file: object): Partial<FileMistake> | undefined => read(file).mistakes[0];

test('the example is right', () => {
  const { file, mistakes } = readPlanFile(examplePlan(day), empty, null);
  expect(mistakes).toEqual([]);
  expect(file).toMatchObject({
    milestones: [{ name: 'New language', start: day, end: day + 180 }],
    projects: [{ name: 'French certificate', share: 100_000, tasks: [{ due: day + 14, tier: 0, standard: 60, reached: 50_000 }, { tier: 2 }, { repeat: [0, 1, 2, 3, 4, 5, 6] }, { timesAWeek: 2 }] }],
    gym: { timesAWeek: 3, days: [{ name: 'Upper body' }, { exercises: [{ name: 'Squat' }, { reps: 40, isSeconds: true }] }] },
    unknown: [],
  });
});

test('each mistake says where it is', () => {
  expect(readPlanFile('', empty, null).mistakes).toEqual([{ what: 'empty' }]);
  expect(readPlanFile('{ "format": 1, }', empty, null).mistakes).toEqual([{ what: 'notJson' }]);
  expect(readPlanFile('{ "app": "planner", "format": 4 }', empty, null).mistakes).toEqual([{ what: 'isBackup' }]);
  expect(mistake({ format: 2 })).toEqual({ what: 'format' });
  expect(mistake({})).toMatchObject({ what: 'nothing' });
  expect(mistake({ projects: [{ ...course, name: '' }] })).toMatchObject({ what: 'name', where: { kind: 'project', number: 1 } });
  expect(mistake({ projects: [{ ...course, end: '2027-02-30' }] })).toMatchObject({ what: 'date', field: 'end' });
  expect(mistake({ projects: [{ ...course, end: '2027-01-01' }] })).toMatchObject({ what: 'order' });
  expect(mistake({ projects: [course, { ...course, name: 'course' }] })).toMatchObject({ what: 'twice' });
  const task = (it: object) => mistake({ projects: [{ ...course, tasks: [{ title: 'A' }, it] }] });
  expect(task({})).toMatchObject({ what: 'missing', field: 'title', where: { name: 'Course', task: 2 } });
  expect(task({ title: 'B', contribution: 101 })).toMatchObject({ what: 'percent', field: 'contribution' });
  expect(task({ title: 'B', standard: 7 })).toMatchObject({ what: 'standard' });
  expect(task({ title: 'B', repeat: ['someday'] })).toMatchObject({ what: 'repeat' });
  expect(task({ title: 'B', times_a_week: 9 })).toMatchObject({ what: 'times' });
  expect(task({ title: 'B', tier: 'maybe' })).toMatchObject({ what: 'tier' });
  expect(task({ title: 'B', done_when: [1] })).toMatchObject({ what: 'texts', field: 'done_when' });
  const gym = (it: object) => mistake({ projects: [{ type: 'gym', days: [{ exercises: [it] }] }] });
  expect(gym({ name: 'Squat', sets: 0, reps: 8 })).toMatchObject({ what: 'number', where: { day: 1, exercise: 1 } });
  expect(gym({ name: 'Rope climb', sets: 3, reps: 8, main: 'wings' })).toMatchObject({ what: 'muscle' });
});

test('an unknown exercise gets the most similar one', () => {
  const { file } = read({ projects: [{ type: 'gym', days: [{ exercises: [{ name: 'Bench pres', sets: 3, reps: 8 }, { name: 'squat', sets: 3, reps: 8 }] }] }] });
  expect(file?.unknown).toEqual([{ name: 'Bench pres', near: 'bench' }]);
});

test('a project that is there already needs only what changes', () => {
  const plan = new Plan([newProject({ id: 4, name: 'Course', start: day, end: day + 9, finishedWhen: 'I pass' })], []);
  const { file } = read({ milestones: [{ name: 'Year 1', start: '2027-01-01', end: '2027-12-31' }], projects: [{ name: ' course ', milestone: 'Year 1' }] }, plan);
  expect(file?.projects).toMatchObject([{ sameId: 4, milestone: 'Year 1' }]);
  expect(mistake({ projects: [{ ...course, start: undefined }] })).toMatchObject({ what: 'date', field: 'start' });
});

test('the file in docs/plan-file.md is right', () => {
  const [, text] = /```json\n(.*?)```/s.exec(readFileSync('docs/plan-file.md', 'utf8')) ?? [];
  expect(readPlanFile(text, empty, null)).toMatchObject({ mistakes: [], file: { unknown: [] } });
});
