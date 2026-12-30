import { dayOf } from './day';
import { checkProject, checkTask, newTaskDraft, type ProjectDraft, type TaskDraft, taskDraft } from './drafts';
import { plainNumber } from './percent';
import { newProject, newTask, Plan, type Task } from './plan';

const day = dayOf(2027, 5, 5); // a Wednesday
const project = newProject({ id: 1, name: 'Run', start: day, end: day + 13, finishedWhen: 'Done' });
const planOf = (...tasks: Task[]) => new Plan([project], tasks);
const draft = newTaskDraft({ projectId: 1, title: ' Easy run ', due: day });

const problem = (it: TaskDraft, plan = planOf()) => checkTask(it, plan, day).problem;
function good(it: TaskDraft, plan = planOf()): Task {
  const checked = checkTask(it, plan, day);
  if (checked.problem) throw new Error(checked.problem);
  return checked.value;
}

test('a task needs a title, a project and a due date that has not passed', () => {
  expect(problem({ ...draft, title: ' ' })).toBe('noTitle');
  expect(problem({ ...draft, projectId: 5 })).toBe('noProject');
  expect(problem({ ...draft, due: day - 1 })).toBe('pastDate');
  expect(good(draft).title).toBe('Easy run');
});

test('an old date stays allowed when the task is edited', () => {
  const old = newTask({ id: 4, projectId: 1, title: 'Late', due: day - 3 });
  expect(good({ ...taskDraft(old, day), title: 'Still late' }, planOf(old)).due).toBe(day - 3);
});

test('numbers can have a comma and must be from 0 to 100', () => {
  expect(good({ ...draft, contribution: '12,5' }).contribution).toBe(12_500);
  expect(good(draft).contribution).toBeNull();
  for (const wrong of ['abc', '-1', '101', 'NaN', '1e1', '.']) {
    expect(problem({ ...draft, contribution: wrong })).toBe('badContribution');
  }
});

test('numbers are shown with at most one decimal', () => {
  expect([25, 12.5, 18.75, 1.005, 0, 8.04].map(plainNumber)).toEqual(['25', '12.5', '18.8', '1', '0', '8']);
});

test('a result needs a standard and what reaching it gives', () => {
  const withResult = { ...draft, hasResult: true, standard: '7', reached: '50' };
  expect(good(withResult).standard).toBe(7);
  expect(problem({ ...withResult, standard: '' })).toBe('badStandard');
  expect(problem({ ...withResult, reached: '150' })).toBe('badReached');
  expect(good({ ...withResult, hasResult: false }).standard).toBeNull();
});

test('without a due date, a task is due when its project ends', () => {
  expect(good({ ...draft, due: null }).due).toBe(project.end);
});

test('a new task is a Should and nobody has picked it', () => {
  expect(good(draft)).toMatchObject({ tier: 1, pickedFor: null });
});

test('a habit counts its days until the project ends', () => {
  const habit: TaskDraft = { ...draft, kind: 'days', days: [2, 6], contribution: '40' };
  expect(good(habit).plannedTimes).toBe(4);
  expect(problem({ ...habit, days: [] })).toBe('noDays');
  expect(good({ ...habit, contribution: '' }).contribution).toBe(0);
});

test('3 times a week counts the weeks until the project ends', () => {
  const gym: TaskDraft = { ...draft, kind: 'week', timesAWeek: 3, tier: 1, contribution: '60' };
  expect(good(gym)).toMatchObject({ timesAWeek: 3, plannedTimes: 6, repeat: [], due: null });
  const old = newTask({ id: 2, projectId: 1, title: 'Gym', timesAWeek: 3, plannedTimes: 50 });
  expect(good({ ...taskDraft(old, day), title: 'Weights' }, planOf(old)).plannedTimes).toBe(50);
  expect(good({ ...taskDraft(old, day), timesAWeek: 4 }, planOf(old)).plannedTimes).toBe(8);
});

test('editing the name of a habit keeps the value of one day', () => {
  const old = newTask({ id: 2, projectId: 1, title: 'Run', contribution: 40_000, repeat: [2], plannedTimes: 80 });
  expect(good({ ...taskDraft(old, day), title: 'Walk' }, planOf(old)).plannedTimes).toBe(80);
  expect(good({ ...taskDraft(old, day), days: [4] }, planOf(old)).plannedTimes).toBe(2);
});

test('a project needs a name, a result and dates in the right order', () => {
  const form: ProjectDraft = { id: 0, name: 'Run', colour: 0, start: day, end: day, finishedWhen: 'I finish the race', milestoneId: null, share: '' };
  expect(checkProject(form)).toMatchObject({ value: { name: 'Run' } });
  expect(checkProject({ ...form, name: '' }).problem).toBe('noName');
  expect(checkProject({ ...form, finishedWhen: ' ' }).problem).toBe('noFinishedWhen');
  expect(checkProject({ ...form, end: day - 1 }).problem).toBe('endBeforeStart');
  expect(checkProject({ ...form, milestoneId: 1, share: '12,5' })).toMatchObject({ value: { milestoneId: 1, share: 12_500 } });
  expect(checkProject({ ...form, milestoneId: 1, share: '120' }).problem).toBe('badShare');
});
