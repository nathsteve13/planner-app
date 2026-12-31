import { linksIn, newGuide, readGuide, writeGuide } from './guide';

test('a box with the same text stays ticked', () => {
  const old = { about: 'Read', steps: [{ text: 'I can explain it', done: true }, { text: 'I built it', done: true }] };
  expect(newGuide(' Read more ', ['I can explain it', '', 'I built it twice'], old)).toEqual({
    about: 'Read more',
    steps: [{ text: 'I can explain it', done: true }, { text: 'I built it twice', done: false }],
  });
  expect(readGuide(writeGuide(old))).toEqual(old);
});

test('strange details give an empty guide', () => {
  for (const it of [null, 'x', 'null', '[]', '{"guide":{"steps":[1,null]}}', '{"exercises":[]}']) expect(readGuide(it)).toEqual({ about: '', steps: [] });
  expect(writeGuide(newGuide(' ', ['']))).toBeNull();
});

test('links', () => {
  expect(linksIn('Read [the book](https://a.org/b), or https://c.org.')).toEqual([
    { text: 'Read ' },
    { text: 'the book', link: 'https://a.org/b' },
    { text: ', or ' },
    { text: 'https://c.org', link: 'https://c.org' },
    { text: '.' },
  ]);
  expect(linksIn('[x](file:///a)')).toEqual([{ text: '[x](file:///a)' }]);
});
