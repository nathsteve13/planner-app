import { newGuide, writeGuide } from '../src/core/guide';
import { type Day, dayOf, WEEK } from '../src/core/day';
import { EXAMPLE_DAYS, KG, type OpenSession } from '../src/core/gym';
import { newNote, type Note } from '../src/core/notes';
import { newMilestone, newProject, newTask, type Task } from '../src/core/plan';
import type { Store } from '../src/data/store';

// Invented examples. The day is Wednesday, 5 May 2027.
export const TODAY = dayOf(2027, 5, 5);
export const EVENING = new Date(2027, 4, 5, 20);

/** A project with four practice tests of 25% each. The first one is a must and picked for today. The first two have the standard 7 and give 50% if it is reached. */
export function saveLanguageCourse(store: Store): number {
  const project = store.saveProject(
    newProject({ name: 'Language course', colour: 1, start: TODAY - 20, end: TODAY + 40, finishedWhen: 'I pass the final test' }),
  );
  for (const number of [1, 2, 3, 4]) {
    store.saveTask(
      newTask({
        projectId: project,
        title: `Practice test ${number}`,
        due: TODAY + 9 * number - 8,
        pickedFor: number === 1 ? TODAY : null,
        tier: number === 1 ? 0 : 1,
        ...(number <= 2 && { resultName: 'Score', standard: 7, reached: 50_000 }),
      }),
    );
  }
  return project;
}

/** What the first practice test explains. */
export function saveGuide(store: Store) {
  const task = store.data.plan.tasks(store.data.plan.projects[0].id).find((it) => it.title === 'Practice test 1')!;
  const guide = newGuide('Use the [first test](https://example.org/test), without a dictionary.', ['I finished in 60 minutes', 'I read every mistake again']);
  store.saveTask({ ...task, details: writeGuide(guide) });
  store.tickStep(task.id, 0);
}

export const saveHabit = (store: Store, projectId: number): number =>
  store.saveTask(newTask({ projectId, title: 'Learn 10 words', repeat: WEEK }));

/** A second project, whose tasks nobody has picked. One is due soon, and one was not finished yesterday. */
export function saveTrip(store: Store) {
  const projectId = store.saveProject(
    newProject({ name: 'Trip to Japan', colour: 4, start: TODAY - 5, end: TODAY + 60, finishedWhen: 'I am in Tokyo' }),
  );
  const add = (title: string, change: Partial<Task>) => store.saveTask(newTask({ projectId, title, ...change }));
  add('Renew my passport', { tier: 0, due: TODAY + 2 });
  add('Book a hotel', { due: TODAY + 20, pickedFor: TODAY - 1 });
  add('Buy a travel book', { tier: 2, due: TODAY + 50 });
}

/** Gym 3 times a week, on days that the user picks. It was finished on Monday. */
export function saveGym(store: Store) {
  const projectId = store.saveProject(newProject({ name: 'Get fit', colour: 0, start: TODAY - 9, end: TODAY + 90, finishedWhen: 'I can do 10 pull-ups' }));
  const habitId = store.saveTask(newTask({ projectId, title: 'Gym', timesAWeek: 3 }));
  store.saveTask(newTask({ projectId, title: '', habitId, doneOn: TODAY - 2, earned: 0 }));
}

const sets = (count: number, weight: number, reps: number) => Array.from({ length: count }, () => ({ weight: weight * KG, reps, done: true }));

/** The example routine with four finished sessions. The habit was picked for today. */
export function saveGymHistory(store: Store) {
  const habit = store.data.plan.projects.flatMap((it) => store.data.plan.tasks(it.id)).find((it) => it.title === 'Gym')!;
  store.setUpGym(habit.id);
  store.saveRoutine({ days: EXAMPLE_DAYS });
  const train = (ago: number, name: string, exercises: OpenSession['exercises']) => {
    store.saveSession({ rowId: 0, day: TODAY - ago, name, exercises });
    store.finishSession();
  };
  const dayA = (kg: number) => [
    { id: 'bench', sets: sets(4, kg, 8) },
    { id: 'row', sets: sets(4, kg - 5, 8) },
    { id: 'press', sets: sets(3, 22.5, 10) },
    { id: 'push', sets: sets(3, 20, 12) },
  ];
  train(14, 'Day A', dayA(40));
  train(12, 'Day B', [{ id: 'squat', sets: sets(4, 50, 8) }, { id: 'rdl', sets: sets(3, 40, 10) }, { id: 'lunge', sets: sets(3, 0, 10) }]);
  train(9, 'Day C', [{ id: 'pulldown', sets: sets(4, 35, 10) }, { id: 'curl', sets: sets(3, 10, 12) }, { id: 'plank', sets: sets(3, 0, 40) }]);
  train(6, 'Day A', dayA(42.5));
}

export function saveNotes(store: Store) {
  const add = (ago: number, category: string, text: string, change: Partial<Note> = {}) => store.saveNote(newNote({ day: TODAY - ago, category, text, ...change }));
  const project = store.data.plan.projects[0].id;
  add(9, 'Work', 'I said yes to three meetings that I did not need');
  add(5, 'Myself', 'My phone was next to the bed, and I slept late', { improved: true });
  add(1, 'English', 'I stopped speaking when I did not know a word', { projectId: project });
  add(0, 'Work', 'I checked my phone during deep work');
}

/** Two years of milestones around the projects that are there already. */
export function saveMilestones(store: Store) {
  const add = (name: string, start: Day, end: Day, ifMissed: string) => store.saveMilestone(newMilestone({ name, start, end, ifMissed }));
  const first = add('Speak and travel', dayOf(2027, 4, 1), dayOf(2027, 9, 30), 'Take the test in spring and travel after it.');
  const second = add('Show my work', dayOf(2027, 10, 1), dayOf(2028, 4, 30), 'Show it online first.');
  add('The big trip', dayOf(2028, 5, 1), dayOf(2028, 12, 31), '');
  for (const it of store.data.plan.projects) if (it.name !== 'Get fit') store.saveProject({ ...it, milestoneId: first });
  const later = (name: string, colour: number, start: Day, end: Day) =>
    store.saveProject(newProject({ name, colour, start, end, finishedWhen: 'Ten people have seen it', milestoneId: second }));
  const book = later('Photo book', 5, dayOf(2027, 10, 16), dayOf(2028, 1, 15));
  later('Small exhibition', 3, dayOf(2027, 12, 1), dayOf(2028, 3, 31));
  store.saveTask(newTask({ projectId: book, title: 'Choose 40 photos', due: dayOf(2027, 11, 20) }));
  const { plan, day } = store.data;
  const done = store.saveTask(newTask({ projectId: plan.projects[1].id, title: 'Buy a map', contribution: 35_000 }));
  store.saveTask({ ...store.data.plan.finish(store.data.plan.task(done)!, day - 3) });
}
