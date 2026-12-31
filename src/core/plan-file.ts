import { type Day, dayCode, dayFromCode, WEEK, type Weekday } from './day';
import { EXERCISES, MUSCLES, type Muscle } from './exercises';
import { type Gym, MAX_REPS } from './gym';
import type { Percent } from './percent';
import { isOpen, type Plan, type Project, type Tier } from './plan';

// A plan that the user or an AI wrote as JSON, format 1. Importing it only adds and updates. It never removes anything.

export interface FileTask {
  readonly title: string;
  readonly due?: Day;
  readonly tier?: Tier;
  readonly contribution?: Percent;
  readonly resultName?: string;
  readonly standard?: number;
  readonly reached?: Percent;
  readonly repeat?: readonly Weekday[];
  readonly timesAWeek?: number;
  readonly about?: string;
  readonly doneWhen?: readonly string[];
}

export interface FileMilestone {
  readonly name: string;
  readonly start?: Day;
  readonly end?: Day;
  readonly ifMissed?: string;
}

export interface FileProject {
  readonly name: string;
  readonly milestone?: string;
  readonly start?: Day;
  readonly end?: Day;
  readonly finishedWhen?: string;
  readonly share?: Percent;
  readonly tasks: readonly FileTask[];
  /** The open project with the same name. The user decides if the file updates it or adds a new one. */
  readonly sameId?: number;
}

export interface FileExercise {
  readonly name: string;
  readonly sets: number;
  readonly reps: number;
  readonly main: readonly Muscle[];
  readonly helping: readonly Muscle[];
  readonly isSeconds: boolean;
}

export interface FileGym {
  readonly name: string;
  readonly start?: Day;
  readonly end?: Day;
  readonly finishedWhen?: string;
  readonly timesAWeek: number;
  readonly days: readonly { readonly name: string; readonly exercises: readonly FileExercise[] }[];
}

export interface PlanFile {
  readonly milestones: readonly FileMilestone[];
  readonly projects: readonly FileProject[];
  readonly gym?: FileGym;
  /** Exercises that the app does not know, each with the one that has the most similar name. */
  readonly unknown: readonly { readonly name: string; readonly near: string }[];
}

/** What is wrong. The words for each one are in words.ts. */
export type FileProblem =
  | 'empty' | 'notJson' | 'isBackup' | 'format' | 'nothing' | 'object' | 'name' | 'type' | 'date' | 'order' | 'missing' | 'list' | 'texts' | 'percent'
  | 'number' | 'tier' | 'repeat' | 'times' | 'standard' | 'exercise' | 'muscle' | 'milestone' | 'twice' | 'twoGyms';

export interface FileMistake {
  readonly what: FileProblem;
  /** The name of the field in the file, such as "finished_when". */
  readonly field?: string;
  readonly where?: Where;
}

export interface Where {
  readonly kind: 'milestone' | 'project';
  readonly number: number;
  readonly name?: string;
  readonly task?: number;
  readonly day?: number;
  readonly exercise?: number;
}

export type ReadPlanFile = { readonly file: PlanFile; readonly mistakes: readonly [] } | { readonly file?: undefined; readonly mistakes: readonly FileMistake[] };

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const TIER_NAMES = ['must', 'should', 'could'];
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The ID of an exercise with this name, from the app or from the user. */
export const exerciseId = (name: string, gym: Gym | null): string | undefined =>
  Object.entries({ ...gym?.routine.own, ...EXERCISES }).find(([, it]) => sameName(it.name, name))?.[0];

export function readPlanFile(text: string, plan: Plan, gym: Gym | null): ReadPlanFile {
  if (!text.trim()) return { mistakes: [{ what: 'empty' }] };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { mistakes: [{ what: 'notJson' }] };
  }
  if (!isObject(json)) return { mistakes: [{ what: 'format' }] };
  if (json.app !== undefined) return { mistakes: [{ what: 'isBackup' }] };
  if (json.format !== 1) return { mistakes: [{ what: 'format' }] };
  return new Reader(plan, gym).read(json);
}

