import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus, BackHandler, Linking, PermissionsAndroid, Text } from 'react-native';
import { requestPinWidget } from 'react-native-android-widget';
import { testDatabase } from '../../test/database';
import { EVENING, saveGym, saveGymHistory, saveHabit, saveGuide, saveLanguageCourse, TODAY } from '../../test/example';
import { WEEK } from '../core/day';
import { EXAMPLE_DAYS } from '../core/gym';
import { newNote } from '../core/notes';
import { newMilestone, newProject, newTask } from '../core/plan';
import { openText, saveBackup } from '../data/files';
import { Store } from '../data/store';
import { readGuide } from '../core/guide';
import { showNow } from '../../modules/reminders';
import { App } from './app';
import { CrashGuard } from './crash';

/** One test for each thing that the user can do. Each one runs the whole app with a real, empty database. */
jest.mock('../data/files');
jest.mock('../../modules/reminders');
jest.mock('react-native-android-widget', () => ({ ...jest.requireActual('react-native-android-widget'), requestPinWidget: jest.fn() }));

let now: Date;
let store: Store;
let database: ReturnType<typeof testDatabase>;
beforeEach(() => {
  now = EVENING;
  database = testDatabase();
  store = new Store(database, () => now);
});

const plan = () => store.data.plan;
const tasks = () => plan().projects.flatMap((it) => plan().tasks(it.id));

const show = () => render(<App store={store} />);
const see = (text: string) => expect(screen.getAllByText(text)[0]).toBeOnTheScreen();
const seeNot = (text: string) => expect(screen.queryByText(text)).toBeNull();
/** The last one is on the sheet above the page. */
const tap = (text: string) => fireEvent.press(screen.getAllByText(text).at(-1)!);
const tapIcon = (label: string) => fireEvent.press(screen.getByLabelText(label));
const type = (field: string, text: string) => fireEvent.changeText(screen.getByLabelText(field), text);

let pressBack: () => boolean;
beforeEach(() => {
  const listeners: (() => unknown)[] = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, listener) => {
    const press = listener as () => unknown;
    listeners.push(press);
    return { remove: () => void listeners.splice(listeners.indexOf(press), 1) };
  });
  pressBack = () => listeners.at(-1)?.() === true;
});
/** False means that Android closes the app. */
async function back() {
  let handled = false;
  await act(() => {
    handled = pressBack();
  });
  return handled;
}

describe('moving through the app', () => {
  test('after midnight, Today still shows the day that is ending', async () => {
    now = new Date(2027, 4, 6, 0, 30);
    store = new Store(testDatabase(), () => now);
    await show();
    see('Wednesday,\n5 May');
  });

  test('a new day arrives when the user opens the app again', async () => {
    let wake: (state: AppStateStatus) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      wake = listener;
      return { remove: () => {} } as ReturnType<typeof AppState.addEventListener>;
    });
    await show();
    now = new Date(2027, 4, 6, 7);
    await act(() => wake('active'));
    see('Thursday,\n6 May');
  });

  test.each([
    ['Milestones', 'No milestones yet'],
    ['Evaluate', 'No notes here'],
    ['Gym', 'No gym yet'],
  ])('the tab %s opens', async (tab, message) => {
    await show();
    await tapIcon(tab);
    see(message);
  });

  test('back closes a sheet, returns to Today and then leaves the app', async () => {
    await show();
    await tapIcon('Gym');
    await tapIcon('Add');
    see('A goal with tasks and a result');
    expect(await back()).toBe(true);
    expect(await back()).toBe(true);
    see('Your city starts here');
    expect(await back()).toBe(false);
  });

  test('a closed form starts empty the next time', async () => {
    await show();
    await tap('Create my first project');
    await type('Name', 'Paint the garden');
    await back();
    await tap('Create my first project');
    expect(screen.queryByDisplayValue('Paint the garden')).toBeNull();
  });

  test('the level opens its explanation', async () => {
    saveLanguageCourse(store);
    await show();
    await tapIcon('Level 1');
    see('A confirmed project');
    see('0 of 100 XP to level 2');
  });
});

