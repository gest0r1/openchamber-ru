#!/usr/bin/env node
// OpenCode is pinned in three manifests: the UI's client in the root
// package.json, the server the desktop app bundles in packages/electron, and the
// server @openchamber/web bundles (the npm package and the Docker image, which
// builds packages/web). A bump that moves one and leaves another behind ships
// two OpenCode versions. `scripts/check-opencode-pins.test.mjs` runs this
// against the real tree, so a drift fails `bun run test`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

const readJson = (root, relativePath) => JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));

export const readOpencodePins = (root = ROOT) => {
  const rootPackage = readJson(root, 'package.json');
  const electronPackage = readJson(root, 'packages/electron/package.json');
  const webPackage = readJson(root, 'packages/web/package.json');
  const manifests = ['package.json', 'packages/ui/package.json', 'packages/web/package.json', 'packages/vscode/package.json', 'packages/electron/package.json'];
  const names = ['@opencode/client', '@opencode/schema', '@opencode/protocol', '@opencode/server', '@opencode/plugin', '@opencode/ai', '@opencode/util', '@opencode/core'];
  const workspacePins = Object.fromEntries(manifests.flatMap(file => {
    const manifest = readJson(root, file);
    return ['dependencies', 'devDependencies'].flatMap(section => names.flatMap(name =>
      manifest[section]?.[name] === undefined ? [] : [[`${file}:${section}:${name}`, manifest[section][name]]],
    ));
  }));
  const lock = fs.readFileSync(path.join(root, 'bun.lock'), 'utf8');
  const lockPins = Object.fromEntries(names.map(name => [
    `bun.lock:${name}`,
    lock.match(new RegExp(`"${name}": \\["${name}@([^"]+)"`))?.[1] ?? null,
  ]));
  return {
    ...workspacePins,
    ...lockPins,
    flake: fs.readFileSync(path.join(root, 'flake.nix'), 'utf8').match(/opencode\.url = "github:anomalyco\/opencode\/v([0-9.]+)"/)?.[1] ?? null,
    flakeLock: readJson(root, 'flake.lock').nodes.opencode.original.ref?.replace(/^v/, '') ?? null,
    workspaceClient: rootPackage.dependencies?.['@opencode/client'] ?? null,
    desktopServer: electronPackage.devDependencies?.['@opencode/server'] ?? null,
    webServer: webPackage.devDependencies?.['@opencode/server'] ?? webPackage.dependencies?.['@opencode/server'] ?? null,
  };
};

export const checkOpencodePins = (pins) => {
  const names = Object.keys(pins);
  const missing = names.filter((name) => !pins[name]);
  if (missing.length > 0) {
    return { ok: false, reason: 'missing', missing, pins };
  }
  const versions = new Set(names.map((name) => pins[name]));
  if (versions.size > 1) {
    return { ok: false, reason: 'mismatch', pins };
  }
  return { ok: true, pins };
};

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  const result = checkOpencodePins(readOpencodePins());
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--expected' || !/^2\.\d+\.\d+$/.test(args[1]))) {
    console.error('Usage: node scripts/check-opencode-pins.mjs [--expected VERSION]');
    process.exit(1);
  }
  if (result.ok && args[1] && args[1] !== result.pins.webServer) {
    console.error(`Distribution expects ${args[1]}, OpenChamber pins ${result.pins.webServer}`);
    process.exit(1);
  }
  if (result.ok) {
    console.log(`OpenCode pins agree on ${result.pins.workspaceClient}`);
  } else {
    console.error('OpenCode pins disagree:', JSON.stringify(result.pins, null, 2));
    console.error('Update package.json (@opencode/client), packages/electron/package.json and packages/web/package.json (@opencode/server) together.');
    process.exit(1);
  }
}
