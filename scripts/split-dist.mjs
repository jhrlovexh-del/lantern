// After a build, split any output file above the host limit (25 MiB).
import { readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const DIST = 'dist';
const LIMIT = 25 * 1024 * 1024;
const PART = 20 * 1024 * 1024;

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

const mapPath = join(DIST, 'models', 'chunks.json');
const map = JSON.parse(await readFile(mapPath, 'utf8'));

for (const file of await walk(DIST)) {
  if (file.endsWith('.part-000') || file.endsWith('chunks.json')) continue;
  const info = await stat(file);
  if (info.size <= LIMIT) continue;

  const rel = relative(DIST, file).replace(/\\/g, '/');
  const bytes = await readFile(file);
  const parts = [];
  for (let offset = 0, index = 0; offset < bytes.length; offset += PART, index++) {
    const name = `${rel}.part-${String(index).padStart(3, '0')}`;
    await writeFile(join(DIST, name), bytes.subarray(offset, offset + PART));
    parts.push(`/${name}`);
  }
  map[`/${rel}`] = parts;
  await rm(file);
  console.log(`${rel}: ${(info.size / 1048576).toFixed(0)} MB -> ${parts.length} parts`);
}

await writeFile(mapPath, JSON.stringify(map));
