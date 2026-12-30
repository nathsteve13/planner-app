import { dayOf, monthStarts, parts, planningDay, weekday } from './day';

const dayAt = (hour: number, minute: number) => planningDay(new Date(2027, 4, 6, hour, minute));

test('just before three in the morning is still yesterday', () => {
  expect(dayAt(0, 30)).toBe(dayOf(2027, 5, 5));
  expect(dayAt(2, 59)).toBe(dayOf(2027, 5, 5));
});

test('a new day starts at three', () => {
  expect(dayAt(3, 0)).toBe(dayOf(2027, 5, 6));
  expect(dayAt(23, 59)).toBe(dayOf(2027, 5, 6));
});

test('the first night of a year belongs to the old year', () => {
  expect(planningDay(new Date(2027, 0, 1, 1, 0))).toBe(dayOf(2026, 12, 31));
});

test('the week starts on Monday', () => {
  expect(weekday(dayOf(2027, 5, 3))).toBe(0);
  expect(weekday(dayOf(2027, 5, 9))).toBe(6);
  expect(parts(dayOf(2028, 2, 29))).toEqual({ year: 2028, month: 2, date: 29 });
});

test('the time line starts with a month and ends after the last one', () => {
  expect(monthStarts(dayOf(2027, 11, 20), dayOf(2028, 1, 5))).toEqual([dayOf(2027, 11, 1), dayOf(2027, 12, 1), dayOf(2028, 1, 1), dayOf(2028, 2, 1)]);
});
