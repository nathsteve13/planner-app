import { PermissionsAndroid, Platform } from 'react-native';
import { type Notice, schedule, showNow } from '../../modules/reminders';
import { dayCode } from '../core/day';
import { type ComingReminder, comingReminders, type Reason, timeText } from '../core/reminders';
import type { Store } from '../data/store';
import { reminderText, words } from '../ui/words';

const LINKS: Record<Reason['about'], string> = {
  tasks: 'today',
  left: 'today',
  pickToday: 'pick/today',
  pickTomorrow: 'pick/tomorrow',
  late: 'milestones',
  review: 'review',
  backup: 'backup',
};

const noticeOf = ({ name, day, at, reason }: ComingReminder): Notice => {
  const [title, text] = reminderText(reason);
  return { at: `${dayCode(day)}T${timeText(at)}`, kind: name, title, text, link: `planner://${LINKS[reason.about]}` };
};

/** Gives Android the reminders of the next two weeks after every change. Android shows them without the app. */
export function connectReminders(store: Store, now: () => Date = () => new Date()) {
  const plan = () => schedule(comingReminders(store.data, minuteOf(now())).map(noticeOf), words.reminders);
  store.subscribe(plan);
  plan();
}

/** After midnight the day of yesterday still goes on until 03:00. */
const minuteOf = (now: Date) => (now.getHours() < 3 ? 24 * 60 : 0) + now.getHours() * 60 + now.getMinutes();

export const showExample = () =>
  showNow({ at: '', kind: 'example', title: words.reminderExample, text: words.reminderExampleText, link: 'planner://today' });

/** Android 13 and newer ask the user first. False means no. */
export async function mayRemind(): Promise<boolean> {
  if (Platform.OS !== 'android' || Platform.Version < 33) return true;
  return (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS)) === PermissionsAndroid.RESULTS.GRANTED;
}
