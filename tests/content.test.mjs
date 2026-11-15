import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');
const plan = JSON.parse(read('content/restore-v1.json'));
const manifest = JSON.parse(read('figma-plugin/manifest.json'));

test('Plan is targeted only at Development file', () => {
  assert.equal(plan.schemaVersion, 1);
  assert.equal(plan.targetFileKey, 'JhR9nG7WtwFf4X34EdBsQt');
  assert.notEqual(plan.targetFileKey, 'or24v6XvbkDh57DH6E1jqi');
});

test('Content contains all required sections with stable unique IDs', () => {
  assert.deepEqual(plan.sections.map((x) => x.id), [
    'new-3ds-2014',
    'ctr001-specifications',
    'game-library',
    'online-service-closure',
  ]);
  assert.equal(new Set(plan.sections.map((s) => s.id)).size, 4);
  for (const s of plan.sections) {
    assert.ok(s.anchorName.length);
    assert.ok(s.title.length);
    assert.ok(s.height >= 450 && s.height <= 2800);
  }
});

test('Restoration covers source-history, specs, games, and service sunset', () => {
  assert.equal(plan.sections[0].highlights.length, 4);
  assert.equal(plan.sections[1].rows.length, 16);
  assert.match(plan.sections[1].compatibility, /Nintendo DS/);
  assert.equal(plan.sections[2].games.length, 6);
  assert.equal(plan.sections[3].milestones.length, 3);
});

test('Figma manifest uses a local-only plugin, no external host', () => {
  assert.equal(manifest.main, 'code.js');
  assert.equal(manifest.ui, 'ui.html');
  assert.deepEqual(manifest.networkAccess.allowedDomains, ['none']);
  assert.ok(read('figma-plugin/code.js').includes('TARGET_FILE_KEY'));
  assert.ok(read('figma-plugin/code.js').includes('assertSafeTarget'));
});
