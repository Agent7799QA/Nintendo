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

test('Development file is guarded by two unique frame names when fileKey is unavailable', () => {
  const code = read('figma-plugin/code.js');
  assert.match(code, /assertDevelopmentSignature\(main\)/);
  assert.match(code, /Наследие и влияние — интегрированная секция/);
  assert.match(code, /Как работает 3D — процессная инфографика/);
});

test('Local plugin exposes a read-only QA audit route', () => {
  const code = read('figma-plugin/code.js');
  const ui = read('figma-plugin/ui.html');
  assert.match(code, /function audit\(plan\)/);
  assert.match(code, /message.action === "audit"/);
  assert.match(ui, /id="audit"/);
  assert.match(ui, /QA AUDIT:/);
});

test('QA path does not call mutation helpers', () => {
  const code = read('figma-plugin/code.js');
  const start = code.indexOf('function audit(plan) {');
  const end = code.indexOf('async function integrate(plan) {', start);
  assert.ok(start >= 0 && end > start);
  const body = code.slice(start, end);
  for (const forbidden of ['createSection(', 'addText(', 'addRect(', '.resize(', '.remove(', 'await prepareFonts(']) {
    assert.equal(body.includes(forbidden), false, forbidden + ' cannot appear in read-only audit');
  }
});

test('Artwork importer has a read-only preview and requires all six files', () => {
  const script = read('figma-plugin/code.js');
  assert.match(script, /function previewArtwork\(plan, files\)/);
  assert.match(script, /function validateArtworkFiles\(files, expectBytes\)/);
  assert.match(script, /files\.length !== 6/);
  assert.match(script, /ALLOWED_ARTWORK_MIMES/);
  assert.match(script, /getSizeAsync\(\)/);
  assert.match(script, /figma\.base64Decode/);
});

test('Import is triggered only from approved local files in plugin UI', () => {
  const ui = read('figma-plugin/ui.html');
  assert.match(ui, /type = "file"/);
  assert.match(ui, /action:"preview-artwork"/);
  assert.match(ui, /action:"import-artwork"/);
  assert.match(ui, /artworkPreviewValid && !artworkApprove\.checked|!artworkPreviewValid \|\| !artworkApprove\.checked/);
});

test('Gallery layout preserves text and uses actual images with FIT mode', () => {
  const script = read('figma-plugin/code.js');
  assert.match(script, /scaleMode: "FIT"/);
  assert.match(script, /GALLERY_COMPACT_HEIGHT = 1080/);
  assert.match(script, /item\.placeholder\.visible = false/);
  assert.doesNotMatch(script.slice(script.indexOf('async function importArtwork')), /\.characters\s*=/);
});

test('Artwork UI provides local thumbnails and discards stale preview replies', () => {
  const backend = read('figma-plugin/code.js');
  const ui = read('figma-plugin/ui.html');
  assert.match(ui, /className = "cover-thumb"/);
  assert.match(ui, /URL\.createObjectURL\(file\)/);
  assert.match(ui, /URL\.revokeObjectURL/);
  assert.match(ui, /artworkSelectionSignature/);
  assert.match(ui, /msg\.requestId !== artworkPreviewRequestId/);
  assert.match(backend, /requestId: message\.requestId/);
});

test('Import requires metadata matching the last approved preview', () => {
  const ui = read('figma-plugin/ui.html');
  assert.match(ui, /artworkApprovedSignature !== originalSignature/);
  assert.match(ui, /invalidateArtworkPreview\(\)/);
});

test('Desktop compaction is opt-in, separate from artwork import and mobile layout',()=>{
  const script=read('figma-plugin/code.js');
  const ui=read('figma-plugin/ui.html');
  assert.match(script,/function previewDesktopGallery\(plan\)/);
  assert.match(script,/async function compactDesktopGallery\(plan\)/);
  assert.match(script,/DESKTOP_GALLERY_HEIGHT = 900/);
  assert.match(script,/DESKTOP_CARD_HEIGHT = 310/);
  assert.match(ui,/id="preview-desktop"/);
  assert.match(ui,/id="desktop-approve"/);
  assert.match(ui,/id="apply-desktop"/);
  assert.match(ui,/!desktopPreviewReady \|\|/);
  assert.match(ui,/!desktopApprove\.checked/);
  assert.doesNotMatch(script,/mobileGallery|responsiveMobile/i);
});