describe('planning', () => {
  test('create a project and its first task', async () => {
    await show();
    await tap('Create my first project');
    await type('Name', 'Learn to cook');
    await type('Finished when', 'I can cook 10 meals');
    await tap('Create project');
    see('No open tasks.');
    await tap('Add task');
    await type('Task', 'Cook soup');
    see('Finishing it adds 100% to Learn to cook.');
    await tap('Save task');
    see('+100%');
    expect(tasks().map((it) => it.title)).toEqual(['Cook soup']);
  });

  test('create a habit with its own percent', async () => {
    const project = saveLanguageCourse(store);
    await show();
    await tapIcon('Add');
    await tap('A small step for one project');
    await type('Task', 'Learn 10 words');
    await tap('Fixed days');
    await type('Contribution of the whole habit, in %', '20');
    await tap('Save task');
    see('Task saved');
    expect(plan().openTasks(project)[0]).toMatchObject({ title: 'Learn 10 words', contribution: 20_000 });
  });

  test('a project without a name is not saved', async () => {
    await show();
    await tap('Create my first project');
    await tap('Create project');
    see('Give the project a name.');
    expect(plan().projects).toHaveLength(0);
  });

  test('choose another day in the calendar', async () => {
    saveLanguageCourse(store);
    await show();
    await tap('Practice test 1');
    await tap('Edit task');
    await tapIcon('Due date, 6 May 2027');
    await tapIcon('14 May 2027');
    await tap('Save task');
    expect(tasks()[0].due).toBe(TODAY + 9);
  });

  test('edit a task', async () => {
    saveLanguageCourse(store);
    await show();
    await tap('Practice test 1');
    await tap('Edit task');
    await type('Task', 'Mock exam');
    await tap('Save task');
    see('Task saved');
    see('Mock exam');
    seeNot('Practice test 1');
  });

  test('delete a task and undo it', async () => {
    saveLanguageCourse(store);
    await show();
    await tap('Practice test 1');
    await tap('Edit task');
    await tap('Delete task');
    see('Task deleted');
    seeNot('Practice test 1');
    await tap('Undo');
    see('Practice test 1');
    expect(tasks()).toHaveLength(4);
  });

  test('delete a project and bring it back', async () => {
    const project = saveLanguageCourse(store);
    await show();
    await tapIcon('Milestones');
    await tap('Language course');
    await tap('Edit project');
    await tap('Delete project');
    see('Delete Language course?');
    expect(plan().project(project)).toBeDefined();
    await tap('Yes, delete it');
    see('Deleted projects');
    expect(plan().projects).toHaveLength(0);
    await tap('Bring back');
    seeNot('Deleted projects');
    expect(plan().projects[0].id).toBe(project);
  });
});

describe('milestones', () => {
  const garden = (change: object = {}) =>
    store.saveProject(newProject({ name: 'Garden', start: TODAY - 9, end: TODAY + 9, finishedWhen: 'It is green', ...change }));

  test('create a milestone and a project inside it', async () => {
    await show();
    await tapIcon('Milestones');
    await tap('Add milestone');
    await tap('Create milestone');
    see('Give the milestone a name.');
    await type('Name', 'Healthy life');
    await type('If I miss it, I will…', 'Try again');
    await tap('Create milestone');
    see('Try again');
    await tap('Add project');
    await type('Name', 'Garden');
    await type('Finished when', 'It is green');
    await type('Share of the milestone, in %', '40');
    await tap('Create project');
    see('Counts for 40% of Healthy life, now at 0%');
    await back();
    see('The shares of these projects add up to 40%. They should be 100% together.');
    expect(plan().projectsIn(plan().milestones[0].id)).toMatchObject([{ name: 'Garden', share: 40_000 }]);
  });

  test('see everything on one time line, and open a project from its bar', async () => {
    const milestoneId = store.saveMilestone(newMilestone({ name: 'Healthy life', start: TODAY, end: TODAY + 500 }));
    garden({ milestoneId });
    saveLanguageCourse(store);
    await show();
    await tapIcon('Milestones');
    expect(screen.getByLabelText(/^Healthy life, from 5 May 2027 to/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Language course, from/)).toBeOnTheScreen();
    see('Without a milestone');
    await tap('1 year');
    await tapIcon('Garden, from 26 Apr 2027 to 14 May 2027, 0% done');
    see('It is green');
  });

  test('move a project to a milestone, and delete the milestone', async () => {
    store.saveMilestone(newMilestone({ name: 'Healthy life', start: TODAY, end: TODAY + 90 }));
    const id = garden();
    await show();
    await tapIcon('Milestones');
    await tap('Garden');
    await tap('Edit project');
    await tap('Healthy life');
    await tap('Save project');
    await tap('Counts for 100% of Healthy life, now at 0%');
    await tap('Edit milestone');
    await tap('Delete milestone');
    see('Milestone deleted. Its projects stay.');
    expect(plan().milestones).toEqual([]);
    await tap('Undo');
    expect(plan().projectsIn(plan().milestones[0].id)).toMatchObject([{ id }]);
  });

  test('a late project gets 2 more weeks, or is closed and opened again', async () => {
    const id = garden({ end: TODAY - 1 });
    await show();
    await tapIcon('Milestones');
    await tap('Garden');
    see('4 May has passed');
    await tap('Close it and move on');
    see('Closed without a result');
    await tap('Open it again');
    await tap('Give it 2 more weeks');
    expect(plan().project(id)).toMatchObject({ end: TODAY + 14, closedOn: null });
    see('Finished when');
  });

  test('a late project can have its result already', async () => {
    const id = garden({ end: TODAY - 1 });
    await show();
    await tapIcon('Milestones');
    await tap('Garden');
    await tap('The result is already true');
    see('Garden is complete');
    expect(plan().progress(id)).toBe(100_000);
  });
});

