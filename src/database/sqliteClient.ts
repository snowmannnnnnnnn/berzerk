import * as SQLite from 'expo-sqlite';

export type LocalSQLiteDatabase = SQLite.SQLiteDatabase;

export const openLocalDatabase = (): LocalSQLiteDatabase | null => {
  return SQLite.openDatabaseSync('berzerk_v1.db');
};
