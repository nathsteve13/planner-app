import { createContext, use } from 'react';
import type { Data, Store } from '../data/store';
import type { Navigator } from './navigation';
import type { Sheet } from './sheets';

/** The ways to change something or go somewhere. */
export interface Desk {
  readonly store: Store;
  readonly navigator: Navigator;
  open: (sheet: Sheet) => void;
  close: () => void;
  /** Shows a message for a few seconds, with Undo if there is something to undo, or another [button]. */
  say: (text: string, undo?: () => void, button?: string) => void;
  /** Opens the gym session, and starts the next workout when there is none. */
  startGym: () => void;
  /** Finishes a task, and asks for the result first when it has a standard. */
  finish: (taskId: number) => void;
}

const missing = null as never;

export const DeskContext = createContext<Desk>(missing);
export const useDesk = () => use(DeskContext);

/** What the screens show. A screen that is leaving keeps its old data. */
export const DataContext = createContext<Data>(missing);
export const useData = () => use(DataContext);
