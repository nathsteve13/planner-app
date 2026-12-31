import type { SQLiteDatabase } from 'expo-sqlite';
import { createElement } from 'react';
// @ts-expect-error React DOM is only here for these pictures, so its types are not installed.
import { createRoot } from 'react-dom/client';
import { Store } from '../../src/data/store';
import { App } from '../../src/ui/app';
import { EVENING, saveGuide, saveGym, saveGymHistory, saveHabit, saveLanguageCourse, saveMilestones, saveNotes, saveTrip } from '../example';
import { showWidget } from './widget';

// The whole app in a browser, only to take pictures of it. The database runs in take.js, which starts this page.

function ask(call: string, sql: string, args: unknown[]) {
  const request = new XMLHttpRequest();
  request.open('POST', '/database', false);
  request.send(JSON.stringify({ call, sql, args: args.flat() }));
  return JSON.parse(request.responseText);
}

const database = {
  execSync: (sql: string) => ask('exec', sql, []),
  runSync: (sql: string, ...args: unknown[]) => ask('run', sql, args),
  getFirstSync: (sql: string, ...args: unknown[]) => ask('get', sql, args),
  getAllSync: (sql: string, ...args: unknown[]) => ask('all', sql, args),
  withTransactionSync: (action: () => void) => action(),
} as unknown as SQLiteDatabase;

const store = new Store(database, () => EVENING);
if (location.hash !== '#empty') saveHabit(store, saveLanguageCourse(store));
if (!location.hash) {
  saveTrip(store);
  saveGym(store);
  saveGymHistory(store);
  saveMilestones(store);
  saveNotes(store);
  saveGuide(store);
}
const root = document.getElementById('app')!;
if (location.hash.startsWith('#widget')) showWidget(root, store, location.hash);
else createRoot(root).render(createElement(App, { store }));
