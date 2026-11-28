import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, 'dist');
if (!fs.existsSync(distDir)) fs.mkdirSync(distDir, { recursive: true });

const cjsPath = path.join(distDir, 'bridge.cjs');
const configPath = path.join(distDir, 'sea-config.json');
const blobPath = path.join(distDir, 'sea-prep.blob');
const exePath = path.join(distDir, 'AGAM-Bridge.exe');

console.log('1. Bundling bridge.js...');
await esbuild.build({
  entryPoints: [path.join(__dirname, 'bridge.js')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: cjsPath,
  logLevel: 'silent',
});

console.log('2. Generating SEA blob...');
fs.writeFileSync(
  configPath,
  JSON.stringify({
    main: cjsPath,
    output: blobPath,
    disableExperimentalSEAWarning: true,
  })
);
execFileSync(process.execPath, ['--experimental-sea-config', configPath], { stdio: 'inherit' });

console.log('3. Creating AGAM-Bridge.exe...');
fs.copyFileSync(process.execPath, exePath);

const postjectBin = path.join(
  __dirname,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'postject.cmd' : 'postject'
);

execFileSync(
  postjectBin,
  [
    exePath,
    'NODE_SEA_BLOB',
    blobPath,
    '--sentinel-fuse',
    'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
  ],
  { stdio: 'inherit', shell: true }
);

// Clean intermediate files
fs.rmSync(cjsPath, { force: true });
fs.rmSync(configPath, { force: true });
fs.rmSync(blobPath, { force: true });

console.log(`Built standalone executable: ${exePath}`);