describe('picking', () => {
  test('tasks of projects that start later are behind one button', async () => {
    const project = store.saveProject(newProject({ name: 'Garden', start: TODAY + 30, end: TODAY + 60, finishedWhen: 'It is green' }));
    store.saveTask(newTask({ projectId: project, title: 'Buy seeds', due: TODAY + 50 }));
    await show();
    await tap('Pick for tomorrow');
    seeNot('Buy seeds');
    await tap('Show 1 task of a project that starts later');
    await tapIcon('Buy seeds');
    expect(plan().today(TODAY + 1)).toHaveLength(1);
  });

  test('pick tasks for tomorrow, and see them there the next day', async () => {
    saveLanguageCourse(store);
    await show();
    seeNot('Practice test 3');
    await tap('Pick for tomorrow');
    await tapIcon('Practice test 3');
    await tapIcon('Practice test 4');
    see('2 tasks for tomorrow');
    await tapIcon('Practice test 4');
    see('1 task for tomorrow');
    await tap('Ready');
    see('1 picked for tomorrow');
    expect(plan().today(TODAY + 1).map((it) => it.title)).toEqual(['Practice test 3']);
  });

  test('pick one more task for today', async () => {
    saveLanguageCourse(store);
    await show();
    await tap('Pick for today');
    await tapIcon('Practice test 2');
    await tap('Ready');
    expect(screen.getByLabelText('Finish Practice test 2')).toBeOnTheScreen();
  });

  test('change from tomorrow to today, and show one project', async () => {
    saveLanguageCourse(store);
    const other = store.saveProject(newProject({ name: 'Garden', start: TODAY, end: TODAY + 9, finishedWhen: 'It is green' }));
    store.saveTask(newTask({ projectId: other, title: 'Buy seeds' }));
    await show();
    await tap('Pick for tomorrow');
    await tap('Today');
    await fireEvent.press(screen.getByRole('radio', { name: 'Garden' }));
    expect(screen.queryByLabelText('Practice test 2')).toBeNull();
    await tapIcon('Buy seeds');
    expect(plan().today(TODAY).map((it) => it.title)).toContain('Buy seeds');
  });

  test('a new task waits in the list, unless the user picks a day in the form', async () => {
    const project = saveLanguageCourse(store);
    const add = async (title: string, ...choices: string[]) => {
      await tapIcon('Add');
      await tap('A small step for one project');
      await type('Task', title);
      for (const it of choices) await tap(it);
      await tap('Save task');
    };
    await show();
    await add('Buy a notebook');
    await add('Call the teacher', 'Must', 'Tomorrow');
    expect(plan().openTasks(project)).toMatchObject([
      { title: 'Practice test 1' },
      { title: 'Call the teacher', tier: 0, pickedFor: TODAY + 1, due: TODAY + 40 },
      {},
      {},
      {},
      { title: 'Buy a notebook', tier: 1, pickedFor: null },
    ]);
  });

  test('plan gym 3 times a week, pick it and finish it', async () => {
    const project = saveLanguageCourse(store);
    await show();
    await tapIcon('Add');
    await tap('A small step for one project');
    await type('Task', 'Gym');
    await tap('Times a week');
    await tap('3');
    await tap('Save task');
    expect(screen.queryByLabelText('Finish Gym')).toBeNull();
    await tap('Pick for today');
    see('0 of 3 this week');
    await tapIcon('Gym');
    await tap('Ready');
    await tapIcon('Finish Gym');
    await tap('Keep going');
    see('Language course, 1 of 3 this week');
    const gym = plan().openTasks(project)[0];
    expect(gym).toMatchObject({ title: 'Gym', timesAWeek: 3 });
    await tap('Pick for tomorrow');
    await tapIcon('Gym');
    await tap('Ready');
    expect(plan().today(TODAY + 1)).toMatchObject([{ title: 'Gym' }]);
    expect(plan().doneRow(gym, TODAY)).toBeDefined();
  });

  test('move a task to tomorrow from its sheet', async () => {
    saveLanguageCourse(store);
    await show();
    await tap('Practice test 1');
    await tap('Tomorrow');
    expect(tasks()[0].pickedFor).toBe(TODAY + 1);
  });

  test('Today warns about tasks that were not finished or are due soon', async () => {
    saveLanguageCourse(store);
    now = new Date(2027, 4, 6, 9);
    store.lookAtClock();
    await show();
    see('Nothing is picked yet.');
    await tap('1 task is late or due soon');
    see('due today, not finished yesterday');
  });
});