/** True for a file for "Import a plan", also when it has mistakes. */
export function isPlanFile(text: string): boolean {
  try {
    const json: unknown = JSON.parse(text);
    return isObject(json) && json.app === undefined && ('projects' in json || 'milestones' in json);
  } catch {
    return false;
  }
}

type Json = Record<string, unknown>;
const isObject = (it: unknown): it is Json => typeof it === 'object' && it !== null && !Array.isArray(it);

class Reader {
  private readonly mistakes: FileMistake[] = [];
  private where?: Where;

  constructor(
    private readonly plan: Plan,
    private readonly gym: Gym | null,
  ) {}

  read(json: Json): ReadPlanFile {
    const milestones = this.list(json, 'milestones', 'milestone', (it) => this.milestone(it));
    const projects: FileProject[] = [];
    let gym: FileGym | undefined;
    this.list(json, 'projects', 'project', (it) => {
      const type = it.type ?? 'custom';
      if (type === 'gym') {
        if (gym) this.wrong('twoGyms');
        gym = this.readGym(it);
      } else if (type === 'custom') projects.push(this.project(it));
      else this.wrong('type', 'type');
    });
    this.where = undefined;
    if (this.mistakes.length === 0 && milestones.length + projects.length === 0 && !gym) this.wrong('nothing');
    projects.forEach((it, i) => {
      if (projects.findIndex((one) => sameName(one.name, it.name)) < i) this.wrong('twice', it.name);
      const { milestone } = it;
      if (!milestone || this.plan.milestones.some((one) => sameName(one.name, milestone)) || milestones.some((one) => sameName(one.name, milestone))) return;
      // A new milestone gets the dates of its projects, so at least one of them needs dates.
      if (!projects.some((one) => one.start !== undefined && one.end !== undefined && one.milestone && sameName(one.milestone, milestone))) this.wrong('milestone', milestone);
    });
    if (this.mistakes.length > 0) return { mistakes: this.mistakes };
    const names = gym?.days.flatMap((day) => day.exercises.map((it) => it.name)) ?? [];
    const unknown = names
      .filter((it, i) => !exerciseId(it, this.gym) && names.findIndex((one) => sameName(one, it)) === i)
      .map((name) => ({ name, near: nearest(name) }));
    return { file: { milestones, projects, gym, unknown }, mistakes: [] };
  }

  private milestone(it: Json): FileMilestone {
    const name = this.name(it);
    const known = this.plan.milestones.some((one) => sameName(one.name, name));
    return { name, ...this.dates(it, !known), ifMissed: this.text(it, 'if_missed') };
  }

  private project(it: Json): FileProject {
    const name = this.name(it);
    const same = this.plan.projects.find((one) => isOpen(one) && sameName(one.name, name));
    const finishedWhen = this.text(it, 'finished_when');
    if (!same && !finishedWhen) this.wrong('missing', 'finished_when');
    const { where } = this;
    const tasks = this.items(it, 'tasks').map((task, i) => {
      this.where = { ...where!, task: i + 1 };
      return this.task(task);
    });
    this.where = where;
    return {
      name,
      milestone: this.text(it, 'milestone'),
      ...this.dates(it, !same),
      finishedWhen,
      share: this.percent(it, 'share'),
      tasks: tasks.flatMap((one) => one ?? []),
      sameId: same?.id,
    };
  }

