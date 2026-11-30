import { cp, mkdir, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const output = resolve(root, 'www');

await mkdir(output, { recursive: true });

for (const file of [
  'index.html',
  'style.css',
  'app.js',
  'config.js',
  'manifest.json',
  'service-worker.js'
]) {
  await copyFile(resolve(root, file), resolve(output, file));
}

await cp(resolve(root, 'assets'), resolve(output, 'assets'), {
  recursive: true,
  force: true
});

console.log('NAN PARTY web assets prepared in ./www');
