import { countDays, dayOf, type Weekday, WEEK } from './day';
import { FULL, percentText } from './percent';
import { isDone, levelOf, newMilestone, newProject, newTask, Plan, type Project, type Task } from './plan';

const day = dayOf(2027, 5, 5); // a Wednesday
const exam = newProject({ id: 1, name: 'Spanish exam', start: day, end: day + 100, finishedWhen: 'I pass' });
const exercise = (id: number, standard: number | null = 7) =>
  newTask({ id, projectId: 1, title: `Practice exam ${id}`, pickedFor: day, standard, reached: standard === null ? null : 50_000 });
const four = [1, 2, 3, 4].map((id) => exercise(id));

const task = (id: number, change: Partial<Task>) => newTask({ id, projectId: 1, title: `T${id}`, ...change });
const plan = (tasks: Task[], project: Project = exam) => new Plan([project], tasks);
const withRow = (tasks: Task[], row: Task) => [...tasks.filter((it) => it.id !== row.id), row];
const byId = (tasks: Task[], id: number) => tasks.find((it) => it.id === id)!;
const progress = (tasks: Task[]) => percentText(plan(tasks).progress(1));

test('4 tasks without a contribution give 25 percent each', () => {
  expect(four.map((it) => percentText(plan(four).contribution(it)))).toEqual(['25', '25', '25', '25']);
});

test('a result above the standard gives 50 percent and the others keep 25', () => {
  const after = plan(withRow(four, plan(four).finish(four[0], day, 8.5)));
  expect(percentText(after.progress(1))).toBe('50');
  expect(percentText(after.contribution(four[1]))).toBe('25');
  expect(after.xp).toBe(40);
});

test('a result at the standard counts as reached', () => {
  expect(plan(four).finish(four[0], day, 7).earned).toBe(50_000);
});

test('a result below the standard gives the normal 25 percent', () => {
  const after = plan(withRow(four, plan(four).finish(four[0], day, 6.5)));
  expect(percentText(after.progress(1))).toBe('25');
  expect(after.xp).toBe(20);
});

test('adding a task never lowers the project', () => {
  const tasks = [...withRow(four, plan(four).finish(four[0], day, 6)), exercise(5), exercise(6)];
  expect(progress(tasks)).toBe('25');
  expect(percentText(plan(tasks).contribution(byId(tasks, 2)))).toBe('15');
});

test('3 equal tasks reach exactly 100 percent', () => {
  let tasks = [1, 2, 3].map((id) => exercise(id, null));
  for (const id of [1, 2, 3]) tasks = withRow(tasks, plan(tasks).finish(byId(tasks, id), day));
  expect(plan(tasks).progress(1)).toBe(FULL);
  expect(plan(tasks).isFull(1)).toBe(true);
});

test('a project stops at 100 percent', () => {
  let tasks = four;
  for (const id of [1, 2, 3]) tasks = withRow(tasks, plan(tasks).finish(byId(tasks, id), day, 9));
  expect(progress(tasks)).toBe('100');
});

test('a habit divides one percentage over all its planned days and ends exactly on it', () => {
  const habit = newTask({ id: 9, projectId: 1, title: 'Easy run', contribution: 40_000, repeat: WEEK, plannedTimes: 81 });
  let rows = [habit];
  for (let i = 0; i < 81; i++) rows = [...rows, { ...plan(rows).finish(habit, day + i), id: 100 + i }];
  expect(percentText(plan([habit]).contribution(habit))).toBe('0.5');
  expect(plan(rows).progress(1)).toBe(40_000);
});

test('a habit with 0 percent gives only XP', () => {
  const habit = newTask({ id: 9, projectId: 1, title: 'Words', contribution: 0, repeat: [2], plannedTimes: 10 });
  const after = plan([habit, { ...plan([habit]).finish(habit, day), id: 10 }]);
  expect(after.progress(1)).toBe(0);
  expect(after.xp).toBe(20);
});

