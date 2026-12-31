import { dayOf } from './day';
import { findNotes, markFound, newNote, reviewOf } from './notes';
import { newProject, newTask, Plan } from './plan';

const sunday = dayOf(2027, 5, 9);
const note = (id: number, ago: number, text: string, category = 'Work', improved = false) => newNote({ id, day: sunday - ago, category, text, improved });

test('the search finds every word in any order, without looking at capitals and accents', () => {
  const notes = [note(1, 3, 'Phone during work'), note(2, 1, 'Work in the café without my phone'), note(3, 0, 'Sleep', 'Myself')];
  expect(findNotes(notes, 'WORK phone', null).map((it) => it.id)).toEqual([2, 1]);
  expect(findNotes(notes, 'cafe', 'Work').map((it) => it.id)).toEqual([2]);
  expect(findNotes(notes, '', 'Myself').map((it) => it.id)).toEqual([3]);
});

test('found words are marked', () => {
  expect(markFound('My phone, my Phone', 'phone')).toEqual([
    { text: 'My ', found: false },
    { text: 'phone', found: true },
    { text: ', my ', found: false },
    { text: 'Phone', found: true },
  ]);
  expect(markFound('My phone', '')).toEqual([{ text: 'My phone', found: false }]);
});

test('the review shows this week from Monday, and on a Monday the week before', () => {
  const project = newProject({ id: 1, name: 'Course', start: sunday - 30, end: sunday + 30, finishedWhen: 'I pass' });
  const done = (id: number, ago: number) => newTask({ id, projectId: 1, title: `T${id}`, doneOn: sunday - ago, earned: 10_000 });
  const plan = new Plan([project], [done(1, 0), done(2, 6), done(3, 7)]);
  const notes = [note(1, 0, 'a'), note(2, 2, 'b', 'Work', true), note(3, 12, 'c'), note(4, 20, 'd')];
  for (const today of [sunday, sunday + 1]) {
    const review = reviewOf(plan, null, notes, today);
    expect(review).toMatchObject({ finished: 2, notes: 2, projects: [{ earned: 20_000 }] });
    expect(review.problems.map((it) => it.text)).toEqual(['a', 'c']);
  }
});
