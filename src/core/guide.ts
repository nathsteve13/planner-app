/** What a task explains: a text, and the boxes to tick before it is really finished. It is in the JSON details of the task. */
export interface Guide {
  readonly about: string;
  readonly steps: readonly Step[];
}
export interface Step {
  readonly text: string;
  readonly done: boolean;
}

const NONE: Guide = { about: '', steps: [] };

/** Anything strange gives an empty guide. The details of a gym session have no guide either. */
export function readGuide(details: string | null): Guide {
  if (details === null) return NONE;
  try {
    const { guide } = JSON.parse(details) as { guide?: { about?: unknown; steps?: unknown } };
    const steps = Array.isArray(guide?.steps) ? (guide.steps as Partial<Step>[]) : [];
    return {
      about: typeof guide?.about === 'string' ? guide.about : '',
      steps: steps.flatMap((it) => (typeof it?.text === 'string' && it.text ? [{ text: it.text, done: it.done === true }] : [])),
    };
  } catch {
    return NONE;
  }
}

export const writeGuide = (guide: Guide): string | null => (guide.about || guide.steps.length > 0 ? JSON.stringify({ guide }) : null);

/** New texts. A box with the same text as before stays ticked. */
export const newGuide = (about: string, steps: readonly string[], old: Guide = NONE): Guide => ({
  about: about.trim(),
  steps: steps.flatMap((it) => {
    const text = it.trim();
    return text ? [{ text, done: old.steps.some((one) => one.done && one.text === text) }] : [];
  }),
});

export interface TextPart {
  readonly text: string;
  readonly link?: string;
}

/** Finds links such as [Pro Git](https://git-scm.com) and plain https addresses. Other kinds of addresses stay text. */
export function linksIn(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let from = 0;
  for (const it of text.matchAll(/\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)|https:\/\/[^\s)]*[^\s).,;:!?]/g)) {
    if (it.index > from) parts.push({ text: text.slice(from, it.index) });
    parts.push({ text: it[1] ?? it[0], link: it[2] ?? it[0] });
    from = it.index + it[0].length;
  }
  if (from < text.length) parts.push({ text: text.slice(from) });
  return parts;
}
