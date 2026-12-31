import { type Day, parts, WEEK, type Weekday, weekday } from '../core/day';
import type { Problem } from '../core/drafts';
import type { Plan, Task } from '../core/plan';

/** All text for the user is in this file, in simple English. */
export const words = {
  tabs: { today: 'Today', milestones: 'Milestones', evaluate: 'Evaluate', gym: 'Gym' },
  add: 'Add',
  back: 'Back',
  close: 'Close',
  menu: 'Menu',
  undo: 'Undo',
  choose: 'Choose',
  percent: (value: string) => `${value}%`,
  plusPercent: (value: string) => `+${value}%`,
  plusPercentOr: (value: string, reached: string) => `+${value} or ${reached}%`,
  plusXp: (xp: number) => `+${xp} XP`,
  days: (count: number) => (count === 1 ? '1 day' : `${count} days`),

  empty: {
    today: ['Your city starts here', 'Every goal becomes a building. Every finished task makes it taller.'],
    milestones: ['No milestones yet', 'A milestone is a big step. It holds a few projects, and you see them all on one time line.'],
    evaluate: ['No notes here', 'Notes come in a later version.'],
    gym: ['No routine yet', 'Your routine and the 3D body come in a later version.'],
  },
  firstProject: 'Create my first project',

  level: (level: number) => `Level ${level}`,
  streakLabel: (days: string) => `Streak: ${days}`,
  picked: 'Picked for today',
  tiers: ['Must', 'Should', 'Could'],
  left: (count: number) => `${count} left`,
  allDone: 'All done',
  nothingPicked: 'Nothing is picked yet.',
  pickToday: 'Pick for today',
  pickTomorrow: 'Pick for tomorrow',
  pickedTomorrow: (count: number) => `${count} picked for tomorrow`,
  forgotten: 'Waiting in your list',
  dueSoon: (count: number) => `${count === 1 ? '1 task is' : `${count} tasks are`} late or due soon`,
  notFinished: (count: number) => `${count === 1 ? '1 task was' : `${count} tasks were`} not finished`,
  due: (date: string) => `due ${date}`,
  wasDue: (date: string) => `late, was due ${date}`,
  noDue: 'no due date',

  pickTitle: 'Pick your tasks',
  pickHelp: 'Tap what you will do. Habits with fixed days come by themselves.',
  allProjects: 'All',
  nothingToPick: 'No open tasks here. Add tasks to a project first.',
  showLater: (count: number) => (count === 1 ? 'Show 1 task of a project that starts later' : `Show ${count} tasks of projects that start later`),
  hideLater: 'Hide projects that start later',
  pickedCount: (count: number, date: string) => (count === 1 ? `1 task for ${date}` : `${count} tasks for ${date}`),
  ready: 'Ready',
  thisWeek: (done: number, goal: number) => (done < goal ? `${done} of ${goal} this week` : `${done} of ${goal} this week, more is a bonus`),
  notFinishedOn: (date: string) => `not finished ${date}`,
  alreadyFor: (date: string) => `picked for ${date}`,
  finishNamed: (task: string) => `Finish ${task}`,
  widget: 'Home screen widget',
  widgetText: "See and finish today's tasks without opening the app",
  widgetWide: 'Wide',
  widgetWideText: '4 places wide and 2 high',
  widgetTall: 'Tall',
  widgetTallText: '2 places wide and 4 high',
  widgetHelp: 'You can move it or change its size later: hold it on your home screen.',
  widgetByHand: 'Hold an empty place on your home screen, then choose Widgets and Planner.',
  widgetDone: (task: string) => `${task}, done`,
  widgetLabel: (done: number, all: number) => `Planner: ${done} of ${all} tasks done today`,
  widgetEmpty: 'Nothing is picked for today. Tap to pick your tasks.',
  openResultOf: (task: string) => `Open the result of ${task}`,
  done: 'Done',
  withStandard: (project: string, standard: string) => `${project}, standard ${standard}`,
  withResult: (project: string, name: string, result: string) => `${project}, ${name.toLowerCase()} ${result}`,
  result: 'Result',

  milestone: 'Milestone',
  noMilestone: 'None',
  timeline: 'Time line',
  zooms: ['Whole plan', '1 year', '3 months'],
  ganttLabel: (name: string, start: string, end: string, percent: string) => `${name}, from ${start} to ${end}, ${percent}% done`,
  lateNamed: (name: string) => `${name}, late`,
  dates: (start: string, end: string) => `${start} to ${end}`,
  projectCount: (count: number) => (count === 1 ? '1 project' : `${count} projects`),
  daysLeft: (days: string) => `${days} left`,
  startsIn: (days: string) => `Starts in ${days}`,
  milestoneOver: 'Finished',
  ifMissed: 'If missed',
  loose: 'Without a milestone',
  countsFor: (share: string) => `Counts for ${share}%`,
  partOf: (share: string, milestone: string, percent: string) => `Counts for ${share}% of ${milestone}, now at ${percent}%`,
  sharesAddUp: (total: string) => `The shares of these projects add up to ${total}%. They should be 100% together.`,
  noProjectsHere: 'No projects yet. Add the first one.',
  marks: 'Each small mark is the due date of an open task.',
  addMilestone: 'Add milestone',
  addMilestoneText: 'A big step with a few projects',
  newMilestone: 'New milestone',
  editMilestone: 'Edit milestone',
  milestoneHint: 'Healthy life',
  ifMissedLabel: 'If I miss it, I will…',
  ifMissedHint: 'Try again in the next round',
  createMilestone: 'Create milestone',
  saveMilestone: 'Save milestone',
  milestoneCreated: 'Milestone created. Add its projects.',
  milestoneSaved: 'Milestone saved',
  deleteMilestone: 'Delete milestone',
  milestoneDeleted: 'Milestone deleted. Its projects stay.',
  shareLabel: 'Share of the milestone, in %',
  closed: 'Closed without a result',
  closedText: 'You keep everything that you finished.',
  openAgain: 'Open it again',
  passed: (date: string) => `${date} has passed`,
  passedText: 'You keep everything that you finished. Choose what happens now.',
  twoMoreWeeks: 'Give it 2 more weeks',
  newEnd: (date: string) => `New end date: ${date}`,
  closeProject: 'Close it and move on',
  closedNow: 'Closed. You keep your progress.',
  alreadyTrue: 'The result is already true',

  projects: 'Projects',
  addProject: 'Add project',
  until: (date: string) => `Until ${date}`,
  starts: (date: string) => `Starts ${date}`,
  late: 'Late',
  confirmed: 'Result confirmed',
  deletedProjects: 'Deleted projects',
  deletedLeft: (date: string) => `Its texts are erased after ${date}`,
  bringBack: 'Bring back',
  tasksDone: (done: number, all: number) => `${done} of ${all} tasks done`,
  finishedWhen: 'Finished when',
  finishedWhenHelp: 'At 100% the app asks if this is true.',
  fullQuestion: 'You reached 100%. Is the final result true?',
  yesTrue: 'Yes, it is true',
  notYet: 'Not yet, add a task',
  tasks: 'Tasks',
  noOpenTasks: 'No open tasks.',
  addUp: (total: string, missing: string) =>
    `Your tasks add up to ${total}%. Add ${missing}% more, so the project can reach 100%.`,
  addTask: 'Add task',
  finished: 'Finished',
  finishedResult: (date: string, name: string, result: string, standard: string) =>
    `${date}, ${name.toLowerCase()} ${result}, standard ${standard}`,
  projectComplete: (project: string) => `${project} is complete`,
  projectCompleteText: (result: string, xp: number) => `${result.replace(/\.$/, '')}. You get ${xp} XP.`,
  backToToday: 'Back to today',

  newProject: 'New project',
  editProject: 'Edit project',
  name: 'Name',
  nameHint: 'Learn to cook',
  start: 'Start',
  end: 'End',
  finishedWhenHint: 'I can cook 10 meals',
  finishedWhenTip: 'Write a result you can check with yes or no.',
  buildingColour: 'Building colour',
  colour: (number: number) => `Colour ${number}`,
  createProject: 'Create project',
  saveProject: 'Save project',
  projectCreated: 'Project created. Add the first task.',
  projectSaved: 'Project saved',
  deleteProject: 'Delete project',
  deleteProjectTitle: (project: string) => `Delete ${project}?`,
  deleteProjectText: 'You can bring it back for 30 days. You keep your XP and your streak.',
  yesDelete: 'Yes, delete it',
  keepIt: 'Keep it',
  projectDeleted: 'Project deleted',

  newTask: 'New task',
  editTask: 'Edit task',
  task: 'Task',
  taskHint: 'Practice test 1',
  project: 'Project',
  howOften: 'How often',
  once: 'Once',
  fixedDays: 'Fixed days',
  timesAWeek: 'Times a week',
  timesHelp: 'You pick the days yourself. More than your goal is a bonus.',
  daysLabel: 'Days',
  dueDate: 'Due date',
  doIt: 'When will you do it?',
  inList: 'Not picked',
  progress: 'Progress',
  contribution: 'Contribution to the project, in %',
  contributionHabit: 'Contribution of the whole habit, in %',
  contributionHint: (share: string) => `Equal share: ${share}`,
  contributionHabitHint: '0, XP only',
  hasResult: 'Does this task have a result?',
  no: 'No',
  yesNumber: 'Yes, a number',
  whatMeasure: 'What do you measure?',
  whatMeasureHint: 'Score',
  myStandard: 'My standard',
  ifReached: 'If I reach it, in %',
  importance: 'How important is it?',
  saveTask: 'Save task',
  taskSaved: 'Task saved',
  deleteTask: 'Delete task',
  taskDeleted: 'Task deleted',
  previewOnce: (percent: string, project: string) => `Finishing it adds ${percent}% to ${project}.`,
  below: (name: string, standard: string) => `${name} below ${standard}`,
  orHigher: (name: string, standard: string) => `${name} ${standard} or higher`,
  previewMissing: 'Fill in your standard, and how much a good result adds.',
  previewNotNumber: 'Write the contribution as a number.',
  previewHabit: (times: number, end: string, each: string, project: string) =>
    times === 1
      ? `1 time until ${end}. It adds ${each}% to ${project}.`
      : `${times} times until ${end}. Each time adds ${each}% to ${project}.`,
  previewHabitXp: 'This habit gives XP. It does not change the project %.',

  addTaskText: 'A small step for one project',
  addProjectText: 'A goal with tasks and a result',
  yourResult: (name: string) => `Your ${name.toLowerCase()}`,
  saveResult: 'Save result',
  notFinishedYet: 'Not finished yet',
  keepGoing: 'Keep going',
  seeFinishedProject: 'See the finished project',
  changeResult: 'Change the result',
  undoFinish: "Undo, I didn't finish it",
  undone: 'Undone',
  from: (percent: string) => `${percent}% to`,
  resultReached: (standard: string) => `You reached your standard of ${standard}, so this counts more.`,
  resultBelow: (standard: string, percent: string) => `Your standard is ${standard}. You still get the normal ${percent}%.`,
  newLevel: 'New level',
  newLevelText: (level: number) => `Your finished work took you to level ${level}.`,
  finishNow: 'Finish it now',
  finishWithResult: 'Finish and add my result',
  openProject: 'Open project',
  notToday: 'Not planned for today.',
  finishingAdds: 'Finishing it adds',
  eachTimeAdds: 'Each time adds',
  wholeHabit: 'The whole habit',
  habitOf: (earned: string, whole: string) => `${earned}% of ${whole}%`,
  xpToLevel: (inside: number, size: number, next: number) => `${inside} of ${size} XP to level ${next}`,
  streak: 'Streak',
  xpTask: 'A finished task',
  xpStandard: 'A result that reaches your standard',
  xpProject: 'A confirmed project',
  xp: (xp: number) => `${xp} XP`,
  levelHelp: 'One empty day is safe. Two in a row end the streak. XP and levels never go down.',

  backup: 'Backup and storage',
  backupText: 'Export and restore',
  dataUsed: 'used by your data. The limit is 5 MB.',
  megabytes: (value: string) => `${value} MB`,
  lastExport: 'Last export',
  never: 'Never',
  internet: 'Internet',
  neverUsed: 'Never used',
  exportNow: 'Export now',
  restoreFile: 'Restore from a file',
  backupHelp: 'The export is your only copy if you lose the phone. It is not encrypted, so keep it in a safe place.',
  exported: 'Exported',
  exportFailed: 'The file could not be saved. Your data is still safe in the app. Try another place.',
  badBackup: 'This file is not a backup of this app, or it is damaged. Nothing changed.',
  newerBackup: 'This backup is from a newer version. Update the app first. Nothing changed.',
  restoreTitle: 'Restore this backup?',
  restoreText: 'It replaces everything that is in the app now.',
  madeOn: 'Made on',
  restoreNow: 'Replace and restore',
  exportFirst: 'Export my data first',
  restored: 'Backup restored',
  version: (version: string) => `Version ${version}`,

  monthBefore: 'Month before',
  monthAfter: 'Next month',
  today: 'Today',
  tomorrow: 'Tomorrow',
  yesterday: 'Yesterday',
  everyDay: 'Every day',
};

