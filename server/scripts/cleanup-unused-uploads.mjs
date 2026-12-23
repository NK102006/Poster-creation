// Lists uploaded files (doctor photos, saved posters, master posters, videos) that nothing in
// the database refers to, and deletes them with --delete.
//
//   node server/scripts/cleanup-unused-uploads.mjs            # dry run: list only
//   node server/scripts/cleanup-unused-uploads.mjs --delete   # delete the listed files
//
// Uses the same SQLITE_PATH / UPLOADS_DIR settings as the server. A file counts as "in use"
// when its name appears in any text value of any table, so files referenced from custom
// fields, imports or anywhere else are kept. Files changed in the last 10 minutes are skipped,
// in case an upload is still being saved.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const SERVER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT_DIR = path.resolve(SERVER_DIR, '..');
const DB_PATH = process.env.SQLITE_PATH
  ? path.resolve(SERVER_DIR, process.env.SQLITE_PATH)
  : path.join(SERVER_DIR, 'data', 'poster-creation.db');
const UPLOADS_DIR = path.resolve(PROJECT_DIR, process.env.UPLOADS_DIR || 'uploads');
const LEGACY_UPLOADS_DIR = path.join(SERVER_DIR, 'uploads');
// The folders the server uploads into (see saveFile in server.js).
const UPLOAD_FOLDERS = ['logos', 'posters', 'festival_posters', 'education_posters', 'videos', 'master_posters'];
const FOLDERS = [...new Set([UPLOADS_DIR, LEGACY_UPLOADS_DIR])]
  .flatMap((dir) => UPLOAD_FOLDERS.map((folder) => path.join(dir, folder)));
const RECENT_MS = 10 * 60 * 1000;
const doDelete = process.argv.includes('--delete');

if (!fs.existsSync(DB_PATH)) {
  console.error(`Database not found: ${DB_PATH}`);
  process.exit(1);
}

// Every text value in the database, in one string to search.
const db = new DatabaseSync(DB_PATH, { readOnly: true });
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all();
const chunks = [];
for (const { name } of tables) {
  for (const row of db.prepare(`SELECT * FROM "${name.replace(/"/g, '""')}"`).all()) {
    for (const value of Object.values(row)) if (typeof value === 'string') chunks.push(value);
  }
}
db.close();
const haystack = chunks.join('\n');

let unused = 0;
let kept = 0;
let bytes = 0;
const now = Date.now();
console.log(`Database: ${DB_PATH}`);
for (const folder of FOLDERS) {
  if (!fs.existsSync(folder)) continue;
  console.log(`\nFolder: ${folder}`);
  for (const file of fs.readdirSync(folder)) {
    const full = path.join(folder, file);
    const stat = fs.statSync(full);
    if (!stat.isFile() || file.startsWith('.')) continue;
    if (haystack.includes(file) || now - stat.mtimeMs < RECENT_MS) {
      kept += 1;
      continue;
    }
    unused += 1;
    bytes += stat.size;
    if (doDelete) {
      fs.unlinkSync(full);
      console.log(`  deleted  ${file}`);
    } else {
      console.log(`  unused   ${file}`);
    }
  }
}

const mb = (bytes / 1024 / 1024).toFixed(1);
console.log(`\n${kept} file(s) in use, ${unused} unused (${mb} MB).`);
if (unused && !doDelete) console.log('Nothing deleted. Run again with --delete to remove the unused files.');
if (unused && doDelete) console.log('Unused files deleted.');
