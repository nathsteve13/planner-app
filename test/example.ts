import { dayOf, WEEK } from '../src/core/day';
import { newProject, newTask } from '../src/core/plan';
import type { Store } from '../src/data/store';

// Invented examples. The day is Wednesday, 5 May 2027.
export const TODAY = dayOf(2027, 5, 5);
export const EVENING = new Date(2027, 4, 5, 20);

/** A project with four practice tests of 25% each. The first two have the standard 7 and give 50% if it is reached. */
export function saveLanguageCourse(store: Store): number {
  const project = store.saveProject(
    newProject({ name: 'Language course', colour: 1, start: TODAY - 20, end: TODAY + 40, finishedWhen: 'I pass the final test' }),
  );
  for (const number of [1, 2, 3, 4]) {
    store.saveTask(
      newTask({
        projectId: project,
        title: `Practice test ${number}`,
        date: TODAY + number - 1,
        priority: number === 1,
        ...(number <= 2 && { resultName: 'Score', standard: 7, reached: 50_000 }),
      }),
    );
  }
  return project;
}

export const saveHabit = (store: Store, projectId: number): number =>
  store.saveTask(newTask({ projectId, title: 'Learn 10 words', repeat: WEEK }));
