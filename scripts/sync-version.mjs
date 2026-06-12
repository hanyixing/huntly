// Sync the project version from the root VERSION file into every manifest
// that carries a static version string. Usage: node scripts/sync-version.mjs
//
// Release workflows still override the version via git tags; this script only
// keeps the static dev-time sources in lockstep (Maven revision, the three npm
// projects, the Tauri config and the Rust crate).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const version = readFileSync(join(root, 'VERSION'), 'utf8').trim();

if (!/^\d+\.\d+\.\d+/.test(version)) {
  console.error(`Invalid version in VERSION file: "${version}"`);
  process.exit(1);
}

function updateJson(relPath, mutate) {
  const file = join(root, relPath);
  const json = JSON.parse(readFileSync(file, 'utf8'));
  mutate(json);
  writeFileSync(file, JSON.stringify(json, null, 2) + '\n');
  console.log(`updated ${relPath} -> ${version}`);
}

function updateText(relPath, transform) {
  const file = join(root, relPath);
  writeFileSync(file, transform(readFileSync(file, 'utf8')));
  console.log(`updated ${relPath} -> ${version}`);
}

// Maven ci-friendly revision (drives every server module version).
updateText('app/server/.mvn/maven.config', () => `-Drevision=${version}\n`);

// npm projects (independent trees, version only).
updateJson('app/client/package.json', (j) => { j.version = version; });
updateJson('app/extension/package.json', (j) => { j.version = version; });
updateJson('app/tauri/package.json', (j) => { j.version = version; });

// Tauri desktop config.
updateJson('app/tauri/src-tauri/tauri.conf.json', (j) => { j.version = version; });

// Rust crate: only the [package] version, never dependency versions.
updateText('app/tauri/src-tauri/Cargo.toml', (s) =>
  s.replace(/(\[package\][\s\S]*?\nversion = ")[^"]*(")/, `$1${version}$2`)
);

console.log(`\nAll manifests synced to ${version}`);
