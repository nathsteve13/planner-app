import { Directory, File } from 'expo-file-system';
import { type Day } from '../core/day';
import { dayCode, type ReadBackup, readBackup } from './backup';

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

/** Null means that the user went back. */
export async function openBackup(): Promise<ReadBackup | null> {
  const { result: file, canceled } = await File.pickFileAsync();
  if (canceled) return null;
  try {
    if (file.size > MAX_BYTES) return { problem: 'bad' };
    return readBackup(await file.text());
  } catch {
    return { problem: 'bad' };
  }
}
