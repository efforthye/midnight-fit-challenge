// Copies runtime assets into public/ before dev and build:
//  - MediaPipe wasm (so the pose model runtime does not come from a CDN)
//  - compiled contract keys, zkir and compiler output (proofs in the browser)
//  - deployments/<network>.json written by `npm run deploy`
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ui = join(dirname(fileURLToPath(import.meta.url)), '..');
const root = join(ui, '..');
const pub = join(ui, 'public');

// npm workspaces hoist dependencies to the root node_modules
const mpDir = [ui, root].map((d) => join(d, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm')).find((d) => existsSync(d));
if (!mpDir) throw new Error('MediaPipe not installed, run npm install');
mkdirSync(join(pub, 'mediapipe', 'wasm'), { recursive: true });
for (const f of readdirSync(mpDir)) if (f.startsWith('vision_wasm')) cpSync(join(mpDir, f), join(pub, 'mediapipe', 'wasm', f));

const managed = join(root, 'contract', 'src', 'managed', 'fit-challenge');
if (existsSync(join(managed, 'keys'))) {
  for (const d of ['keys', 'zkir', 'compiler']) {
    if (existsSync(join(managed, d))) cpSync(join(managed, d), join(pub, 'fit-challenge', d), { recursive: true });
  }
  console.log('contract assets copied');
} else {
  console.log('contract not compiled yet (npm run compact), live mode needs it');
}

const deployments = join(root, 'deployments');
if (existsSync(deployments)) cpSync(deployments, join(pub, 'deployments'), { recursive: true });
