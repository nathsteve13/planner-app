/** A calendar day without a time, as the number of days since 1 January 1970. Adding days is just +. */
export type Day = number;

/** Monday is 0 and Sunday is 6. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const WEEK: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];

/** A day ends at 03:00, so a task finished at 00:30 still counts for the day before. */
export const DAY_ENDS_AT_HOUR = 3;

const DAY_MS = 86_400_000;

/** [month] starts at 1. */
export const dayOf = (year: number, month: number, date: number): Day => Date.UTC(year, month - 1, date) / DAY_MS;

/** The day that the user is planning at the time [now], on the clock of the phone. */
export function planningDay(now: Date): Day {
  const day = dayOf(now.getFullYear(), now.getMonth() + 1, now.getDate());
  return now.getHours() < DAY_ENDS_AT_HOUR ? day - 1 : day;
}

export function parts(day: Day) {
  const date = new Date(day * DAY_MS);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, date: date.getUTCDate() };
}

/** Such as "2027-05-05", for files. */
export const dayCode = (day: Day): string => {
  const { year, month, date } = parts(day);
  return `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
};

/** Undefined when the text is not a real date from 1970 on. */
export function dayFromCode(text: string): Day | undefined {
  const [, year, month, date] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(text) ?? [];
  const day = dayOf(Number(year), Number(month), Number(date));
  return day >= 0 && dayCode(day) === text ? day : undefined;
}

/** 1 January 1970 was a Thursday. */
export const weekday = (day: Day): Weekday => ((((day + 3) % 7) + 7) % 7) as Weekday;

/** The Monday of the week of [day]. */
export const weekStart = (day: Day): Day => day - weekday(day);

/** The first day of each month from [from] to [to], and of the month after it. */
export function monthStarts(from: Day, to: Day): Day[] {
  const { year, month } = parts(from);
  const starts = [dayOf(year, month, 1)];
  while (starts[starts.length - 1] <= to) starts.push(dayOf(year, month + starts.length, 1));
  return starts;
}

/** How many of the [repeat] days are in the period, with both ends. */
export function countDays(repeat: readonly Weekday[], from: Day, to: Day): number {
  if (to < from) return 0;
  const length = to - from + 1;
  let count = Math.floor(length / 7) * repeat.length;
  for (let i = 0; i < length % 7; i++) if (repeat.includes(weekday(from + i))) count++;
  return count;
}