  private task(value: unknown): FileTask | undefined {
    if (!isObject(value)) return this.wrong('object');
    const title = this.text(value, 'title') ?? '';
    if (!title) this.wrong('missing', 'title');
    const tier = value.tier == null ? undefined : TIER_NAMES.indexOf(String(value.tier).toLowerCase());
    if (tier === -1) this.wrong('tier', 'tier');
    const reached = this.percent(value, 'if_reached');
    const standard = value.standard == null ? undefined : value.standard;
    if (standard !== undefined && (typeof standard !== 'number' || !Number.isFinite(standard) || reached === undefined)) this.wrong('standard', 'standard');
    const timesAWeek = this.whole(value, 'times_a_week', 1, 7);
    return {
      title,
      // The first examples had "date" for the due date.
      due: this.date(value, value.due == null ? 'date' : 'due'),
      tier: tier as Tier | undefined,
      contribution: this.percent(value, 'contribution'),
      resultName: this.text(value, 'result'),
      standard: standard as number | undefined,
      reached,
      repeat: this.repeat(value.repeat),
      timesAWeek,
      about: this.text(value, 'about'),
      doneWhen: this.texts(value, 'done_when'),
    };
  }

  private texts(it: Json, field: string): readonly string[] | undefined {
    if (it[field] == null) return undefined;
    const texts = this.items(it, field);
    if (texts.some((one) => typeof one !== 'string')) return this.wrong('texts', field);
    return texts as string[];
  }

  private repeat(value: unknown): readonly Weekday[] | undefined {
    if (value == null) return undefined;
    if (value === 'daily') return WEEK;
    const days = Array.isArray(value) ? value.map((it) => WEEKDAYS.indexOf(String(it).toLowerCase())) : [];
    if (days.length === 0 || days.includes(-1)) return this.wrong('repeat', 'repeat');
    return WEEK.filter((it) => days.includes(it));
  }

  private readGym(it: Json): FileGym {
    const { where } = this;
    const inside = isObject(it.details) ? it.details : it;
    const days = this.items(inside, 'days');
    if (days.length === 0) this.wrong('missing', 'days');
    const read = days.map((value, i) => {
      this.where = { ...where!, day: i + 1 };
      if (!isObject(value)) return this.wrong('object');
      const exercises = this.items(value, 'exercises');
      if (exercises.length === 0) this.wrong('missing', 'exercises');
      return {
        name: this.text(value, 'name') ?? `Day ${String.fromCharCode(65 + (i % 26))}`,
        exercises: exercises.flatMap((one, k) => {
          this.where = { ...where!, day: i + 1, exercise: k + 1 };
          return this.exercise(one) ?? [];
        }),
      };
    });
    this.where = where;
    return { name: this.text(it, 'name') ?? 'Gym', ...this.dates(it, false), finishedWhen: this.text(it, 'finished_when'), timesAWeek: this.whole(it, 'times_a_week', 1, 7) ?? 3, days: read.flatMap((one) => one ?? []) };
  }

  private exercise(value: unknown): FileExercise | undefined {
    if (!isObject(value)) return this.wrong('object');
    const name = this.text(value, 'name') ?? '';
    const isSeconds = value.seconds != null;
    const sets = this.whole(value, 'sets', 1, 20);
    const reps = this.whole(value, isSeconds ? 'seconds' : 'reps', 1, MAX_REPS);
    if (!name || sets === undefined || reps === undefined) return this.wrong('exercise');
    return { name, sets, reps, isSeconds, main: this.muscles(value, 'main'), helping: this.muscles(value, 'helping') };
  }

  private muscles(it: Json, field: string): Muscle[] {
    const names = it[field] == null ? [] : [it[field]].flat();
    const plain = (one: unknown) => String(one).replace(/[\s_-]/g, '').toLowerCase();
    const found = names.flatMap((name) => MUSCLES.find((one) => plain(one) === plain(name)) ?? []);
    if (found.length < names.length) this.wrong('muscle', field);
    return found;
  }

  // Single values. A missing one is undefined, and a wrong one is also a mistake.

  private wrong(what: FileProblem, field?: string): undefined {
    this.mistakes.push({ what, field, where: this.where });
  }

  private items(it: Json, field: string): unknown[] {
    const value = it[field];
    if (value == null) return [];
    if (!Array.isArray(value)) this.wrong('list', field);
    return Array.isArray(value) ? value : [];
  }

