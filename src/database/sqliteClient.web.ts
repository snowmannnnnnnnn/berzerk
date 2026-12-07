import type * as SQLite from 'expo-sqlite';

export type LocalSQLiteDatabase = SQLite.SQLiteDatabase;

export const openLocalDatabase = (): LocalSQLiteDatabase | null => {
  return null;
};
