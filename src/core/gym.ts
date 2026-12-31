import { type Day, weekStart } from './day';
import { type Exercise, EXERCISES, type Muscle, MUSCLES } from './exercises';
import { hasDays, isDone, isHabit, isOpen, type Plan, type Project, type Task } from './plan';

/** Everything here is in the JSON details of the gym project and of its finished days, so the database knows nothing of it. */

/** Quarter kilos, so 47.5 kg is the whole number 190. */
export type Weight = number;
export const KG = 4;
export const MAX_WEIGHT = 1000 * KG;
export const MAX_REPS = 999;

/** One set: the weight, and the repetitions or seconds. */
export type WorkSet = readonly [weight: Weight, reps: number];

export interface PlannedExercise {
  readonly id: string;
  readonly sets: number;
  readonly reps: number;
}

export interface RoutineDay {
  readonly name: string;
  readonly exercises: readonly PlannedExercise[];
}

/** The details of the gym project. */
export interface Routine {
  /** The task that is finished by a session. */
  readonly habitId: number;
  readonly days: readonly RoutineDay[];
  /** Exercises that the user added. */
  readonly own: Readonly<Record<string, Exercise>>;
}

/** One finished day in the gym. */
export interface Session {
  readonly rowId: number;
  readonly day: Day;
  readonly name: string;
  readonly sets: Readonly<Record<string, readonly WorkSet[]>>;
}

/** A session that the user is doing now, or an old one that is being changed. It is saved after every tap. */
export interface OpenSession {
  /** 0 is a new session. */
  readonly rowId: number;
  readonly day: Day;
  readonly name: string;
  readonly exercises: readonly OpenExercise[];
}

export interface OpenExercise {
  readonly id: string;
  readonly sets: readonly OpenSet[];
}

export interface OpenSet {
  readonly weight: Weight;
  readonly reps: number;
  readonly done: boolean;
}

// Reading and writing JSON. The file can come from anywhere, so every value is checked.

const VERSION = 1;

class BadDetails extends Error {}
const fail = (): never => {
  throw new BadDetails();
};
const isRecord = (it: unknown): it is Record<string, unknown> => typeof it === 'object' && it !== null && !Array.isArray(it);
const record = (it: unknown) => (isRecord(it) ? it : fail());
const list = (it: unknown): unknown[] => (Array.isArray(it) ? it : fail());
const words = (it: unknown) => (typeof it === 'string' ? it : fail());
const whole = (it: unknown, min: number, max: number) => (typeof it === 'number' && Number.isInteger(it) && it >= min && it <= max ? it : fail());
const muscle = (it: unknown) => MUSCLES.find((one) => one === it) ?? fail();

function details(text: string | null): Record<string, unknown> {
  const it = record(JSON.parse(text ?? 'null'));
  return it.v === VERSION ? it : fail();
}

/** Null when the details are missing or broken. */
function safely<T>(read: () => T): T | null {
  try {
    return read();
  } catch {
    return null;
  }
}

export const readRoutine = (text: string | null): Routine | null =>
  safely(() => {
    const it = details(text);
    return {
      habitId: whole(it.habit, 1, Number.MAX_SAFE_INTEGER),
      days: list(it.days).map((value) => {
        const day = record(value);
        return {
          name: words(day.name),
          exercises: list(day.exercises).map((one) => {
            const { id, sets, reps } = record(one);
            return { id: words(id), sets: whole(sets, 1, 20), reps: whole(reps, 1, MAX_REPS) };
          }),
        };
      }),
      own: Object.fromEntries(
        Object.entries(record(it.own ?? {})).map(([id, value]) => {
          const { name, main, helping, sec } = record(value);
          return [id, ownExercise(words(name), list(main).map(muscle), list(helping).map(muscle), sec === true ? 'sec' : 'reps')];
        }),
      ),
    };
  });

export const writeRoutine = ({ habitId, days, own }: Routine): string =>
  JSON.stringify({
    v: VERSION,
    habit: habitId,
    days,
    own: Object.fromEntries(Object.entries(own).map(([id, { name, main, helping, unit }]) => [id, { name, main, helping, sec: unit === 'sec' }])),
  });

export const ownExercise = (name: string, main: readonly Muscle[], helping: readonly Muscle[], unit: Exercise['unit']): Exercise => ({
  name,
  main,
  helping,
  weight: 0,
  unit,
  steps: [],
});

/** A free ID for one more exercise of the user. */
export function nextOwnId(own: Routine['own']): string {
  let number = Object.keys(own).length + 1;
  while (own[`own-${number}`]) number++;
  return `own-${number}`;
}

const readSession = (row: Task, text: string | null): Session | null =>
  safely(() => {
    const it = details(text);
    const sets = Object.entries(record(it.sets)).map(([id, value]) => [
      id,
      list(value).map((one): WorkSet => {
        const [weight, reps] = list(one);
        return [whole(weight, 0, MAX_WEIGHT), whole(reps, 1, MAX_REPS)];
      }),
    ]);
    return { rowId: row.id, day: row.doneOn ?? fail(), name: words(it.name), sets: Object.fromEntries(sets) };
  });

