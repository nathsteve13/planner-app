import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus, BackHandler, Linking } from 'react-native';
import { requestPinWidget } from 'react-native-android-widget';
import { testDatabase } from '../../test/database';
import { EVENING, saveHabit, saveLanguageCourse, TODAY } from '../../test/example';
import { newProject, newTask } from '../core/plan';
import { readBackup } from '../data/backup';
import { openBackup, saveBackup } from '../data/files';
import { Store } from '../data/store';
import { App } from './app';

/** One test for each thing that the user can do. Each one runs the whole app with a real, empty database. */
jest.mock('../data/files');
jest.mock('react-native-android-widget', () => ({ ...jest.requireActual('react-native-android-widget'), requestPinWidget: jest.fn() }));

let now: Date;
let store: Store;
beforeEach(() => {
  now = EVENING;
  store = new Store(testDatabase(), () => now);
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
    ['Milestones', 'No projects yet'],
    ['Evaluate', 'No notes here'],
    ['Gym', 'No routine yet'],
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

describe('picking', () => {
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
    jest.mocked(openBackup).mockImplementation(async () => readBackup(file));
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

  test('a wrong file changes nothing', async () => {
    saveLanguageCourse(store);
    jest.mocked(openBackup).mockResolvedValue({ problem: 'bad' });
    await openScreen();
    await tap('Restore from a file');
    see('This file is not a backup of this app, or it is damaged. Nothing changed.');
    expect(tasks()).toHaveLength(4);
  });
});
