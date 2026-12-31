import { Directory, File } from 'expo-file-system';
import { type Day, dayCode } from '../core/day';
import { type ReadBackup, readBackup } from './backup';

/** The user chooses a folder on the phone, and the app saves the file there. Null means that the user went back. */
export async function saveBackup(text: string, day: Day): Promise<boolean | null> {
  let folder: Directory;
  try {
    folder = await Directory.pickDirectoryAsync();
  } catch {
    return null;
  }
  try {
    const file = folder.createFile(`planner-${dayCode(day)}.json`, 'application/json');
    await file.write(text);
    // Reading it again finds a full or broken memory card.
    return (await file.text()) === text;
  } catch {
    return false;
  }
}

/** Ten years of heavy use is far below this. It stops a wrong file from filling the memory. */
const MAX_BYTES = 40_000_000;

/** The text of a file that the user chooses. Undefined means that the user went back, and null that it can't be read. */
export async function openText(): Promise<string | null | undefined> {
  const { result: file, canceled } = await File.pickFileAsync();
  if (canceled) return undefined;
  try {
    return file.size > MAX_BYTES ? null : await file.text();
  } catch {
    return null;
  }
}

/** Null means that the user went back. */
export async function openBackup(): Promise<ReadBackup | null> {
  const text = await openText();
  if (text === undefined) return null;
  return text === null ? { problem: 'bad' } : readBackup(text);
}