export const problems: Record<Problem, string> = {
  noName: 'Give the project a name.',
  endBeforeStart: 'The end must be after the start.',
  noFinishedWhen: 'Write the result that finishes it.',
  badShare: 'The share must be a number from 0 to 100.',
  noMilestoneName: 'Give the milestone a name.',
  noTitle: 'Write what the task is.',
  noProject: 'Choose a project.',
  badContribution: 'The contribution must be a number from 0 to 100.',
  noDays: 'Choose at least one day.',
  pastDate: 'The due date must be today or later.',
  badStandard: 'Write your standard as a number.',
  badReached: 'Write how much a good result adds, from 0 to 100.',
  badResult: 'Write your result as a number.',
};

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
];

export const weekdayName = (day: Weekday) => WEEKDAYS[day].slice(0, 3);
export const shortMonth = (month: number) => MONTHS[month - 1].slice(0, 3);
export const monthName = (month: number, year: number) => `${MONTHS[month - 1]} ${year}`;

/** Such as "Wednesday, 5 May" on two lines. */
export const longDate = (day: Day) => `${WEEKDAYS[weekday(day)]},\n${parts(day).date} ${MONTHS[parts(day).month - 1]}`;

/** Such as "Wed 5 May". */
export const shortDay = (day: Day) => `${weekdayName(weekday(day))} ${fullDate(day).slice(0, -5)}`;