describe('moods', () => {
  test('not in the mood shows only small things, and tomorrow is normal again', async () => {
    saveHabit(store, saveLanguageCourse(store));
    await show();
    await tap('Not in the mood');
    see('Can wait');
    expect(screen.queryByLabelText('Finish Practice test 1')).toBeNull();
    expect(screen.getByLabelText('Finish Learn 10 words')).toBeOnTheScreen();
    await screen.unmount();
    now = new Date(2027, 4, 6, 20);
    store = new Store(database, () => now);
    await show();
    seeNot('Can wait');
  });

  test('a super day offers 2 more tasks, and I can finish one at once', async () => {
    saveLanguageCourse(store);
    await show();
    await tap('Super');
    see('Extra, if you have energy');
    await tapIcon('Finish Practice test 3');
    await tapIcon('Close');
    expect(tasks()[2].doneOn).toBe(TODAY);
  });

  test('a gym session is short when I am not in the mood', async () => {
    saveGym(store);
    saveGymHistory(store);
    store.pick(store.data.gym!.habit.id, TODAY);
    await show();
    await tap('Not in the mood');
    await tapIcon('Finish Gym');
    expect(store.data.session?.exercises.map((it) => it.sets.length)).toEqual([2, 2]);
  });
});

describe('what a task explains', () => {
  test('tick a box and open a link', async () => {
    saveLanguageCourse(store);
    saveGuide(store);
    const link = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await show();
    await tap('Practice test 1');
    see('1 of 2');
    await tapIcon('I read every mistake again');
    see('2 of 2');
    await tap('first test');
    expect(link).toHaveBeenCalledWith('https://example.org/test');
  });

  test('change it in the form, and the ticks stay', async () => {
    saveLanguageCourse(store);
    saveGuide(store);
    await show();
    await tap('Practice test 1');
    await tap('Edit task');
    await fireEvent.changeText(screen.getByLabelText('Done when, one box for each line (optional)'), 'I finished in 60 minutes\nI wrote a summary');
    await tap('Save task');
    const [task] = store.data.plan.tasks(1);
    expect(readGuide(task.details).steps).toEqual([{ text: 'I finished in 60 minutes', done: true }, { text: 'I wrote a summary', done: false }]);
  });
});

describe('reminders', () => {
  const open = async () => {
    await show();
    await tapIcon('Menu');
    await tap('Settings');
  };
  const answer = (it: 'granted' | 'never_ask_again') => jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(it);

  test('turn one on and change its time', async () => {
    answer('granted');
    await open();
    await tapIcon('Plan your day');
    await tapIcon('More, Hour of Plan your day');
    expect(store.data.reminders.morning).toEqual({ on: true, at: 405 });
    await fireEvent.changeText(screen.getByLabelText('Hour of Plan your day'), '7:10');
    await fireEvent(screen.getByLabelText('Hour of Plan your day'), 'blur');
    expect(store.data.reminders.morning.at).toBe(430);
    await tapIcon('Plan your day');
    expect(store.data.reminders.morning.on).toBe(false);
  });

  test('Today offers it once, and yes opens the hour', async () => {
    answer('granted');
    saveLanguageCourse(store);
    await show();
    await tap('Choose the hour');
    see('Settings');
    expect(store.data.reminders.morning.on).toBe(true);
    expect(store.data.remindersChosen).toBe(true);
  });

  test('no to the offer on Today', async () => {
    saveLanguageCourse(store);
    await show();
    await tap('No, thanks');
    expect(screen.queryByText('Choose the hour')).toBeNull();
    expect(store.data.reminders.morning.on).toBe(false);
  });

  test('Android says no', async () => {
    answer('never_ask_again');
    const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    await open();
    await tapIcon('Plan tomorrow');
    expect(store.data.reminders.evening.on).toBe(false);
    await tap('Open settings');
    expect(settings).toHaveBeenCalled();
  });

  test('show an example', async () => {
    answer('granted');
    await open();
    await tap('Show an example now');
    expect(showNow).toHaveBeenCalledWith(expect.objectContaining({ title: 'Notifications work' }));
  });

  test.each([
    ['pick/tomorrow', 'Pick your tasks'],
    ['review', 'Weekly review'],
    ['backup', 'Backup and storage'],
  ])('a tap on a reminder opens %s', async (link, title) => {
    saveLanguageCourse(store);
    jest.spyOn(Linking, 'getInitialURL').mockResolvedValueOnce(`planner://${link}`);
    await show();
    see(title);
  });
});

