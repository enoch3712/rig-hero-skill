import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { project, invoke, cli } from './helpers.mjs';
import { read, SKILLS, VERSION } from '../skills/spine-hero/scripts/lib/core.mjs';

test('copies all six skills for both agents, supports spaces and a second run from the copy', t => {
  const ws = project(t);
  const args = ['init', '--yes', '--harness', 'both', '--image', 'flow', '--image-model', '2.1', '--video', 'file',
    '--quality', '4k', '--aspect', '2:3', '--agent-model', 'inherit'];
  const plan = invoke(ws, [...args, '--dry-run']);
  assert.ok(plan.dryRun);
  assert.equal(existsSync(ws.path()), false);
  assert.equal(existsSync(join(ws.root, '.agents')), false);
  const first = invoke(ws, args);
  assert.equal(first.skills.length, SKILLS.length * 2);
  assert.ok(first.skills.every(c => c.action === 'install'));
  assert.equal(first.config.quality, '4K');
  for (const dir of ['.agents', '.claude']) {
    const path = join(ws.root, dir, 'skills');
    for (const id of SKILLS) assert.ok(existsSync(join(path, id, 'SKILL.md')));
    const copy = join(path, 'spine-hero/scripts/hero.mjs');
    const again = invoke(ws, ['init', '--yes'], 0, copy);
    assert.deepEqual(again.config, first.config);
    assert.ok(again.skills.every(c => c.action === 'unchanged'));
    const result = invoke(ws, ['doctor'], 0, copy);
    assert.equal(result.version, VERSION);
    assert.equal(result.model, 'gemini-nano-banana-2.1');
    assert.equal(result.target.width, 3392);
  }
  assert.match(readFileSync(ws.path('.gitignore'), 'utf8'), /^\*$/m);
});

test('refuses local edits and never partly overwrites the other agent during preflight', t => {
  const ws = project(t);
  invoke(ws, ['init', '--yes', '--harness', 'claude']);
  const local = join(ws.root, '.claude/skills/spine-reference/SKILL.md');
  appendFileSync(local, '\nLocal policy\n');
  const error = invoke(ws, ['init', '--harness', 'both', '--yes'], 2);
  assert.match(error.error, /edited skill/);
  assert.match(readFileSync(local, 'utf8'), /Local policy/);
  assert.equal(existsSync(join(ws.root, '.agents')), false);
  assert.equal(ws.config().harness, 'claude');
});

test('preserves unmanaged skills and rejects links in managed directories', t => {
  const ws = project(t);
  const folder = join(ws.root, '.agents/skills/spine-hero');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'SKILL.md'), 'Keep this file');
  assert.match(invoke(ws, ['init', '--harness', 'codex', '--yes'], 2).error, /Keeping it intact/);
  assert.equal(readFileSync(join(folder, 'SKILL.md'), 'utf8'), 'Keep this file');
  const other = project(t);
  symlinkSync(other.root, join(ws.root, '.spine-hero'), 'dir');
  assert.match(invoke(ws, ['init', '--yes'], 2).error, /link/);
  assert.ok(!existsSync(other.path('config.json')));
});

test('user scope writes only under the test home, configuration stays in project', t => {
  const ws = project(t), home = project(t);
  const result = invoke(ws, ['init', '--yes', '--scope', 'user', '--harness', 'codex'], 0, cli,
    { HOME: home.root, USERPROFILE: home.root });
  assert.equal(result.skills.length, SKILLS.length);
  assert.ok(existsSync(join(home.root, '.agents/skills/spine-init/SKILL.md')));
  assert.equal(existsSync(join(ws.root, '.agents')), false);
  assert.ok(existsSync(ws.path('config.json')));
});

test('project-local supplier skills are opt-in, discoverable and kept on reconfiguration', t => {
  const ws = project(t);
  const opts = ['init', '--harness', 'both', '--yes', '--scope', 'plugin', '--image', 'skill:studio', '--video', 'skill:studio'];
  const state = invoke(ws, opts);
  assert.deepEqual(state.missing[0].types, ['image', 'video']);
  assert.equal(state.providers.length, 0);
  assert.match(invoke(ws, ['doctor'], 1).issues.join(), /build/);
  const built = invoke(ws, ['init', '--yes', '--scaffold']);
  assert.equal(built.providers.length, 2);
  for (const file of built.providers) assert.match(readFileSync(file, 'utf8'), /image and video/);
  assert.ok(invoke(ws, ['doctor']).ok);
  assert.equal(invoke(ws, ['init', '--yes', '--scaffold']).providers.length, 0);
  assert.match(invoke(ws, ['provider', 'build', 'image', 'studio'], 2).error, /present/);
  const pending = invoke(ws, ['provider', 'build', 'video', 'movie-studio', '--dry-run']);
  assert.equal(existsSync(pending.files[0]), false);
  const done = invoke(ws, ['provider', 'build', 'video', 'movie-studio']);
  assert.equal(existsSync(done.files[0]), true);
  assert.equal(ws.config().video, 'skill:studio');
  assert.equal(invoke(ws, ['create', 'new', '--brief', 'A character']).request.supplier, 'skill:studio');
});

test('CLI validates arguments before writing and keeps supplier credentials out of configuration', t => {
  const ws = project(t);
  for (const args of [['--quality', '1K'], ['--image', 'skill:../escape'], ['--harness', 'chat'],
    ['--image-model', '2.5'], ['--video', 'unknown'], ['--quality', '2K', '--quality', '4K'],
    ['--aspect', '0:1'], ['--image', 'gemini', '--aspect', '12:11'], ['--image', 'unknown'], ['--unknown']]) {
    assert.ok(invoke(ws, ['init', '--yes', ...args], 2).error);
    assert.equal(existsSync(ws.path()), false);
  }
  const env = { GEMINI_API_KEY: 'test-secret-never-print' };
  invoke(ws, ['init', '--yes', '--scope', 'plugin', '--image', 'gemini'], 0, cli, env);
  assert.equal(invoke(ws, ['doctor'], 1).geminiKeyPresent, false);
  const info = invoke(ws, ['doctor'], 0, cli, env);
  assert.equal(info.geminiKeyPresent, true);
  assert.ok(!JSON.stringify([info, read(ws.path('config.json'))]).includes(env.GEMINI_API_KEY));
  assert.match(invoke(ws, ['create', '../outside', '--brief', 'Test'], 2).error, /lowercase/);
  assert.match(invoke(ws, ['create', 'a', '--brief', 'Test', '--allow-paid'], 2).error, /allow-paid/);
  assert.equal(existsSync(ws.path('jobs')), false);
  const result = spawnSync(process.execPath, [cli, '--version'], { encoding: 'utf8' });
  assert.equal(result.stdout.trim(), VERSION);
});