export function fullDate(day: Day) {
  const { year, month, date } = parts(day);
  return `${date} ${MONTHS[month - 1].slice(0, 3)} ${year}`;
}

/** Such as "5 May", and "5 May 2028" when it is not in the year of [today]. */
export const shortDate = (day: Day, today: Day) =>
  parts(day).year === parts(today).year ? fullDate(day).slice(0, -5) : fullDate(day);

export function nearDate(day: Day, today: Day) {
  if (day === today) return words.today;
  if (day === today + 1) return words.tomorrow;
  if (day === today - 1) return words.yesterday;
  return shortDate(day, today);
}

export const repeatText = (days: readonly Weekday[]) =>
  days.length === 7 ? words.everyDay : WEEK.filter((it) => days.includes(it)).map(weekdayName).join(', ');

/** Such as "due tomorrow", for the middle of a line. */
export function dueText(due: Day | null, today: Day): string {
  if (due === null) return words.noDue;
  return due < today ? words.wasDue(inLine(due, today)) : words.due(inLine(due, today));
}

/** A near date in the middle of a line: "today", "tomorrow", "yesterday" or "14 May". */
export const inLine = (day: Day, today: Day) => (Math.abs(day - today) <= 1 ? nearDate(day, today).toLowerCase() : shortDate(day, today));

/** Such as "1 of 3 this week". */
export const weekText = (plan: Plan, { id, timesAWeek }: Task, day: Day) => words.thisWeek(plan.doneThisWeek(id, day), timesAWeek ?? 0);
