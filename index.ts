import { registerRootComponent } from 'expo';
import { openDatabaseSync } from 'expo-sqlite';
import { createElement } from 'react';
import { Store } from './src/data/store';
import { App } from './src/ui/app';

const store = new Store(openDatabaseSync('planner.db'));

registerRootComponent(() => createElement(App, { store }));
