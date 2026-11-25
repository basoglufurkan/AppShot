// scripts/install.mjs against a throwaway HOME: symlinks are created and removed, a real folder at a target is
// someone's own copy and is never deleted, and --uninstall --project also removes that repo's Cursor rule.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { tmp, ROOT } from './_helpers.mjs';

const install = (home, args = []) => spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'install.mjs'), ...args], { encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home } });
const isLink = (p) => { try { return fs.lstatSync(p).isSymbolicLink(); } catch { return false; } };

test('--uninstall removes our symlinks but never a real folder', () => {
  const home = tmp('home');
  const claude = path.join(home, '.claude', 'skills', 'appshot'), codex = path.join(home, '.codex', 'skills', 'appshot');
  fs.mkdirSync(claude, { recursive: true });
  fs.writeFileSync(path.join(claude, 'SKILL.md'), 'my own copy');
  const r1 = install(home);
  assert.equal(r1.status, 0, r1.stderr);
  assert.ok(isLink(codex), 'codex link created');
  assert.ok(!isLink(claude), 'real folder not replaced by a link');
  const r2 = install(home, ['--uninstall']);
  assert.equal(r2.status, 0, r2.stderr);
  assert.equal(fs.readFileSync(path.join(claude, 'SKILL.md'), 'utf8'), 'my own copy');
  assert.match(r2.stderr, /not a symlink — left untouched/);
  assert.ok(!fs.existsSync(codex) && !isLink(codex), 'codex link removed');
});

test('--uninstall --project removes the repo link and its Cursor rule', () => {
  const home = tmp('home'), app = tmp('app');
  const link = path.join(app, '.claude', 'skills', 'appshot'), rule = path.join(app, '.cursor', 'rules', 'appshot.mdc');
  assert.equal(install(home, ['--project', app]).status, 0);
  assert.ok(isLink(link) && fs.existsSync(rule));
  const r = install(home, ['--uninstall', '--project', app]);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(!isLink(link) && !fs.existsSync(rule));
  assert.ok(fs.existsSync(path.join(ROOT, 'SKILL.md')), 'the skill folder the links pointed to is still there');
});
