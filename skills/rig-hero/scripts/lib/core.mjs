import { createHash, randomUUID } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const VERSION = '2.0.1';
export const SKILLS = ['rig-hero', 'rig-init', 'rig-reference', 'rig-compare', 'rig-create', 'rig-review'];
export const SOURCE = fileURLToPath(new URL('../../../', import.meta.url));
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export const json = data => JSON.stringify(data, null, 2) + '\n';

export function bundleLicense() {
  const stamp = join(SOURCE, 'rig-hero', '.rig-hero-install.json');
  return existsSync(stamp) ? read(stamp).license : readFileSync(join(SOURCE, '..', 'LICENSE'), 'utf8');
}

export function check(ok, message) {
  if (!ok) throw new Error(message);
}

export function name(value, label = 'id') {
  check(typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 64 &&
    !/^(?:con|prn|aux|nul|com\d|lpt\d)$/.test(value), label + ' must use 1–64 lowercase letters, digits and single internal hyphens.');
  return value;
}

export function oneOf(value, allowed, label) {
  check(allowed.includes(value), label + ' must be one of ' + allowed.join(', ') + '.');
  return value;
}

export function integer(value, low, high, label) {
  check(/^\d+$/.test(String(value)) && Number(value) >= low && Number(value) <= high,
    label + ' must be an integer from ' + low + ' to ' + high + '.');
  return Number(value);
}

export function list(value) {
  if (value === undefined) return [];
  const items = value.split(',').map(s => s.trim());
  check(items.every(Boolean) && new Set(items).size === items.length, 'Expected distinct, comma-separated values.');
  return items;
}

export function read(file) {
  let data;
  try { data = JSON.parse(readFileSync(file, 'utf8')); }
  catch (error) {
    throw new Error('Cannot read ' + file + (error.code === 'ENOENT' ? ' (missing).' : ' as JSON.'));
  }
  check(data && typeof data === 'object' && !Array.isArray(data), 'Expected a JSON object in ' + file);
  return data;
}

// Keep workspace data local, even if a checkout contains a symlink in a managed directory.
export function inside(base, ...segments) {
  const full = resolve(base, ...segments);
  const local = relative(base, full);
  check(local && !local.startsWith('..' + sep) && local !== '..' && !local.includes(':'), 'Invalid project path.');
  let here = base;
  for (const piece of local.split(sep)) {
    here = join(here, piece);
    const stat = lstatSync(here, { throwIfNoEntry: false });
    check(!stat?.isSymbolicLink(), 'Refusing to follow a link at ' + here);
    if (!stat) break;
  }
  return full;
}

export function workspace(project = '.') {
  const root = resolve(project);
  // Keep old subject paths and signed capture records stable across the rename.
  const folder = !existsSync(inside(root, '.rig-hero', 'config.json')) &&
    existsSync(inside(root, '.spine-hero', 'config.json')) ? '.spine-hero' : '.rig-hero';
  const path = (...parts) => inside(root, folder, ...parts);
  return { root, folder, path, config: () => {
    check(existsSync(path('config.json')), 'Run init in this project first.');
    const config = read(path('config.json'));
    check(config.schema === 1, 'Unsupported configuration version. Run a matching version of Rig Hero.');
    return config;
  }};
}

export function write(file, value, replace = false) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const body = typeof value === 'string' || Buffer.isBuffer(value) ? value : json(value);
  if (!replace) {
    writeFileSync(file, body, { flag: 'wx', mode: 0o600 });
    return;
  }
  const temp = file + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(temp, body, { flag: 'wx', mode: 0o600 });
    renameSync(temp, file);
  } finally { rmSync(temp, { force: true }); }
}

// Publish a whole reference, job or bundle together. Failed writes leave no partial result.
export function publish(dir, build) {
  check(!existsSync(dir), 'Already exists at ' + dir + '. Use a new id for a revision.');
  mkdirSync(dirname(dir), { recursive: true, mode: 0o700 });
  const stage = mkdtempSync(join(dirname(dir), '.stage-'));
  try {
    const result = build(stage);
    renameSync(stage, dir);
    return result;
  } finally { rmSync(stage, { recursive: true, force: true }); }
}

export function entries(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter(e => e.isDirectory() && !e.name.startsWith('.')).map(e => e.name).sort();
}
