import { registerRootComponent } from 'expo';
import { openDatabaseSync } from 'expo-sqlite';
import { createElement } from 'react';
import { Store } from './src/data/store';
import { App } from './src/ui/app';
import { connectWidgets } from './src/widget/home-screen';

const store = new Store(openDatabaseSync('planner.db'));

connectWidgets(store);
registerRootComponent(() => createElement(App, { store }));
