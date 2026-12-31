import { requireOptionalNativeModule } from 'expo';

/** What Android shows, and when, on the clock of the phone. */
export interface Notice {
  /** Such as "2027-05-05T06:30". */
  readonly at: string;
  /** A new one replaces an old one of the same kind. */
  readonly kind: string;
  readonly title: string;
  readonly text: string;
  readonly link: string;
}

interface RemindersModule {
  schedule(list: string, channelName: string): void;
  show(notice: string): void;
}

// expo-notifications brings Firebase and the internet permission, so this small module does the job. The iPhone has no part yet.
const native = requireOptionalNativeModule<RemindersModule>('Reminders');

/** Replaces everything that was waiting. */
export const schedule = (list: readonly Notice[], channelName: string) => native?.schedule(JSON.stringify(list), channelName);
export const showNow = (notice: Notice) => native?.show(JSON.stringify(notice));
