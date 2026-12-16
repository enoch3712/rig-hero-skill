import { existsSync } from 'node:fs';
import { relative } from 'node:path';
import { check, inside, integer, json, name, oneOf, read, sha256, write } from './core.mjs';
import { inspect } from './media.mjs';
import { loadJob, output } from './jobs.mjs';
import { loadBundle } from './bundle.mjs';
import { inspectMotion } from './inspect-motion.mjs';
import { paintSampler } from './seams.mjs';

const challenges = [
  'Placement. Find a missing, doubled or misplaced part. Trace every connection and compare to the source.',
  'Continuity. Inspect the fastest change and its neighbors. Check bends, overlap, left/right swaps and loop seams.',
  'Context. Check contact, framing, weight and silhouette at delivery scale against the brief and references.',
  'Occlusion. Use a contrasting backdrop to find hidden gaps and fragments.',
  'Balance. Look for an unsupported center of mass or a foot on the wrong plane.',
  'Identity. Compare proportion, facing and distinctive features with the approved design.',
  'Equipment. Check the smallest attachment and every point of contact through its full range.',
  'Readability. Cover surface details and identify the action from the silhouette alone.',
  'Transitions. Inspect the frames most distant from the previous rounds and both sides of any switch.',
  'Regression. Try to reproduce the highest-impact defect from the previous revision.',
];

function subjectFor(ws, id, job) {
  if (!job) {
    const { rig, clips, guide, fingerprint, audit, path } = loadBundle(ws, id);
    const paint = paintSampler(rig, clips, guide.review, name => path('images', name + '.png'));
    const analysis = inspectMotion(rig, clips, guide.review, paint);
    const missing = [];
    if (!analysis.contacts && Object.values(clips).some(c => c.groundSpeed)) missing.push('No measured contact windows.');
    if (!analysis.seams) missing.push('No overlapping paint zones specified. Check joint coverage visually.');
    if (!analysis.explicitBounds) missing.push('Only whole regions leaving the source canvas are checked.');
    if (!audit.atlasSha256 || !audit.bundleGuideSha256) missing.push('Legacy export had no original atlas or bundled guide hashes.');
    return { subject: 'rig/' + id, fingerprint, ...analysis, missing };
  }
  const request = loadJob(ws, id);
  check(request.type !== 'beats', 'Manual beats need an authored clip before visual review.');
  const result = output(ws, id);
  const duration = result.media.seconds ?? 0;
  const fingerprint = sha256(json([request, result.media, result.quality]));
  return { subject: 'job/' + id, fingerprint, file: relative(ws.root, result.file),
    scans: [{ clip: request.type, duration, extremeAt: 0, fastestAt: duration / 2 }],
    issues: result.quality.pass ? [] : [{ code: 'quality', round: 1, clip: request.type, time: 0 }],
    missing: ['Inspect the actual media for semantic and visual errors.'] };
}

function worksheet(input, count) {
  const { subject, fingerprint, scans, issues, file } = input;
  const rounds = Array.from({ length: count }, (_, i) => {
    const focus = challenges.filter((_, n) => n === i || (n < 3 && n % count === i));
    return { round: i + 1, reviewer: 'self', challenge: focus.join(' '), checks: scans.map(item => {
      const issue = issues.find(f => f.clip === item.clip && (f.round - 1) % count === i);
      const time = issue?.time ?? (i === 0 ? item.extremeAt : i === 1 ? item.fastestAt : i === 2 ? 0 :
        Number((item.duration * ((i * .618034) % 1)).toFixed(6)));
      return { clip: item.clip, inspectAt: time, verdict: 'pending', observed: '', file: file ?? '', sha256: '' };
    }) };
  });
  return { schema: 1, subject, fingerprint, rounds };
}

