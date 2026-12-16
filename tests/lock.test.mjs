import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { project } from './helpers.mjs';
import { SOURCE, write } from '../skills/spine-hero/scripts/lib/core.mjs';

test('build lock propagates status and never removes a pre-existing directory', { skip: process.platform === 'win32' }, t => {
  const ws = project(t);
  const lock = join(ws.root, 'build lock');
  const run = () => spawnSync('bash', [join(SOURCE, 'spine-hero/scripts/with_lock.sh'), 'bash', '-c', 'exit 9'],
    { env: { ...process.env, LOCK_DIR: lock, LOCK_WAIT_SECONDS: '0' }, timeout: 5000 });
  assert.equal(run().status, 9);
  assert.ok(!existsSync(lock));
  mkdirSync(lock);
  const file = join(lock, 'work');
  write(file, 'keep');
  assert.equal(run().status, 1);
  assert.equal(readFileSync(file, 'utf8'), 'keep');
});
