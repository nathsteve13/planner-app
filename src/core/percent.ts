/** A part of a project, saved as a whole number so that adding never loses anything: 1,000 is 1%. */
export type Percent = number;

export const FULL: Percent = 100_000;

export const total = (parts: Percent[]): Percent => parts.reduce((sum, part) => sum + part, 0);

/** Such as "25" or "12.5", without the % sign. */
export const percentText = (percent: Percent): string => plainNumber(percent / 1000);

/** Null when the text is not a number from 0 to 100. */
export function parsePercent(text: string): Percent | null {
  const value = parseNumber(text);
  return value !== null && value >= 0 && value <= 100 ? Math.round(value * 1000) : null;
}

/** Reads "8.5" and also "8,5", because many keyboards have only a comma. */
export function parseNumber(text: string): number | null {
  const plain = text.trim().replace(',', '.');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(plain) ? Number(plain) : null;
}

/** At most one decimal, and no ".0". A half is rounded up, so 18.75 is "18.8". */
export const plainNumber = (value: number): string =>
  String((Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * 10)) / 10 || 0);