  private list<T>(json: Json, field: string, kind: Where['kind'], read: (it: Json) => T): T[] {
    this.where = undefined;
    return this.items(json, field).flatMap((it, i) => {
      this.where = { kind, number: i + 1, name: isObject(it) && typeof it.name === 'string' && it.name.trim() ? it.name.trim() : undefined };
      if (isObject(it)) return [read(it)];
      this.wrong('object');
      return [];
    });
  }

  private name(it: Json): string {
    const name = this.text(it, 'name');
    if (!name) this.wrong('name', 'name');
    return name ?? '';
  }

  private text(it: Json, field: string): string | undefined {
    const value = it[field];
    if (value == null) return undefined;
    if (typeof value !== 'string') return this.wrong('missing', field);
    return value.trim() || undefined;
  }

  private dates(it: Json, needed: boolean): { start?: Day; end?: Day } {
    const start = this.date(it, 'start');
    const end = this.date(it, 'end');
    if (needed && it.start == null) this.wrong('date', 'start');
    if (needed && it.end == null) this.wrong('date', 'end');
    if (start !== undefined && end !== undefined && end < start) this.wrong('order');
    return { start, end };
  }

  private date(it: Json, field: string): Day | undefined {
    if (it[field] == null) return undefined;
    return dayFromCode(String(it[field])) ?? this.wrong('date', field);
  }

  private percent(it: Json, field: string): Percent | undefined {
    const value = it[field];
    if (value == null) return undefined;
    return typeof value === 'number' && value >= 0 && value <= 100 ? Math.round(value * 1000) : this.wrong('percent', field);
  }

  private whole(it: Json, field: string, min: number, max: number): number | undefined {
    const value = it[field];
    if (value == null) return undefined;
    return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : this.wrong(field === 'times_a_week' ? 'times' : 'number', field);
  }
}

/** The known exercise with the most similar name. */
function nearest(name: string): string {
  const text = name.toLowerCase();
  return Object.entries(EXERCISES)
    .map(([id, it]) => [id, distance(text, it.name.toLowerCase())] as const)
    .reduce((best, it) => (it[1] < best[1] ? it : best))[0];
}

/** How many letters must change to make [b] from [a]. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length];
}

/** Without these, a file can only update a project and not add it. */
export const isWhole = (it: FileProject): it is FileProject & Required<Pick<Project, 'start' | 'end' | 'finishedWhen'>> =>
  it.start !== undefined && it.end !== undefined && it.finishedWhen !== undefined;

/** An example that shows every part of the format. */
export const examplePlan = (today: Day): string => {
  const date = (after: number) => dayCode(today + after);
  return JSON.stringify(
    {
      format: 1,
      milestones: [{ name: 'New language', start: date(0), end: date(180), if_missed: 'Take the exam in the next season.' }],
      projects: [
        {
          name: 'French certificate',
          milestone: 'New language',
          start: date(0),
          end: date(120),
          finished_when: 'I pass the B1 exam',
          share: 100,
          tasks: [
            { title: 'Practice test 1', due: date(14), tier: 'must', contribution: 25, result: 'Score', standard: 60, if_reached: 50, about: 'Use the test on https://example.org, without a dictionary.', done_when: ['I finished in 60 minutes', 'I read every mistake again'] },
            { title: 'Read 5 short books', due: date(60), tier: 'could', contribution: 50 },
            { title: 'Learn 10 words', repeat: 'daily' },
            { title: 'Talk with a friend', times_a_week: 2 },
          ],
        },
        {
          type: 'gym',
          name: 'Gym',
          times_a_week: 3,
          days: [
            { name: 'Upper body', exercises: [{ name: 'Bench press', sets: 4, reps: 8 }, { name: 'Lat pulldown', sets: 4, reps: 10 }] },
            { name: 'Legs', exercises: [{ name: 'Squat', sets: 4, reps: 8 }, { name: 'Plank', sets: 3, seconds: 40 }] },
          ],
        },
      ],
    },
    null,
    2,
  );
};
