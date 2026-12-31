import { type Day, weekday } from './day';
import { isLate, isWeekly, type Plan } from './plan';

export const REMINDERS = ['morning', 'evening', 'support'] as const;
export type ReminderName = (typeof REMINDERS)[number];

export interface Reminder {
  readonly on: boolean;
  /** Minutes after midnight, from 03:00 on. */
  readonly at: number;
}
export type Reminders = Readonly<Record<ReminderName, Reminder>>;

export const EARLIEST = 3 * 60;
export const LATEST = 24 * 60 - 1;
export const QUIET: Reminders = {
  morning: { on: false, at: 6 * 60 + 30 },
  evening: { on: false, at: 20 * 60 + 30 },
  support: { on: false, at: 18 * 60 },
};

/** They stop after two weeks without opening the app, so nobody is asked forever. */
export const REMINDER_DAYS = 14;
const DAYS_WITHOUT_BACKUP = 14;

export type Reason =
  /** The open tasks of that day. None means that nothing is picked. */
  | { readonly about: 'planDay'; readonly tasks: readonly string[] }
  | { readonly about: 'review' | 'backup' }
  | { readonly about: 'pickTomorrow'; readonly left: number }
  | { readonly about: 'left'; readonly left: number }
  | { readonly about: 'late'; readonly projects: readonly string[] };

export interface ComingReminder {
  readonly name: ReminderName;
  readonly day: Day;
  readonly at: number;
  readonly reason: Reason;
}

interface Known {
  readonly plan: Plan;
  readonly day: Day;
  readonly lastBackup: Day | null;
  readonly reminders: Reminders;
}

/** Every reminder of the next two weeks, as far as the plan is known now. [minute] is the time on [day]. */
export function comingReminders(known: Known, minute: number): ComingReminder[] {
  const list: ComingReminder[] = [];
  for (let day = known.day; day < known.day + REMINDER_DAYS; day++) {
    for (const name of REMINDERS) {
      const { on, at } = known.reminders[name];
      if (!on || (day === known.day && at <= minute)) continue;
      const reason = reasons[name](known, day);
      if (reason) list.push({ name, day, at, reason });
    }
  }
  return list;
}

const reasons: Record<ReminderName, (known: Known, day: Day) => Reason | null> = {
  // The user asked for this one, so it comes every day, except when that day is already finished.
  morning: ({ plan }, day) => {
    const today = plan.today(day);
    const open = today.filter((it) => !plan.doneRow(it, day));
    return plan.projects.length === 0 || (today.length > 0 && open.length === 0) ? null : { about: 'planDay', tasks: open.map((it) => it.title) };
  },
  evening: ({ plan }, day) => {
    const left = plan.today(day).filter((it) => !plan.doneRow(it, day)).length;
    const picked = plan.toPick(day + 1).some((it) => it.pickedFor === day + 1);
    if (!picked && canPick(plan, day + 1)) return { about: 'pickTomorrow', left };
    return left > 0 ? { about: 'left', left } : null;
  },
  // One thing for each day, so there is never more than one a day, and a late project does not ask every day.
  support: ({ plan, lastBackup }, day) => {
    const late = plan.projects.filter((it) => isLate(it, day));
    if (weekday(day) === 0 && late.length > 0) return { about: 'late', projects: late.map((it) => it.name) };
    if (weekday(day) === 6 && plan.projects.length > 0) return { about: 'review' };
    const hasWork = plan.finishedRows.length > 0;
    if (weekday(day) === 5 && hasWork && (lastBackup === null || day - lastBackup >= DAYS_WITHOUT_BACKUP)) return { about: 'backup' };
    return null;
  },
};

/** A weekly habit alone is no reason to ask, because skipping it is fine. */
const canPick = (plan: Plan, day: Day) => plan.toPick(day).some((it) => !isWeekly(it) && !plan.isForLater(it, day));

/** Reads "7", "7:30" or "19.30" as minutes. Null when it is no time. */
export function readTime(text: string): number | null {
  const [, hour, minute = '0'] = /^\s*(\d{1,2})(?:[:.,](\d{2}))?\s*$/.exec(text) ?? [];
  const at = Number(hour) * 60 + Number(minute);
  return Number(hour) < 24 && Number(minute) < 60 ? at : null;
}

/** Such as 06:30. */
export const timeText = (at: number) => `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`;

/** The saved choices. Anything strange gives the normal value. */
export function readReminders(text: string | null): Reminders {
  try {
    const saved = JSON.parse(text ?? '{}') as Partial<Record<ReminderName, Partial<Reminder>>>;
    const read = (name: ReminderName): Reminder => {
      const at = saved[name]?.at;
      return { on: saved[name]?.on === true, at: Number.isInteger(at) && at! >= EARLIEST && at! <= LATEST ? at! : QUIET[name].at };
    };
    return { morning: read('morning'), evening: read('evening'), support: read('support') };
  } catch {
    return QUIET;
  }
}
