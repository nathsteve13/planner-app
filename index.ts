import { registerRootComponent } from 'expo';
import { openDatabaseSync } from 'expo-sqlite';
import { createElement } from 'react';
import { Store } from './src/data/store';
import { connectReminders } from './src/reminders/notices';
import { App } from './src/ui/app';
import { reportOf } from './src/ui/crash';
import { connectWidgets } from './src/widget/home-screen';

const store = new Store(openDatabaseSync('planner.db'));

// A mistake outside a screen closes the app. The report is still there the next time.
const before = ErrorUtils.getGlobalHandler();
ErrorUtils.setGlobalHandler((error, isFatal) => {
  try {
    if (isFatal) store.keepReport(reportOf(error));
  } finally {
    before(error, isFatal);
  }
});

connectWidgets(store);
connectReminders(store);
registerRootComponent(() => createElement(App, { store }));
