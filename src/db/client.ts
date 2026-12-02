import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { MIGRATIONS } from "./migrations.ts";

let handle: DatabaseSync | undefined;

/** Opens the database and brings its schema up to date. Called once, at boot. */
export function openDatabase(dataDir: string): void {
  const db = new DatabaseSync(join(dataDir, "vault.db"));
  // WAL lets a read proceed while a write is in flight; one process owns the file.
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");

  const row = db.prepare("PRAGMA user_version").get() as { user_version: number };
  for (let version = row.user_version; version < MIGRATIONS.length; version++) {
    // The version moves in the same transaction as the schema, so a crash
    // mid-migration leaves neither behind.
    db.exec(`BEGIN; ${MIGRATIONS[version]} PRAGMA user_version = ${version + 1}; COMMIT;`);
    console.log(`database migrated to version ${version + 1}`);
  }

  handle = db;
}

export function db(): DatabaseSync {
  if (handle === undefined) throw new Error("database used before openDatabase()");
  return handle;
}

export function closeDatabase(): void {
  handle?.close();
  handle = undefined;
}
