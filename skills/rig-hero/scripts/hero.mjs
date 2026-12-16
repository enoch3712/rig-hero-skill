#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { VERSION, check, json, workspace } from './lib/core.mjs';
import { buildSupplier, doctor, initialize, settings } from './lib/setup.mjs';
import { addReference, archiveReference, records, reference } from './lib/bank.mjs';
import { compare } from './lib/compare.mjs';
import { approve, create, generate, importMedia, measure, motion, status, targetFor } from './lib/jobs.mjs';
import { buildRig } from './lib/rig.mjs';
import { preview } from './lib/preview.mjs';
import { review } from './lib/review.mjs';
import { equip } from './lib/equip.mjs';
import { retime } from './lib/retime.mjs';
import { trace, transfer } from './lib/transfer.mjs';
import { demo } from './demo/project.mjs';

const help = [
  'Rig Hero ' + VERSION + ' · character art and skeletal animation for coding agents',
  '',
  'rig-hero COMMAND [--project DIR]    Media paths resolve from your current directory.',
  '',
  'demo [--out DIR]                        Create an offline player and three example rigs. No init required.',
  'init [--harness auto|codex|claude|both] [--scope project|user|plugin] [--agent-model inherit|ID]',
  '     [--image manual|flow|gemini|skill:NAME] [--image-model 2.1|3] [--quality 2K|4K] [--aspect W:H]',
  '     [--video off|file|flow|gemini|skill:NAME] [--video-model omni|veo-3.1-lite] [--review-rounds N]',
  '     [--scaffold] [--retire-v1] [--yes] [--dry-run]',
  'doctor                                  Check tools and providers offline',
  'provider build image|video NAME [--dry-run]',
  '',
  'ref add ID FILE --role ROLE [--tags a,b] [--crop x,y,w,h] [--source TEXT] [--note TEXT]',
  '        [--rights review-only|owned|licensed]',
  'ref list [--role ROLE] [--tag TAG]       ref show ID       ref verify',
  'ref archive ID                           ref restore ID',
  'compare FILE --refs ID[,ID] [--crop x,y,w,h] [--registered] [--min-score N] [--min-confidence N]',
  '',
  'create ID --brief TEXT [--refs ID[,ID]] [--image-model 2.1|3] [--quality 2K|4K] [--aspect W:H] [--transparent]',
  'quality FILE [--image-model 2.1|3] [--quality 2K|4K] [--aspect W:H] [--transparent]',
  'motion ID --from APPROVED_ID --brief TEXT [--seconds N]',
  'import ID FILE                           Import an existing file without a network call',
  'generate ID --allow-paid                 Submit one Gemini request using GEMINI_API_KEY',
  'status [ID]                              Show a job or the whole project',
  'approve ID --sha256 HASH [--note TEXT]    Record human approval of a specific result',
  'rig APPROVED_ID --guide FILE [--mask FILE] [--name REVISION]',
  'equip RIG --loadout FILE --name REVISION   Add registered equipment without changing the keys',
  'trace RIG --ref VIDEO --fps N --at F1,F2,... --chain BONE[,BONE] --name NEW_CLIP',
  'transfer RIG --ref VIDEO --guide FILE --name REVISION   Create a clip from marked video frames',
  'retime RIG --clip CLIP --ref VIDEO --name REVISION [--from SEC] [--to SEC]',
  'preview RIG [--clip ID] [--height PX] [--fps N] [--mp4] [--name REVISION]',
  'review ID [--job] [--rounds N] [--evidence FILE] [--require-clear]',
  '',
  'Roles: style, identity, pose, palette, part, outfit, expression, prop, weapon, composition, motion.',
  'JSON output by default. Exit 0 for success, 1 for a failed check, 2 for invalid input or an error.',
  'Animation gate: node <rig-hero>/scripts/gate.mjs metrics.json [--kind idle|walk|run|move]',
].join('\n');

