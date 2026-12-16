import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SOURCE, workspace } from '../skills/spine-hero/scripts/lib/core.mjs';
import { encodePng } from '../skills/spine-hero/scripts/lib/media.mjs';
import { initialize } from '../skills/spine-hero/scripts/lib/setup.mjs';

export const cli = join(SOURCE, 'spine-hero/scripts/hero.mjs');

export function project(t) {
  const root = mkdtempSync(join(tmpdir(), 'spine hero-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  return workspace(root);
}

export async function setup(t, config = {}) {
  const ws = project(t);
  await initialize(ws, { scope: 'plugin', harness: 'both', yes: true, ...config });
  return ws;
}

export function invoke(ws, args, expected = 0, script = cli, env = {}) {
  const run = spawnSync(process.execPath, [script, ...args], { cwd: ws.root, encoding: 'utf8',
    timeout: 45_000, env: { ...process.env, GEMINI_API_KEY: '', ...env } });
  assert.equal(run.status, expected, JSON.stringify({ args, stderr: run.stderr, stdout: run.stdout, error: run.error }));
  return JSON.parse(expected === 2 ? run.stderr : run.stdout);
}

// Raw numerical test data only. No project artwork, API calls or generated assets.
export function matrix(width, height, { blue = false, opaque = false } = {}) {
  const result = Buffer.alloc(width * height * 4);
  const x0 = opaque ? 0 : width >> 3, y0 = opaque ? 0 : height >> 3;
  for (let y = y0; y < height - y0; y++) for (let x = x0; x < width - x0; x++) {
    const off = (y * width + x) * 4;
    result[off] = blue ? 4 : 238;
    result[off + 1] = (x + y) % 181;
    result[off + 2] = blue ? 238 : 4;
    result[off + 3] = 255;
  }
  return result;
}

export function fixture(ws, file = 'source.png', width = 320, height = width, options) {
  const path = join(ws.root, file);
  const data = matrix(width, height, options);
  writeFileSync(path, encodePng(data, width, height));
  return path;
}