describe('importing a plan', () => {
  const file = (change: object) => JSON.stringify({ format: 1, ...change });
  const open = async () => {
    await show();
    await tapIcon('Add');
    await tap('Import a plan');
  };

  test('import the example', async () => {
    await open();
    await tap('Show the example');
    await tap('Check it');
    await tap('Import');
    see('New language');
    expect(plan().projects.map((it) => it.name)).toEqual(['French certificate', 'Gym']);
    expect(tasks()).toMatchObject([
      { title: 'Practice test 1', due: TODAY + 14, tier: 0, contribution: 25_000, standard: 60, reached: 50_000, pickedFor: null },
      { title: 'Read 5 short books', tier: 2, contribution: 50_000 },
      { title: 'Learn 10 words', repeat: WEEK, plannedTimes: 121, contribution: 0 },
      { title: 'Talk with a friend', timesAWeek: 2, plannedTimes: 36 },
      { title: 'Gym', timesAWeek: 3 },
    ]);
    expect(store.data.gym?.routine.days.map((it) => it.name)).toEqual(['Upper body', 'Legs']);
  });

  test('a mistake in a file changes nothing', async () => {
    jest.mocked(openText).mockResolvedValue(file({ projects: [{ name: 'Course' }] }));
    await open();
    await tap('Choose a file');
    see('Fix this first');
    see('"finished_when" is missing.');
    expect(plan().projects).toEqual([]);
    // The text comes back, so the user can correct it.
    seeNot('Or paste it here');
    await tap('See the text');
    see('Or paste it here');
  });

  test('a backup opens here too, and replaces nothing before a tap', async () => {
    saveLanguageCourse(store);
    const backup = store.export();
    await act(() => store.deleteProject(plan().projects[0]));
    jest.mocked(openText).mockResolvedValue(backup);
    await open();
    await tap('Choose a file');
    see('Restore this backup?');
    expect(plan().projects).toEqual([]);
    await tap('Replace and restore');
    expect(plan().projects).toHaveLength(1);
  });

  test('a file adds milestones to my projects, and finished tasks stay', async () => {
    const id = saveLanguageCourse(store);
    store.finish(tasks()[0].id, 9);
    const change = {
      milestones: [{ name: 'Year 1', start: '2027-01-01', end: '2027-12-31' }],
      projects: [{ name: 'language course', milestone: 'Year 1', share: 60, tasks: [{ title: 'Practice test 1', tier: 'could' }, { title: 'Practice test 3', tier: 'must' }, { title: 'Final test' }] }],
    };
    jest.mocked(openText).mockResolvedValue(file(change));
    await open();
    await tap('Choose a file');
    see('You already have “language course”');
    await tap('Import');
    expect(plan().project(id)).toMatchObject({ share: 60_000, milestoneId: plan().milestones[0].id, finishedWhen: 'I pass the final test' });
    expect(plan().tasks(id)).toMatchObject([{ doneOn: TODAY, tier: 0 }, {}, { title: 'Practice test 3', tier: 0, due: TODAY + 19 }, {}, { title: 'Final test' }]);
    expect(plan().progress(id)).toBe(50_000);
  });

  test('add a project again beside the old one', async () => {
    saveLanguageCourse(store);
    jest.mocked(openText).mockResolvedValue(file({ projects: [{ name: 'Language course', start: '2027-06-01', end: '2027-07-01', finished_when: 'I speak' }] }));
    await open();
    await tap('Choose a file');
    await tap('Add a new one');
    await tap('Import');
    expect(plan().projects.map((it) => it.finishedWhen)).toEqual(['I pass the final test', 'I speak']);
  });

  test('a gym file keeps my sessions, and asks about unknown exercises', async () => {
    saveGym(store);
    saveGymHistory(store);
    const exercises = [{ name: 'Bench pres', sets: 3, reps: 8 }, { name: 'Rope climb', sets: 3, reps: 5, main: ['biceps'] }];
    jest.mocked(openText).mockResolvedValue(file({ projects: [{ type: 'gym', days: [{ name: 'Pull', exercises }] }] }));
    await open();
    await tap('Choose a file');
    await tap('Choose above first');
    await tap('Use Bench press');
    await tap('Add as new');
    await tap('Import');
    const { results, routine } = store.data.gym!;
    expect(results).toHaveLength(4);
    expect(routine.days).toEqual([{ name: 'Pull', exercises: [{ id: 'bench', sets: 3, reps: 8 }, { id: 'own-1', sets: 3, reps: 5 }] }]);
    expect(routine.own['own-1']).toMatchObject({ name: 'Rope climb', main: ['biceps'] });
  });
});

