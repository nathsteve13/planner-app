import type { Day } from './day';
import type { RoutineDay } from './gym';
import { isHabit, isWeekly, type Plan, type Task } from './plan';

/** 0 is not in the mood, 1 is normal, and 2 is super. It lasts for one day. */
export const MOODS = [0, 1, 2] as const;
export type Mood = (typeof MOODS)[number];

export interface MoodDay {
  /** What to do today. */
  readonly now: readonly Task[];
  /** Picked tasks that can wait when the user is not in the mood. */
  readonly later: readonly Task[];
  /** Up to 2 more tasks from the list, on a super day. */
  readonly extra: readonly Task[];
}

export function moodDay(plan: Plan, day: Day, mood: Mood): MoodDay {
  const today = plan.today(day);
  if (mood === 0) {
    // What is finished stays there, so the day never looks emptier than it was.
    const small = (it: Task) => isHabit(it) || plan.doneRow(it, day) !== undefined;
    return { now: today.filter(small), later: today.filter((it) => !small(it)), extra: [] };
  }
  const more = (it: Task) => !isWeekly(it) && it.pickedFor !== day && !plan.isForLater(it, day);
  return { now: today, later: [], extra: mood === 2 ? plan.toPick(day).filter(more).slice(0, 2) : [] };
}

/** A gym session for a bad day: the first 2 exercises, with at most 2 sets each. */
export const shortWorkout = (it: RoutineDay): RoutineDay => ({
  ...it,
  exercises: it.exercises.slice(0, 2).map((one) => ({ ...one, sets: Math.min(2, one.sets) })),
});
