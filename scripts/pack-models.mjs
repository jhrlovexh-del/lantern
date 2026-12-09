// Split the ONNX weights into parts under the 25 MiB per-file host limit.
// The service worker (public/sw.js) joins the parts back into one response.
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, stat, writeFile, copyFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';

const SRC = 'model-src';
const OUT = 'public/models';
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

const files = await walk(SRC);
const manifest = {};

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

for (const file of files) {
  const rel = relative(SRC, file).replace(/\\/g, '/');
  const dest = join(OUT, rel);
  const info = await stat(file);
  await mkdir(dirname(dest), { recursive: true });

  if (info.size <= LIMIT) {
    await copyFile(file, dest);
    continue;
  }

  const bytes = await readFile(file);
  const parts = [];
  for (let offset = 0, index = 0; offset < bytes.length; offset += PART, index++) {
    const name = `${rel}.part-${String(index).padStart(3, '0')}`;
    const slice = bytes.subarray(offset, Math.min(offset + PART, bytes.length));
    await writeFile(join(OUT, name), slice);
    parts.push(`/models/${name}`);
  }
  manifest[`/models/${rel}`] = parts;
  console.log(`${rel}: ${(info.size / 1048576).toFixed(0)} MB -> ${parts.length} parts`);
}

await writeFile(join(OUT, 'chunks.json'), JSON.stringify(manifest));
const version = createHash('sha1').update(JSON.stringify(manifest)).digest('hex').slice(0, 8);
await writeFile(join(OUT, 'chunks.version'), version);
console.log(`chunks.json: ${Object.keys(manifest).length} split files, version ${version}`);