describe('evaluating', () => {
  const add = (text: string, category = 'Work', change = {}) => store.saveNote(newNote({ day: TODAY - 1, category, text, ...change }));

  test('write a note from Today, for a project', async () => {
    const projectId = saveLanguageCourse(store);
    await show();
    await tap('What should I improve?');
    await tap('Save note');
    see('Write one line first.');
    await type('What should I improve?', ' I spoke too fast ');
    await tap('English');
    await tap('Language course');
    await tap('Save note');
    see('I spoke too fast');
    expect(store.data.notes).toMatchObject([{ day: TODAY, text: 'I spoke too fast', category: 'English', projectId }]);
  });

  test('write a note about a task that I just finished', async () => {
    const projectId = saveLanguageCourse(store);
    saveHabit(store, projectId);
    await show();
    await tapIcon('Finish Learn 10 words');
    await tap('Write a note');
    await type('What should I improve?', 'Learn them in the morning');
    await tap('Save note');
    expect(store.data.notes).toMatchObject([{ projectId }]);
  });

  test('search my notes, also in one category', async () => {
    add('I checked my phone during work');
    add('My phone was next to the bed', 'Myself');
    add('Too many meetings');
    await show();
    await tapIcon('Evaluate');
    see('3 notes, 3 still a problem');
    await type('Search notes', 'PHONE');
    see('2 notes, 2 still a problem');
    seeNot('Too many meetings');
    await tap('Myself');
    see('1 note, 1 still a problem');
    await type('Search notes', 'xyz');
    see('Nothing found');
  });

  test('add a category', async () => {
    await show();
    await tapIcon('Evaluate');
    await tap('Add a category');
    await type('Name', 'work');
    await tap('Save category');
    see('Write a new name.');
    await type('Name', 'Health');
    await tap('Save category');
    expect(store.data.categories.at(-1)).toBe('Health');
  });

  test('mark a note as improved, make a task of it, and change it', async () => {
    const projectId = saveLanguageCourse(store);
    const id = add('I checked my phone during work');
    await show();
    await tapIcon('Evaluate');
    await tapIcon('I checked my phone during work');
    await tap('Improved');
    await tap('Make it a task for tomorrow');
    see('Write one small action.');
    await type('One small action', 'Put my phone away');
    await tap('Make it a task for tomorrow');
    see('This is a task now, in Language course.');
    const note = () => store.data.notes.find((it) => it.id === id)!;
    expect(note().improved).toBe(true);
    expect(plan().task(note().taskId!)).toMatchObject({ projectId, title: 'Put my phone away', pickedFor: TODAY + 1, contribution: 0 });
    await tap('Edit note');
    await type('What should I improve?', 'I checked my phone too often');
    await tap('Save note');
    expect(note().text).toBe('I checked my phone too often');
  });

  test('delete a note and bring it back', async () => {
    add('Too many meetings');
    const before = store.data.notes;
    await show();
    await tapIcon('Evaluate');
    await tapIcon('Too many meetings');
    await tap('Delete note');
    expect(store.data.notes).toEqual([]);
    await tap('Undo');
    expect(store.data.notes).toEqual(before);
  });

  test('do the weekly review on Sunday', async () => {
    saveLanguageCourse(store);
    store.finish(tasks()[0].id, 8);
    add('Too many meetings');
    now = new Date(2027, 4, 9, 20);
    store = new Store(database, () => now);
    await show();
    await tap('Start the weekly review');
    see('+50%');
    see('Too many meetings');
    await type('What worked?', 'Tests before breakfast');
    await type('What got in the way?', 'I slept late');
    await tap('Save review');
    expect(store.data.notes.slice(1)).toMatchObject([
      { text: 'Tests before breakfast', improved: true, category: 'Myself' },
      { text: 'I slept late', improved: false },
    ]);
  });
});

