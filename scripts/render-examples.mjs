#!/usr/bin/env node
// Maintainer-only video renderer. Use an isolated playwright-core install and
// Chromium. The CLI, installed skills and downloadable player have no browser dependency.
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { demoPage } from '../skills/rig-hero/scripts/demo/page.mjs';
import { demoScene } from '../skills/rig-hero/scripts/demo/scene.mjs';

const args = process.argv.slice(2);
if (!args[0]) throw new Error('Specify an output directory and optionally the names of individual movies.');
const output = resolve(args[0]);
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const scene = demoScene();
const fps = 30;
const shot = (mode, clip, cycles, caption, opts = {}, duration = scene.clips[clip].duration * cycles) =>
  ({ mode, clip, cycles, caption, opts, frames: Math.round(duration * fps) });
const movies = {
  '01-motion': [
    shot('motion', 'run', 3, 'One skeleton drives both looks.'),
    shot('motion', 'jump', 1, 'The same keys drive every joint.'),
    shot('motion', 'walk', 2, 'The two characters stay in step.'),
  ],
  '02-rig': [
    shot('motion', 'idle', 1, 'Start with a wooden mannequin.', { rig: true }),
    shot('motion', 'walk', 2, 'Inspect the hips, knees and ankles.', { rig: true }),
    shot('motion', 'jump', 1, 'Check the crouch and landing.', { rig: true }),
  ],
  '03-timing': [
    shot('reference', 'walk', 2, 'Mark two contacts of the same foot.'),
    shot('reference', 'run', 3, 'Use the measured stride on the new rig.'),
  ],
  '04-armor': [shot('armor', 'run', 9, 'Attach nine pieces as the runner moves.')],
  '05-style': [shot('art', 'idle', 1, 'Use the helmet as a style reference.', { story: true }, 5)],
  '06-review': [
    shot('review', 'run', 1, '1   Check part placement.', { fault: 0 }, 3),
    shot('review', 'run', 1, '2   Look for single-frame errors.', { fault: 1 }, 3),
    shot('review', 'run', 1, '3   Test the foot against the floor.', { fault: 2 }, 3),
  ],
  '07-moves': [shot('collection', 'idle', 1, 'One character, six reusable clips.', {}, 6.6)],
  '08-build': [shot('build', 'idle', 1, 'Mark joints and bind the drawings.', {}, 6)],
  '09-magic': [shot('magic', 'idle', 1, 'Follow the glove from frame to frame.', {}, 8)],
  '10-weapons': [
    shot('weapons', 'walk', 1, 'Start with an empty slot.', { weapon: 'none' }),
    shot('weapons', 'walk', 2, 'Choose the star wand.', { weapon: 'star' }),
    shot('weapons', 'walk', 2, 'Switch to the crescent.', { weapon: 'moon' }),
    shot('weapons', 'run', 3, 'Check the fit through a full stride.', { weapon: 'moon' }),
  ],
};

async function render(page, name, segments, source = false) {
  const rate = source ? 60 : fps;
  const file = join(output, name + '.mp4');
  const enc = spawn('ffmpeg', ['-nostdin', '-v', 'error', '-threads', '1', '-filter_threads', '1',
    '-f', 'image2pipe', '-framerate', String(rate), '-vcodec', 'mjpeg', '-i', 'pipe:0', '-an',
    '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-threads', '2',
    '-preset', 'fast', '-crf', '16', '-movflags', '+faststart', '-y', file], { stdio: ['pipe', 'ignore', 'inherit'] });
  const done = once(enc, 'close');
  try {
    let count = 0;
    for (const segment of segments) {
      const n = Math.round(segment.frames * rate / fps);
      for (let i = 0; i < n; i++) {
        const image = await page.evaluate(({ segment, i, n, rate, source }) => {
          const { mode, clip, caption, cycles, opts } = segment, progress = i / n;
          const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
          const phase = progress * cycles % 1;
          window.motionLab.render(mode, clip, phase, { ...opts, progress, seconds: i / rate, sourceOnly: source });
          if (source) {
            const out = document.createElement('canvas');
            out.width = 648; out.height = 648;
            out.getContext('2d').drawImage(canvas, 62, 134, 864, 864, 0, 0, 648, 648);
            return out.toDataURL('image/jpeg', .98).split(',')[1];
          }
          ctx.font = '500 22px Arial, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#425464';
          ctx.fillText(caption, 600, 42);
          return canvas.toDataURL('image/jpeg', .98).split(',')[1];
        }, { segment, i, n, rate, source });
        if (!enc.stdin.write(Buffer.from(image, 'base64'))) await once(enc.stdin, 'drain');
        count++;
      }
    }
    enc.stdin.end();
    const [exit] = await done;
    if (exit !== 0) throw new Error('FFmpeg failed on ' + name);
    console.log(name, count, 'frames ·', (count / rate).toFixed(2), 'seconds');
  } finally { if (enc.exitCode == null) enc.kill(); }
}

mkdirSync(output, { recursive: true });
const staging = mkdtempSync(join(tmpdir(), 'relay-video-'));
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN,
  headless: true, args: ['--disable-background-networking', '--disable-sync', '--disable-gpu'] });
try {
  const path = join(staging, 'index.html');
  writeFileSync(path, demoPage(scene));
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  page.on('pageerror', error => console.error(error.message));
  await page.goto(pathToFileURL(path).href);
  await page.waitForFunction(() => window.motionLab);
  await page.evaluate(() => {
    window.motionLab.freeze();
    const canvas = document.querySelector('canvas');
    canvas.width = 1920; canvas.height = 1080;
  });
  const selected = name => args.length === 1 || args.slice(1).includes(name);
  if (selected('reference-run')) await render(page, 'reference-run', [shot('reference', 'run', 3, '')], true);
  for (const [name, shots] of Object.entries(movies)) {
    if (selected(name)) await render(page, name, shots);
  }
  if (selected('relay')) {
    const story = ['01-motion', '05-style', '08-build', '02-rig', '03-timing', '04-armor', '10-weapons',
      '09-magic', '06-review', '07-moves'];
    writeFileSync(join(output, 'movies.txt'), story.map(name => 'file ' + name + '.mp4').join('\n'));
    execFileSync('ffmpeg', ['-v', 'error', '-f', 'concat', '-i', 'movies.txt', '-c', 'copy',
      '-movflags', '+faststart', '-y', 'relay.mp4'], { cwd: output });
  }
} finally {
  await browser.close();
  rmSync(staging, { recursive: true, force: true });
}
