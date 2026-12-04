// Right-to-left locales (Arabic, Hebrew): the text runs right to left inside each frame, but the canvas stays LTR.
// Real bug: <html dir="rtl"> flipped the page's scroll origin, so the per-slot capture (clip at x 0 after moving the
// strip) grabbed the same frame for every shot of an Arabic set.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { compose } from '../engine/compose.mjs';
import { loadPlan, renderPlan } from '../engine/render.mjs';
import { findChrome } from '../engine/lib/cdp.mjs';
import { workspace } from './_helpers.mjs';

const shots = [
  { id: 'one', layout: 'hero-device', background: '#C0392B', headline: { 'en-US': 'One', 'ar-SA': 'تمارين **تناسبك**' } },
  { id: 'two', layout: 'hero-device', background: '#27AE60', headline: { 'en-US': 'Two', 'ar-SA': 'تابع **تقدمك**' } },
  { id: 'three', layout: 'hero-device', background: '#2980B9', headline: { 'en-US': 'Three', 'ar-SA': 'كل **يوم**' } },
];
const ws = () => workspace({ locales: ['en-US', 'ar-SA'], shots });

test('compose: the page stays LTR, every slot carries the locale direction', async () => {
  const { html } = await compose({ plan: loadPlan(path.join(ws(), 'plan.json')), sizeId: 'iphone-6.9', locale: 'ar-SA' });
  assert.ok(html.includes('<html lang="ar-SA" dir="ltr">'), 'the page root stays LTR');
  assert.equal((html.match(/<section class="slot" dir="rtl"/g) || []).length, 3);
  const en = (await compose({ plan: loadPlan(path.join(ws(), 'plan.json')), sizeId: 'iphone-6.9', locale: 'en-US' })).html;
  assert.equal((en.match(/<section class="slot" dir="ltr"/g) || []).length, 3);
});

test('render: every shot of an Arabic set is its own frame', { skip: !findChrome() && 'no Chrome' }, async () => {
  const plan = loadPlan(path.join(ws(), 'plan.json'));
  const report = await renderPlan({ plan, sizes: ['iphone-6.9'], locales: ['ar-SA'], scale: 0.25, quiet: true });
  const files = report.jobs[0].files;
  assert.equal(files.length, 3);
  const hashes = new Set(files.map((f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex')));
  assert.equal(hashes.size, 3, 'each slot must be captured, not the first one three times');
});
