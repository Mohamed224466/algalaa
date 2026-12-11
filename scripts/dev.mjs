import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { startServer } from './serve.mjs';

const SRC = path.join(process.cwd(), 'src');
const PORT = Number(process.env.PORT || 4173);

function runFreshBuild() {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(process.cwd(), 'scripts', 'build.mjs')], {
      stdio: 'inherit',
    });
    child.on('exit', () => resolve());
  });
}

await runFreshBuild();
startServer(PORT);

let timer = null;
fs.watch(SRC, { recursive: true }, (_event, filename) => {
  if (!filename) return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    console.log(`Changed: ${filename} -> rebuilding fresh...`);
    await runFreshBuild();
  }, 150);
});
