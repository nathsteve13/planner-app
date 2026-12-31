import type { SQLiteDatabase } from 'expo-sqlite';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

/** Real SQLite on the computer, with the few functions of expo-sqlite that the app uses. */
export function testDatabase(): SQLiteDatabase {
  const db = new DatabaseSync(':memory:');
  const values = (args: unknown[]) => args.flat() as SQLInputValue[];
  const plain = (row: unknown) => (row ? { ...row } : null);
  const it = {
    execSync: (sql: string) => db.exec(sql),
    runSync: (sql: string, ...args: unknown[]) => db.prepare(sql).run(...values(args)),
    getFirstSync: (sql: string, ...args: unknown[]) => plain(db.prepare(sql).get(...values(args))),
    getAllSync: (sql: string, ...args: unknown[]) => db.prepare(sql).all(...values(args)).map(plain),
    withTransactionSync: (action: () => void) => {
      db.exec('BEGIN');
      try {
        action();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return it as unknown as SQLiteDatabase;
}