function verifyEvidence(ws, plan, evidence) {
  check(evidence.schema === plan.schema && evidence.subject === plan.subject && evidence.fingerprint === plan.fingerprint,
    'Evidence is for a different subject or revision. Start with the current worksheet.');
  check(Array.isArray(evidence.rounds) && evidence.rounds.length === plan.rounds.length, 'Expected one entry per round.');
  const seen = new Set(), hashes = new Map();
  for (const [i, round] of plan.rounds.entries()) {
    const entry = evidence.rounds[i];
    check(entry?.round === round.round && entry.challenge === round.challenge &&
      Array.isArray(entry.checks) && entry.checks.length === round.checks.length,
    'Retain the worksheet order, challenges and every clip in each round.');
    round.reviewer = oneOf(entry.reviewer, ['self', 'independent', 'human'], 'Reviewer');
    for (const [j, item] of round.checks.entries()) {
      const response = entry.checks[j];
      check(response?.clip === item.clip && response.inspectAt === item.inspectAt,
        'Evidence clips and inspection times must match the worksheet.');
      item.verdict = oneOf(response.verdict, ['clear', 'issue', 'unverified', 'pending'], 'Verdict');
      if (item.verdict === 'pending') continue;
      check(typeof response.observed === 'string' && response.observed.trim().length >= 12 && response.observed.length <= 4000,
        'Describe the frame or region, the check and what you saw.');
      item.observed = response.observed.trim();
      if (item.verdict === 'unverified') continue;
      const normalized = item.observed.toLowerCase().replace(/\s+/g, ' ');
      check(!seen.has(normalized), 'Each check needs its own observation.');
      seen.add(normalized);
      check(typeof response.file === 'string' && response.file, 'Supply a project capture for every reviewed item.');
      const file = inside(ws.root, response.file);
      if (!hashes.has(file)) hashes.set(file, inspect(file).sha256);
      item.file = relative(ws.root, file);
      item.sha256 = hashes.get(file);
      check(!response.sha256 || response.sha256 === item.sha256, 'Capture has changed since review. Inspect it again.');
    }
  }
}

export function review(ws, id, options = {}) {
  const count = integer(options.rounds ?? ws.config().reviewRounds ?? 3, 1, 10, 'Review rounds');
  const input = subjectFor(ws, name(id), options.job);
  const plan = worksheet(input, count);
  const path = file => ws.path('reviews', options.job ? 'jobs' : 'rigs', id, input.fingerprint, count + '-rounds', file);
  const template = path('worksheet.json');
  if (!existsSync(template)) write(template, plan);
  const latest = path('latest.json');
  if (options.evidence) verifyEvidence(ws, plan, read(options.evidence));
  else if (existsSync(latest)) {
    const pointer = read(latest);
    check(/^review-[0-9a-f]{20}\.json$/.test(pointer.file), 'Invalid review record pointer.');
    const previous = path(pointer.file);
    const receipt = read(previous);
    check(pointer.sha256 === sha256(json(receipt)), 'Review record changed. Submit new evidence.');
    verifyEvidence(ws, plan, receipt);
  }
  const items = plan.rounds.flatMap(r => r.checks);
  const pending = items.filter(c => c.verdict === 'pending' || c.verdict === 'unverified').length;
  const defects = items.filter(c => c.verdict === 'issue').length;
  const blocked = !!(input.issues.length || defects);
  const status = blocked ? 'blocked' : pending ? 'needs-review' : 'reviewed';
  const report = { ...input, status, pending, defects, rounds: plan.rounds, schema: plan.schema,
    engineVerified: false, humanApproval: false };
  const digest = sha256(json(report));
  const file = 'review-' + digest.slice(0, 20) + '.json';
  const record = path(file);
  if (!existsSync(record)) write(record, report);
  else check(sha256(json(read(record))) === digest, 'An existing review record changed. Preserve it and use new evidence.');
  if (options.evidence) write(latest, { file, sha256: digest }, true);
  const result = { subject: input.subject, status, rounds: count, pending, defects, issues: input.issues,
    missing: input.missing, template, record, next: blocked ? 'Correct defects in a new revision. Repeat all review rounds.' :
      pending ? 'Inspect each requested view. Fill a copy of the worksheet and submit it with --evidence FILE.' :
      'Review recorded. Confirm runtime captures and human approval separately.' };
  if (blocked || options.evidence || options['require-clear']) result.pass = status === 'reviewed';
  return result;
}