export const writeSession = ({ name, exercises }: OpenSession): string =>
  JSON.stringify({
    v: VERSION,
    name,
    sets: Object.fromEntries(
      exercises.map(({ id, sets }) => [id, sets.filter((it) => it.done).map((it) => [it.weight, it.reps])] as const).filter(([, sets]) => sets.length > 0),
    ),
  });

export const readOpenSession = (text: string | null): OpenSession | null =>
  safely(() => {
    const it = details(text);
    return {
      rowId: whole(it.rowId, 0, Number.MAX_SAFE_INTEGER),
      day: whole(it.day, 0, 100_000),
      name: words(it.name),
      exercises: list(it.exercises).map((value) => {
        const { id, sets } = record(value);
        return {
          id: words(id),
          sets: list(sets).map((one) => {
            const { weight, reps, done } = record(one);
            return { weight: whole(weight, 0, MAX_WEIGHT), reps: whole(reps, 1, MAX_REPS), done: done === true };
          }),
        };
      }),
    };
  });

export const writeOpenSession = (it: OpenSession): string => JSON.stringify({ v: VERSION, ...it });

// Points and levels

export const MAX_WEEK = 15;
export const NEW_BEST = 2;

/** The points where [level] begins: 0, 4, 12, 24 and so on. */
export const pointsForLevel = (level: number): number => 2 * level * (level - 1);

export function muscleLevel(points: number): number {
  let level = 1;
  while (pointsForLevel(level + 1) <= points) level++;
  return level;
}

/** A higher weight is better, and with the same weight more repetitions are better. */
export const isBetter = (a: WorkSet, b: WorkSet) => a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
export const bestOf = (sets: readonly WorkSet[]): WorkSet | undefined =>
  sets.reduce<WorkSet | undefined>((best, it) => (!best || isBetter(it, best) ? it : best), undefined);

export interface Growth {
  readonly points: number;
  readonly before: number;
  readonly after: number;
}

export interface Result {
  readonly session: Session;
  readonly growth: Partial<Record<Muscle, Growth>>;
  /** The exercises with a new best set. The first time is never one, because there is nothing to beat. */
  readonly records: readonly string[];
}

/** The gym of the user: the routine, every session, and what they gave to each muscle. All of it is calculated. */
export class Gym {
  /** The newest first. */
  readonly results: readonly Result[];
  readonly points: Readonly<Record<Muscle, number>>;
  /** Finished gym days without any sets, such as from the widget or an older version. The newest first. */
  readonly emptyDays: readonly Task[];

  private readonly best = new Map<string, WorkSet>();
  private readonly weeks = new Map<Day, Partial<Record<Muscle, number>>>();

  constructor(
    readonly project: Project,
    readonly habit: Task,
    readonly routine: Routine,
    rows: readonly Task[],
  ) {
    const points = Object.fromEntries(MUSCLES.map((it) => [it, 0])) as Record<Muscle, number>;
    const byDay = [...rows].sort((a, b) => (a.doneOn ?? 0) - (b.doneOn ?? 0));
    const read = byDay.map((row) => [row, readSession(row, row.details)] as const);
    this.emptyDays = read.flatMap(([row, session]) => (session ? [] : [row])).reverse();
    const results = read.flatMap(([, session]) => (session ? [this.add(session, points)] : []));
    this.results = results.reverse();
    this.points = points;
  }

  private add(session: Session, points: Record<Muscle, number>): Result {
    const start = weekStart(session.day);
    const week = this.weeks.get(start) ?? {};
    this.weeks.set(start, week);
    const earned: Partial<Record<Muscle, number>> = {};
    const give = (muscles: readonly Muscle[], amount: number) => muscles.forEach((it) => (earned[it] = (earned[it] ?? 0) + amount));
    const records: string[] = [];
    for (const [id, sets] of Object.entries(session.sets)) {
      const exercise = this.exercise(id);
      give(exercise.main, sets.length);
      give(exercise.helping, sets.length / 2);
      const old = this.best.get(id);
      const best = bestOf(sets);
      if (!best || (old && !isBetter(best, old))) continue;
      this.best.set(id, best);
      if (!old) continue;
      records.push(id);
      give(exercise.main, NEW_BEST);
    }
    const growth: Partial<Record<Muscle, Growth>> = {};
    for (const it of MUSCLES) {
      const gain = Math.min(earned[it] ?? 0, MAX_WEEK - (week[it] ?? 0));
      if (gain <= 0) continue;
      const before = muscleLevel(points[it]);
      week[it] = (week[it] ?? 0) + gain;
      points[it] += gain;
      growth[it] = { points: gain, before, after: muscleLevel(points[it]) };
    }
    return { session, growth, records };
  }

  exercise = (id: string): Exercise => exerciseOf(this.routine, id);
  level = (it: Muscle): number => muscleLevel(this.points[it]);
  bestSet = (id: string): WorkSet | undefined => this.best.get(id);
  result = (rowId: number): Result | undefined => this.results.find((it) => it.session.rowId === rowId);