test('a habit appears on its days and can be finished once a day', () => {
  const habit = newTask({ id: 9, projectId: 1, title: 'Words', repeat: [2, 4] });
  const before = plan([habit]);
  expect(before.today(day)).toEqual([habit]);
  expect(before.today(day + 1)).toEqual([]);
  expect(before.today(day - 7)).toEqual([]); // the project has not started
  const after = plan([habit, { ...before.finish(habit, day), id: 10 }]);
  expect(after.doneRow(habit, day)?.id).toBe(10);
  expect(after.doneRow(habit, day + 2)).toBeUndefined();
  expect(after.tasks(1)).toEqual([habit]);
});

describe('picking tasks', () => {
  const ids = (tasks: Task[]) => tasks.map((it) => it.id);

  test('a due date never puts a task on a day', () => {
    expect(plan([task(1, { due: day })]).today(day)).toEqual([]);
    expect(plan([task(1, { due: day + 9, pickedFor: day })]).today(day)).toHaveLength(1);
  });

  test('the list starts with Must, and then the earliest due date', () => {
    const tasks = [task(1, { tier: 2, due: day }), task(2, { due: day + 5 }), task(3, { due: day + 2 }), task(4, {}), task(5, { tier: 0, due: day + 90 })];
    expect(ids(plan(tasks).toPick(day))).toEqual([5, 3, 2, 4, 1]);
  });

  test('the list has no habits, no finished tasks and nothing from a confirmed project', () => {
    const tasks = [task(1, { repeat: WEEK }), task(2, { doneOn: day }), task(3, {})];
    expect(ids(plan(tasks).toPick(day))).toEqual([3]);
    expect(plan(tasks, { ...exam, confirmedOn: day }).toPick(day)).toEqual([]);
  });

  test('a picked task that is not finished is back in the list the next day', () => {
    const tasks = [task(1, { pickedFor: day, due: day + 30 })];
    expect(plan(tasks).forgotten(day).notFinished).toEqual([]);
    expect(plan(tasks).today(day + 1)).toEqual([]);
    expect(ids(plan(tasks).toPick(day))).toEqual([1]);
    expect(ids(plan(tasks).forgotten(day + 1).notFinished)).toEqual([1]);
  });

  test('a task that is due in 2 days gives a warning until it is picked', () => {
    const tasks = [task(1, { due: day + 2 }), task(2, { due: day + 3 }), task(3, { due: day + 2, pickedFor: day + 1 }), task(4, { due: day - 1 })];
    expect(ids(plan(tasks).forgotten(day).dueSoon)).toEqual([4, 1]);
  });
});

describe('a habit some times a week', () => {
  const gym = newTask({ id: 1, projectId: 1, title: 'Gym', timesAWeek: 3 });
  /** The finished days, as a number of days from Wednesday. */
  const after = (...days: number[]) => plan([gym, ...days.map((it, i) => ({ ...plan([gym]).finish(gym, day + it), id: 10 + i }))]);

  test('it never comes by itself, and only on the day that the user picked', () => {
    expect(plan([gym]).today(day)).toEqual([]);
    expect(plan([{ ...gym, pickedFor: day }]).today(day)).toHaveLength(1);
  });

  test('skipping it gives no warning', () => {
    expect(plan([{ ...gym, pickedFor: day - 1 }]).forgotten(day)).toEqual({ notFinished: [], dueSoon: [] });
  });

  test('it counts from Monday to Sunday, and a new week starts at 0', () => {
    expect(after(-3, -2, 0).doneThisWeek(1, day)).toBe(2); // Sunday was in the week before
    expect(after(-2, 0).doneThisWeek(1, day + 4)).toBe(2);
    expect(after(-2, 0).doneThisWeek(1, day + 5)).toBe(0);
  });

  test('a 4th time in the week is possible, and once a day is enough', () => {
    expect(after(-2, -1, 0).toPick(day)).toEqual([]);
    expect(after(-2, -1, 0).toPick(day + 1)).toEqual([gym]);
    expect(after(0).today(day)).toEqual([gym]);
  });
});

