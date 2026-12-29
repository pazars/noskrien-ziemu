import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';

const sqlFile = process.argv[2];
const dbFile = process.argv[3];
if (!sqlFile || !dbFile) {
  console.error('Usage: import-local.mjs <sqlFile> <dbFile>');
  process.exit(1);
}

const sql = fs.readFileSync(sqlFile, 'utf8');
const db = new DatabaseSync(dbFile);
db.exec(sql);
const p = db.prepare('SELECT count(*) as c FROM participants').get().c;
const r = db.prepare('SELECT count(*) as c FROM races').get().c;
console.log(`Imported: participants=${p}, races=${r}`);
db.close();