  /** Every session with this exercise, the newest first. */
  historyOf = (id: string): Session[] => this.results.map((it) => it.session).filter((it) => it.sets[id]);

  /** The points of one muscle in each of the last [count] weeks, the oldest first. */
  weeksOf(it: Muscle, day: Day, count: number): number[] {
    const now = weekStart(day);
    return Array.from({ length: count }, (_, i) => this.weeks.get(now - 7 * (count - 1 - i))?.[it] ?? 0);
  }

  /** The muscle with the lowest level. */
  weakest = (): Muscle => MUSCLES.reduce((low, it) => (this.points[it] < this.points[low] ? it : low));

  /** The workout after the last one, in the order of the routine. Days without gym change nothing. */
  nextDay(): RoutineDay | undefined {
    const { days } = this.routine;
    for (const { session } of this.results) {
      const at = days.findIndex((it) => it.name === session.name);
      if (at >= 0) return days[(at + 1) % days.length];
    }
    return days[0];
  }

  /** The sets to show for an exercise: the numbers of last time, or a light start. */
  suggest(id: string, sets = 3, reps?: number): OpenSet[] {
    const last = this.historyOf(id)[0]?.sets[id];
    const { weight, unit } = this.exercise(id);
    return Array.from({ length: sets }, (_, i): OpenSet => {
      const old = last?.[Math.min(i, last.length - 1)];
      return { weight: old?.[0] ?? weight * KG, reps: old?.[1] ?? reps ?? (unit === 'sec' ? 30 : 10), done: false };
    });
  }

  /** A new session with the exercises of [day]. Without a day it is empty, and the user chooses. */
  start(day: Day, workout?: RoutineDay, name = workout?.name ?? ''): OpenSession {
    const exercises = (workout?.exercises ?? []).map((it) => ({ id: it.id, sets: this.suggest(it.id, it.sets, it.reps) }));
    return { rowId: 0, day, name, exercises };
  }

  /** An old session, ready to be changed. */
  change(rowId: number): OpenSession | undefined {
    const session = this.result(rowId)?.session;
    if (session) {
      const exercises = Object.entries(session.sets).map(([id, sets]) => ({ id, sets: sets.map(([weight, reps]) => ({ weight, reps, done: true })) }));
      return { rowId, day: session.day, name: session.name, exercises };
    }
    const row = this.emptyDays.find((it) => it.id === rowId);
    return row && { rowId, day: row.doneOn ?? 0, name: '', exercises: [] };
  }
}

const unknown = ownExercise('?', [], [], 'reps');
export const exerciseOf = (routine: Pick<Routine, 'own'>, id: string): Exercise =>
  (EXERCISES as Record<string, Exercise>)[id] ?? routine.own[id] ?? unknown;

/** The first gym project with a routine, or null. */
export function gymOf(plan: Plan): Gym | null {
  for (const project of plan.projects) {
    if (project.type !== 'gym') continue;
    const routine = readRoutine(project.details);
    const habit = routine && plan.task(routine.habitId);
    if (habit) return new Gym(project, habit, routine, plan.habitRows(habit.id));
  }
  return null;
}

/** The habits that can become the gym, such as "Gym, 3 times a week". The best guess is first. */
export const gymChoices = (plan: Plan): Task[] =>
  plan.projects
    .filter(isOpen)
    .flatMap((it) => plan.tasks(it.id))
    .filter((it) => isHabit(it) && !isDone(it))
    .sort((a, b) => +looksLikeGym(plan, b) - +looksLikeGym(plan, a) || +hasDays(a) - +hasDays(b))
    .slice(0, 5);

export const looksLikeGym = (plan: Plan, it: Task) => /gym|workout|training|fitness/i.test(`${it.title} ${plan.project(it.projectId)?.name}`);

// A session in progress

export const startedExercises = (session: OpenSession) => session.exercises.filter((it) => it.sets.some((set) => set.done)).length;
/** At least 2 exercises finish a session, or 1 when it has only one. */
export const canFinish = (session: OpenSession) => startedExercises(session) >= Math.min(2, Math.max(1, session.exercises.length));

export const changeExercise = (session: OpenSession, id: string, change: (sets: readonly OpenSet[]) => readonly OpenSet[]): OpenSession => ({
  ...session,
  exercises: session.exercises.map((it) => (it.id === id ? { ...it, sets: change(it.sets) } : it)),
});

/** Three days for the whole body, for a user who has no routine yet. */
export const EXAMPLE_DAYS: readonly RoutineDay[] = (
  [
    ['Day A', [['bench', 4, 8], ['row', 4, 8], ['press', 3, 10], ['push', 3, 12]]],
    ['Day B', [['squat', 4, 8], ['rdl', 3, 10], ['lunge', 3, 10], ['calf', 3, 15]]],
    ['Day C', [['pulldown', 4, 10], ['pushup', 3, 12], ['curl', 3, 12], ['plank', 3, 40]]],
  ] as const
).map(([name, exercises]) => ({ name, exercises: exercises.map(([id, sets, reps]) => ({ id, sets, reps })) }));