describe('gym', () => {
  const gym = () => store.data.gym!;
  /** A plan with Gym 3 times a week as the gym, and a routine. */
  const setUp = async () => {
    saveGym(store);
    store.setUpGym(tasks()[0].id);
    store.saveRoutine({ days: EXAMPLE_DAYS });
    await show();
    await tapIcon('Gym');
  };
  /** The sets of the exercise that is open. */
  const finishSet = (number: number) => tapIcon(`Set ${number} done`);

  test('use a habit that is there already, with a routine of my own', async () => {
    saveGym(store);
    await show();
    await tapIcon('Gym');
    see('Which one is your gym?');
    await tap('Get fit, 3 times a week');
    await tap('Add day');
    await type('Name of the day', 'Push day');
    await tap('Add exercises');
    await tapIcon('Bench press');
    await type('Find an exercise', 'should');
    await tapIcon('Shoulder press');
    await tap('Add 2 exercises');
    await tapIcon('More, Sets of Bench press');
    await tap('Ready');
    see('Next: Push day');
    expect(gym().routine.days).toEqual([{ name: 'Push day', exercises: [{ id: 'bench', sets: 4, reps: 10 }, { id: 'press', sets: 3, reps: 10 }] }]);
    expect(gym().emptyDays).toHaveLength(1);
  });

  test('start a new gym project with the example routine', async () => {
    await show();
    await tapIcon('Gym');
    await tap('Start a new gym project');
    await tap('Use an example with 3 days');
    await back();
    see('Next: Day A');
    expect(gym().habit.timesAWeek).toBe(3);
  });

  test('do a session, with a weight of my own, and see what grew', async () => {
    await setUp();
    await tap('Start session');
    await tapIcon('Bench press');
    await tapIcon('More, Weight of set 1');
    await finishSet(1);
    const weight = screen.getByLabelText('Weight of set 2');
    expect(weight.props.value).toBe('42.5');
    await fireEvent(weight, 'focus');
    await fireEvent.changeText(weight, '47,5');
    await fireEvent(weight, 'endEditing');
    await finishSet(2);
    await tap('Next: Bent-over row');
    await finishSet(1);
    await back();
    see('2 of 4 sets done');
    await tap('Finish session');
    see('Session done');
    see('+2 points');
    expect(gym().results[0].session).toMatchObject({ day: TODAY, name: 'Day A', sets: { bench: [[170, 8], [190, 8]], row: [[120, 8]] } });
    expect(plan().doneRow(gym().habit, TODAY)).toBeDefined();
    await tap('See my muscles');
    see('Session done today');
  });

  test('an open session is still there after the app was closed', async () => {
    await setUp();
    await tap('Start session');
    await tapIcon('Bench press');
    await finishSet(1);
    await screen.unmount();
    store = new Store(database, () => now);
    await show();
    await tapIcon('Gym');
    await tap('Continue session');
    see('1 of 4 sets done');
  });

  test('choose only the exercises that I did, on an earlier day', async () => {
    await setUp();
    await tap('Free choice');
    await tap('Start session');
    await type('Find an exercise', 'curl');
    await tapIcon('Biceps curl');
    await tap('Add 1 exercise');
    await tapIcon('Biceps curl');
    await finishSet(1);
    await tap('Back to the list');
    await tapIcon('Day of this session, 5 May 2027');
    await tapIcon('4 May 2027');
    await tap('Finish session');
    expect(gym().results[0].session).toMatchObject({ day: TODAY - 1, name: '', sets: { curl: [[40, 10]] } });
  });

  test('add an exercise of my own', async () => {
    await setUp();
    await tap('All exercises');
    await tap('Add my own exercise');
    await tap('Save exercise');
    see('Give the exercise a name.');
    await type('Name', 'Rope climb');
    await fireEvent.press(screen.getAllByText('Biceps')[0]);
    await tap('Save exercise');
    expect(gym().routine.own['own-1']).toMatchObject({ name: 'Rope climb', main: ['biceps'], unit: 'reps' });
    await type('Find an exercise', 'rope');
    see('Rope climb');
  });

  test('look at an old session, change it, delete it and bring it back', async () => {
    saveGym(store);
    saveGymHistory(store);
    await show();
    await tapIcon('Gym');
    await tap('See all sessions');
    see('5 sessions');
    await tap('Thu 29 Apr, Day A');
    see('42.5 kg × 8');
    see('New best: 42.5 kg × 8');
    await tap('Change this session');
    await tapIcon('Bench press');
    await tapIcon('More, Reps of set 1');
    await back();
    await tap('Save session');
    expect(gym().bestSet('bench')).toEqual([170, 9]);
    await tap('Delete this session');
    see('4 sessions');
    expect(gym().bestSet('bench')).toEqual([160, 8]);
    await tap('Undo');
    see('5 sessions');
    expect(gym().bestSet('bench')).toEqual([170, 9]);
  });

  test('add the sets of a gym day that was finished without them', async () => {
    await setUp();
    await tap('Mon 3 May');
    await tap('Add what I did');
    await tap('Add exercises');
    await type('Find an exercise', 'squat');
    await tapIcon('Squat');
    await tap('Add 1 exercise');
    await tapIcon('Squat');
    await finishSet(1);
    await back();
    await tap('Save session');
    expect(gym().results).toHaveLength(1);
    expect(gym().emptyDays).toHaveLength(0);
    expect(plan().habitDays(gym().habit.id)).toBe(1);
  });

  test('see the level and the best sets of a muscle', async () => {
    saveGym(store);
    saveGymHistory(store);
    await show();
    await tapIcon('Gym');
    await tapIcon('Chest, level 2');
    see('6 of 8 points to level 3');
    see('42.5 kg × 8');
  });

  test('the gym task on Today opens the session', async () => {
    saveGym(store);
    saveGymHistory(store);
    store.pick(gym().habit.id, TODAY);
    await show();
    await tapIcon('Finish Gym');
    see('Day B');
    await tap('Throw this session away');
    see('Pick for tomorrow');
    expect(plan().doneRow(gym().habit, TODAY)).toBeUndefined();
  });
});

