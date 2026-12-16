#!/usr/bin/env node
// Optional offline browser integration test. See docs/verification.md.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { demoPage } from '../skills/rig-hero/scripts/demo/page.mjs';
import { demoScene } from '../skills/rig-hero/scripts/demo/scene.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root = mkdtempSync(join(tmpdir(), 'relay-browser-'));
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN,
  headless: true, args: ['--disable-background-networking', '--disable-sync', '--disable-gpu'] });
try {
  const pageFile = join(root, 'index.html');
  const scene = demoScene();
  writeFileSync(pageFile, demoPage(scene));
  for (const width of [1440, 390, 320]) {
    const errors = [];
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(-160)); });
    page.on('request', r => { if (/^https?:/.test(r.url())) errors.push('offline player made a network request'); });
    await page.goto(pathToFileURL(pageFile).href);
    await page.waitForFunction(() => window.motionLab);
    const button = label => page.getByRole('button', { name: label, exact: true });
    const save = async () => {
      const event = page.waitForEvent('download');
      await button('Save loadout').click();
      const file = await event;
      assert.equal(file.suggestedFilename(), 'relay-loadout.json');
      return JSON.parse(readFileSync(await file.path(), 'utf8'));
    };
    const check = async label => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width + ' ' + label);
      if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, label + '-' + width + '.png'), fullPage: true });
    };
    assert.ok(await button('Play').isVisible());
    await check('motion');
    await button('Bones').click();
    assert.equal(await button('Bones').getAttribute('aria-pressed'), 'true');
    await button('Jump').click();
    await page.keyboard.press('ArrowRight');
    assert.ok(Number(await page.locator('#scrub').inputValue()) > 0);
    await button('Play').click();
    await page.waitForFunction(() => Number(document.querySelector('#scrub').value) > 40);
    await button('Pause').click();
    await page.locator('#speed').selectOption('.25');
    await button('Timing').click();
    assert.equal(await button('Run').getAttribute('aria-pressed'), 'true');
    await button('Walk').click();
    await check('timing');
    await button('Bones').click();
    await page.locator('nav').getByText('Armor', { exact: true }).click();
    await button('Remove all').click();
    assert.equal(await button('Helmet').getAttribute('aria-pressed'), 'false');
    assert.ok(await button('Save loadout').isDisabled());
    await button('Helmet').click();
    await button('Boot').click();
    const subset = await save();
    assert.deepEqual(subset, { items: scene.loadout.items.filter(i => ['head', 'near-foot', 'far-foot'].includes(i.name)) });
    if (process.env.SHOTS) writeFileSync(join(process.env.SHOTS, 'mixed.json'), JSON.stringify(subset));
    await button('Equip all').click();
    assert.deepEqual(await save(), scene.loadout);
    await check('armor');
    const box = await page.locator('#stage').boundingBox();
    await page.mouse.click(box.x + 466 / 1200 * box.width, box.y + 469 / 675 * box.height);
    assert.equal(await button('Helmet').getAttribute('aria-pressed'), 'false');
    await button('Style').click();
    await check('style');
    await button('Build').click();
    for (const name of ['Source', 'Joints', 'Fit', 'Skeleton', 'Walk']) {
      await button(name).click();
      assert.equal(await button(name).getAttribute('aria-pressed'), 'true');
      await check('build-' + name);
    }
    await button('Weapons').click();
    assert.equal(await button('Star wand').getAttribute('aria-pressed'), 'true');
    const frozenFrame = await page.locator('#scrub').inputValue();
    const step = await page.locator('#stage').boundingBox();
    for (const [x, choice] of [[433, 'Crescent wand'], [433, 'Crescent wand'], [184, 'Star wand']]) {
      await page.mouse.click(step.x + x / 1200 * step.width, step.y + 250 / 675 * step.height);
      assert.equal(await button(choice).getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('#scrub').inputValue(), frozenFrame);
    }
    const star = await save();
    assert.deepEqual(star.items.at(-1), scene.weapons.star.item);
    assert.equal(star.items.at(-1).bone, 'near-hand');
    assert.deepEqual(star.review.pins, [scene.weapons.star.pin]);
    assert.deepEqual(star.review.separate, scene.weapons.star.separate);
    assert.ok(!star.items.some(i => i.name === 'head'));
    await check('star');
    await page.locator('nav').getByText('Armor', { exact: true }).click();
    await button('Equip all').click();
    await button('Weapons').click();
    await button('Crescent wand').click();
    await button('Run').click();
    const moon = await save();
    assert.deepEqual(moon.items, [...scene.loadout.items, scene.weapons.moon.item]);
    assert.deepEqual(moon.review.pins, star.review.pins);
    assert.equal(moon.review.seams.length, 2);
    if (process.env.SHOTS) writeFileSync(join(process.env.SHOTS, 'moon.json'), JSON.stringify(moon));
    await check('moon');
    await button('Bones').click();
    await check('moon-bones');
    await button('Bones').click();
    await button('Empty').click();
    assert.deepEqual(await save(), scene.loadout);
    await button('Magic').click();
    for (const name of ['Rest', 'Gather', 'Open palm', 'Starlight', 'Release']) {
      await button(name).click(); await check('magic-' + name);
    }
    await button('Starlight').click();
    assert.equal(await page.locator('#time').innerText(), '3.25 / 8.00 s');
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('#time').innerText(), '3.29 / 8.00 s');
    await button('Bones').click();
    await check('magic-bones');
    await button('Bones').click();
    await button('Review').click();
    await button('2 · Continuity').click();
    assert.equal(await page.locator('#scrub').inputValue(), '250');
    await page.keyboard.press('ArrowLeft');
    assert.ok(Number(await page.locator('#scrub').inputValue()) < 250);
    await button('3 · Contact').click();
    await check('review');
    assert.deepEqual(errors, []);
    console.log('Offline controls passed at', width, 'px.');
    await page.close();
  }
} finally {
  await browser.close();
  rmSync(root, { recursive: true, force: true });
}