describe('milestones', () => {
  const step = newMilestone({ id: 1, name: 'Healthy life', start: day, end: day + 90 });
  const project = (id: number, change: Partial<Project>) => ({ ...exam, id, milestoneId: 1, ...change });
  const half = task(1, { projectId: 1, doneOn: day, earned: 50_000 });
  const whole = task(2, { projectId: 2, doneOn: day, earned: 100_000 });

  test("the % is each project's % × its share", () => {
    const it = new Plan([project(1, { share: 40_000 }), project(2, { share: 60_000 })], [half, whole], [step]);
    expect(it.milestoneProgress(1)).toBe(80_000);
  });

  test('projects without a share divide the rest equally', () => {
    const it = new Plan([project(1, { share: 40_000 }), project(2, {}), project(3, {})], [], [step]);
    expect(it.projectsIn(1).map((one) => it.share(one))).toEqual([40_000, 30_000, 30_000]);
    expect(it.shareTotal(1)).toBe(100_000);
  });

  test('without its milestone, a project stays', () => {
    const it = new Plan([project(1, {})], [half], [{ ...step, deletedOn: day }]);
    expect(it.milestones).toEqual([]);
    expect(it.looseProjects()).toHaveLength(1);
  });

  test('a closed project is on no day, and it keeps its %', () => {
    const it = plan([{ ...half, doneOn: day - 1 }, task(3, { pickedFor: day })], { ...exam, closedOn: day });
    expect(it.today(day)).toEqual([]);
    expect(it.toPick(day)).toEqual([]);
    expect(it.progress(exam.id)).toBe(50_000);
  });

  test('a result that is already true makes the project full', () => {
    expect(plan([], { ...exam, confirmedOn: day }).progress(exam.id)).toBe(100_000);
  });
});

test('a task of a project that has not started waits behind the others', () => {
  const later = { ...exam, start: day + 10 };
  expect(plan([task(1, {})], later).isForLater(task(1, {}), day)).toBe(true);
  expect(plan([task(1, {})], later).isForLater(task(1, { pickedFor: day }), day)).toBe(false);
  expect(plan([task(1, {})]).isForLater(task(1, {}), day)).toBe(false);
});

test('a confirmed project gives 100 XP', () => {
  expect(plan([], { ...exam, confirmedOn: day }).xp).toBe(100);
});

test('deleting never takes XP away', () => {
  const tasks = withRow(four, plan(four).finish(four[0], day, 8.5));
  expect(plan(tasks, { ...exam, deletedOn: day }).xp).toBe(40);
  const without = plan(tasks.map((it) => ({ ...it, deletedOn: day })));
  expect(without.xp).toBe(40);
  expect(without.progress(1)).toBe(0);
});

test('a deleted project can come back for 30 days and then loses its texts', () => {
  const deleted = plan(four, { ...exam, deletedOn: day });
  expect(deleted.deletedProjects).toHaveLength(1);
  expect(deleted.projects).toHaveLength(0);
  expect(deleted.toErase(day + 30).projects).toHaveLength(0);
  const { projects, tasks } = deleted.toErase(day + 31);
  expect(projects.map((it) => it.name)).toEqual(['']);
  expect(tasks.map((it) => it.title)).toEqual(['', '', '', '']);
  expect(new Plan(projects, tasks).deletedProjects).toHaveLength(0);
});

test('levels need 100 XP and then 200 XP more', () => {
  expect([0, 99, 100, 299, 300].map(levelOf)).toEqual([1, 1, 2, 2, 3]);
});

test('one zero day keeps the streak and two end it', () => {
  const streak = (...daysAgo: number[]) =>
    plan(daysAgo.map((it) => newTask({ id: it + 1, projectId: 1, title: '', doneOn: day - it }))).streak(day);
  expect(streak(0, 1, 2)).toBe(3);
  expect(streak(0, 2, 4)).toBe(3);
  expect(streak(2, 3)).toBe(2); // yesterday was empty, and today is not over
  expect(streak(3, 4)).toBe(0); // two zero days
  expect(streak(0, 3)).toBe(1);
});

test('days of a habit are counted with both ends', () => {
  const week: Weekday[] = [0, 2];
  expect([day, day + 12, day + 14, day - 1].map((to) => countDays(week, day, to))).toEqual([1, 4, 5, 0]);
});

test('the most important tasks of a day come first', () => {
  const tasks = [exercise(1), { ...exercise(2), tier: 0 as const }];
  expect(plan(tasks).today(day).map((it) => it.id)).toEqual([2, 1]);
  expect(plan(tasks).isDue(tasks[0], day + 1)).toBe(false);
  expect(tasks.some(isDone)).toBe(false);
});