describe('finishing', () => {
  async function finishWith(score: string) {
    await tapIcon('Finish Practice test 1');
    await type('Your score', score);
    await tap('Save result');
  }

  test('a result above the standard gives 50 percent', async () => {
    const project = saveLanguageCourse(store);
    await show();
    await finishWith('8.5');
    see('You reached your standard of 7, so this counts more.');
    see('+50%');
    expect(plan().progress(project)).toBe(50_000);
    expect(plan().xp).toBe(40);
  });

  test('a result below the standard still gives the equal share', async () => {
    const project = saveLanguageCourse(store);
    await show();
    await finishWith('6');
    see('Your standard is 7. You still get the normal 25%.');
    expect(plan().progress(project)).toBe(25_000);
  });

  test('an empty result is not saved', async () => {
    saveLanguageCourse(store);
    await show();
    await finishWith('');
    see('Write your result as a number.');
    expect(plan().xp).toBe(0);
  });

  test('change a result after saving it', async () => {
    const project = saveLanguageCourse(store);
    await show();
    await finishWith('6');
    await tap('Change the result');
    await type('Your score', '7');
    await tap('Save result');
    see('You reached your standard of 7, so this counts more.');
    expect(plan().progress(project)).toBe(50_000);
    expect(plan().xp).toBe(40);
  });

  test('undo a finished task', async () => {
    const project = saveLanguageCourse(store);
    await show();
    await finishWith('8.5');
    await tap("Undo, I didn't finish it");
    see('Undone');
    expect(plan().progress(project)).toBe(0);
    expect(screen.getByLabelText('Finish Practice test 1')).toBeOnTheScreen();
  });

  test('finish a habit, and a double tap counts once', async () => {
    const habit = saveHabit(store, saveLanguageCourse(store));
    await show();
    const check = screen.getByLabelText('Finish Learn 10 words');
    await fireEvent.press(check);
    await fireEvent.press(check);
    see('+20 XP');
    expect(plan().habitDays(habit)).toBe(1);
    expect(plan().xp).toBe(20);
    expect(plan().streak(TODAY)).toBe(1);
  });

  test('at 100 percent the app asks if the result is true', async () => {
    const project = saveLanguageCourse(store);
    tasks().forEach((it) => store.finish(it.id, it.standard));
    await show();
    await tapIcon('Milestones');
    await tap('Language course');
    see('You reached 100%. Is the final result true?');
    await tap('Yes, it is true');
    see('Language course is complete');
    expect(plan().project(project)?.confirmedOn).toBe(TODAY);
    await tap('Back to today');
    see('Picked for today');
  });
});

test('a link from the widget asks for the result of a task', async () => {
  saveLanguageCourse(store);
  jest.spyOn(Linking, 'getInitialURL').mockResolvedValueOnce('planner://result/1');
  await show();
  expect(screen.getByLabelText('Your score')).toBeOnTheScreen();
});

test('add the widget from the menu', async () => {
  const pin = jest.mocked(requestPinWidget).mockResolvedValueOnce(true);
  await show();
  await tapIcon('Menu');
  await tap('Home screen widget');
  await tap('Tall');
  expect(pin).toHaveBeenCalledWith({ widgetName: 'PlannerTall' });
});

test('a home screen that cannot add it says how to do it by hand', async () => {
  jest.mocked(requestPinWidget).mockResolvedValueOnce(false);
  await show();
  await tapIcon('Menu');
  await tap('Home screen widget');
  await tap('Wide');
  see('Hold an empty place on your home screen, then choose Widgets and Planner.');
});

describe('backup', () => {
  async function openScreen() {
    await show();
    await tapIcon('Menu');
    await tap('Backup and storage');
  }

  test('export, delete everything and restore', async () => {
    const project = saveLanguageCourse(store);
    store.finish(tasks()[0].id, 8.5);
    let file = '';
    jest.mocked(saveBackup).mockImplementation(async (text) => {
      file = text;
      return true;
    });
    jest.mocked(openText).mockImplementation(async () => file);
    await openScreen();
    see('Never');
    await tap('Export now');
    see('Exported');
    seeNot('Never');
    await act(() => store.deleteProject(plan().projects[0]));
    await tap('Restore from a file');
    see('Restore this backup?');
    see('5 May 2027');
    await tap('Replace and restore');
    see('Backup restored');
    expect(plan().progress(project)).toBe(50_000);
    expect(tasks()).toHaveLength(4);
  });

  test('a plan file opens the import', async () => {
    jest.mocked(openText).mockResolvedValue('{ "format": 1, "milestones": [{ "name": "Year 1", "start": "2027-01-01", "end": "2027-12-31" }] }');
    await openScreen();
    await tap('Restore from a file');
    see('Found');
    await tap('Import');
    expect(plan().milestones.map((it) => it.name)).toEqual(['Year 1']);
  });

  test('a wrong file changes nothing', async () => {
    saveLanguageCourse(store);
    jest.mocked(openText).mockResolvedValue('{ "app": "other" }');
    await openScreen();
    await tap('Restore from a file');
    see('This file is not a backup of this app, or it is damaged. Nothing changed.');
    expect(tasks()).toHaveLength(4);
  });
});

test('a broken screen keeps the data and a report', async () => {
  let broken = true;
  const Bad = () => {
    if (broken) throw new Error('Broken screen');
    return <Text>It works</Text>;
  };
  jest.spyOn(console, 'error').mockImplementation(() => {});
  await render(
    <CrashGuard store={store}>
      <Bad />
    </CrashGuard>,
  );
  see('Something went wrong');
  expect(store.data.report).toContain('Broken screen');
  broken = false;
  await tap('Open the app again');
  see('It works');
});