const booleans = ['yes', 'dry-run', 'scaffold', 'retire-v1', 'transparent', 'registered', 'allow-paid', 'json', 'mp4', 'job', 'require-clear'];
const imageFlags = 'image-model quality aspect transparent';
const commands = {
  init: [0, 'harness scope agent-model image image-model quality aspect video video-model review-rounds scaffold retire-v1 yes dry-run'],
  demo: [0, 'out'], doctor: [0], 'provider build': [2, 'dry-run'],
  'ref add': [2, 'role tags crop source note rights'], 'ref list': [0, 'role tag'],
  'ref show': [1], 'ref verify': [0], 'ref archive': [1], 'ref restore': [1],
  compare: [1, 'refs crop registered min-score min-confidence'],
  create: [1, 'brief refs ' + imageFlags], quality: [1, imageFlags], motion: [1, 'from brief seconds'],
  import: [2], generate: [1, 'allow-paid'], status: [0], approve: [1, 'sha256 note'], rig: [1, 'guide mask name'],
  preview: [1, 'clip height fps mp4 name'],
  equip: [1, 'loadout name'], review: [1, 'job rounds evidence require-clear'],
  trace: [1, 'ref fps at chain name'],
  transfer: [1, 'ref guide name'], retime: [1, 'clip ref name from to'],
};

async function run(args) {
  let command = args.shift();
  if (['ref', 'provider'].includes(command)) command += ' ' + args.shift();
  check(Object.hasOwn(commands, command), 'Unknown command. Run rig-hero --help.');
  const [count, flags = ''] = commands[command];
  const options = Object.fromEntries(('project json ' + flags).trim().split(' ').map(key =>
    [key, { type: booleans.includes(key) ? 'boolean' : 'string' }]));
  const { values: opt, positionals, tokens } = parseArgs({ args, allowPositionals: true, options, tokens: true });
  const seen = new Set();
  for (const token of tokens) if (token.kind === 'option') {
    check(!seen.has(token.name), 'Duplicate option --' + token.name);
    seen.add(token.name);
  }
  check(positionals.length === count || (command === 'status' && positionals.length === 1),
    'Unexpected arguments for ' + command + '. Run rig-hero --help.');
  const [id, file] = positionals;
  const ws = workspace(opt.project);
  if (command === 'demo') return demo(ws, opt);
  if (command === 'init') return initialize(ws, opt);
  const config = settings(ws.config());
  function withReview(result, subject, job = false) {
    const report = review(ws, subject, { job });
    return { ...result, review: report, ...(report.pass === false ? { pass: false } : {}) };
  }
  switch (command) {
    case 'doctor': return doctor(ws);
    case 'provider build': return buildSupplier(ws, id, file, opt);
    case 'ref add': return addReference(ws, id, file, opt);
    case 'ref list': return records(ws, opt);
    case 'ref verify': return { verified: records(ws, {}, true).map(r => r.id) };
    case 'ref show': return reference(ws, id);
    case 'ref archive': case 'ref restore': return archiveReference(ws, id, command === 'ref restore');
    case 'compare': return compare(ws, id, opt);
    case 'create': return create(ws, id, opt);
    case 'quality': return measure(id, targetFor(config, opt));
    case 'motion': return motion(ws, id, opt);
    case 'import': return withReview(importMedia(ws, id, file), id, true);
    case 'generate': return withReview(await generate(ws, id, opt), id, true);
    case 'status': return status(ws, id);
    case 'approve': return approve(ws, id, opt);
    case 'preview': return preview(ws, id, opt);
    case 'review': return review(ws, id, opt);
    case 'equip': return withReview(equip(ws, id, opt), opt.name);
    case 'trace': return trace(ws, id, opt);
    case 'transfer': return withReview(transfer(ws, id, opt), opt.name);
    case 'retime': return withReview(retime(ws, id, opt), opt.name);
    case 'rig':
      check(opt.guide, 'Supply a measured part guide with --guide FILE.');
      return withReview(buildRig(ws, id, opt), opt.name ?? id);
  }
}

const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || ['help', '-h'].includes(args[0])) console.log(help);
else if (['--version', '-v'].includes(args[0])) console.log(VERSION);
else {
  try {
    const result = await run(args);
    process.stdout.write(json(result));
    if (result.pass === false || result.ok === false || result.quality?.pass === false) process.exitCode = 1;
  } catch (error) {
    let message = error.message || 'Operation failed.';
    const key = process.env.GEMINI_API_KEY;
    if (key) message = message.replaceAll(key, '[redacted]');
    process.stderr.write(json({ error: message }));
    process.exitCode = 2;
  }
}
