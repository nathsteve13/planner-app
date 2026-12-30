import { type Day, weekStart } from './day';
import type { Gym } from './gym';
import type { Percent } from './percent';
import { isOpen, type Plan, type Project } from './plan';

/** One line about what to do better. */
export interface Note {
  readonly id: number;
  readonly day: Day;
  readonly category: string;
  readonly projectId: number | null;
  readonly text: string;
  /** False is still a problem. */
  readonly improved: boolean;
  /** The task that the user made of it. */
  readonly taskId: number | null;
}

export const newNote = (it: Pick<Note, 'day' | 'category' | 'text'> & Partial<Note>): Note => ({
  id: 0,
  projectId: null,
  improved: false,
  taskId: null,
  ...it,
});

/** The first categories. The user can add more. */
export const CATEGORIES: readonly string[] = ['Work', 'English', 'Study', 'Gym', 'Myself'];

const simple = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Every word of [text] must be in the note, in any order. The newest is first. */
export function findNotes(notes: readonly Note[], text: string, category: string | null): Note[] {
  const words = simple(text).split(/\s+/).filter(Boolean);
  return notes
    .filter((it) => (category === null || it.category === category) && words.every((one) => simple(it.text).includes(one)))
    .sort((a, b) => b.day - a.day || b.id - a.id);
}

/** Splits [text] around the found words, so the screen can mark them. */
export function markFound(text: string, search: string): { text: string; found: boolean }[] {
  const words = simple(search).split(/\s+/).filter(Boolean);
  // Letters with accents become longer in the simple text, so then nothing is marked.
  if (words.length === 0 || simple(text).length !== text.length) return [{ text, found: false }];
  const marks = Array.from(text, () => false);
  if (marks.length !== text.length) return [{ text, found: false }];
  for (const word of words) for (let at = simple(text).indexOf(word); at >= 0; at = simple(text).indexOf(word, at + 1)) marks.fill(true, at, at + word.length);
  const pieces: { text: string; found: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = pieces.at(-1);
    if (last && last.found === marks[i]) last.text += text[i];
    else pieces.push({ text: text[i], found: marks[i] });
  }
  return pieces;
}

export interface Review {
  readonly finished: number;
  readonly sessions: number;
  readonly notes: number;
  /** The projects that moved, with their percent of this week. */
  readonly projects: readonly { project: Project; earned: Percent }[];
  /** Notes of this week and the one before that are still a problem. */
  readonly problems: readonly Note[];
}

/** This week from Monday. On a Monday it is the week that just ended. */
export function reviewOf(plan: Plan, gym: Gym | null, notes: readonly Note[], today: Day): Review {
  const start = weekStart(today) === today ? today - 7 : weekStart(today);
  const inWeek = (day: Day | null) => day !== null && day >= start && day < start + 7;
  const rows = plan.finishedRows.filter((it) => inWeek(it.doneOn));
  const projects = plan.projects
    .filter((it) => isOpen(it) || inWeek(it.confirmedOn))
    .map((project) => ({ project, earned: rows.reduce((sum, it) => sum + (it.projectId === project.id ? (it.earned ?? 0) : 0), 0) }))
    .filter((it) => it.earned > 0)
    .sort((a, b) => b.earned - a.earned);
  return {
    finished: rows.length,
    sessions: gym ? plan.habitRows(gym.habit.id).filter((it) => inWeek(it.doneOn)).length : 0,
    notes: notes.filter((it) => inWeek(it.day)).length,
    projects,
    problems: notes.filter((it) => !it.improved && it.day >= start - 7 && it.day <= today).sort((a, b) => b.day - a.day),
  };
}
