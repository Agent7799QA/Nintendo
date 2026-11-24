import test from 'node:test';
import assert from 'node:assert/strict';
import { selectLayout, transformedBounds, resolveScrollTarget } from '../website/layout.mjs';

const guid = (id) => { const [sessionID, localID] = id.split(':').map(Number); return { sessionID, localID }; };
function source(name = '3DS') {
  const layers = new Map();
  const add = (id, parent, props = {}) => layers.set(id, { guid: guid(id), parentIndex: { guid: guid(parent) }, ...props });
  add('6:21', '0:1', { name: 'Frame 1', size: { x: 1920, y: name === '3DS' ? 21995 : 25999 } });
  add('64:155', '6:21');
  add('89:7', '64:155');
  add('64:159', '89:7', { type: 'VECTOR' });
  add('38:5', '64:155', { name: 'тут должна быть 3d модель' });
  add('355:169', '0:1', { name: 'Подвал учебного проекта', size: { x: 1920, y: 210 } });
  add('304:407', '191:179');
  for (const id of ['1:2','34:9','355:173','260:76','316:142','249:62','336:152']) add(id, '6:21');
  if (name !== '3DS') add('2008:70', '64:155');
  return { meta: { file_name: name }, layers };
}
test('audited Original selects its real contour, panel and separate footer', () => {
  const l = selectLayout(source());
  assert.equal(l.original, true);
  assert.equal(l.modelId, '64:159');
  assert.equal(l.onlinePanelId, '304:407');
  assert.equal(l.height, 22205);
  assert.equal(l.root.size.y, 21995);
  assert.equal(l.placeholderId, '38:5');
});
test('previous Development remains buildable without adding the Original footer', () => {
  const l = selectLayout(source('Nintendo 3DS — Development'));
  assert.equal(l.original, false);
  assert.equal(l.modelId, '2008:70');
  assert.equal(l.height, 25999);
  assert.equal(l.footer, null);
});
test('rejects an unrecognized or damaged snapshot rather than guessing geometry', () => {
  const d = source(); d.layers.delete('64:159');
  assert.throws(() => selectLayout(d), /Unrecognized/);
  assert.throws(() => selectLayout(source('other')), /Unrecognized/);
});
test('original footer routes resolve only documented missing destinations', () => {
  const d = source(), l = selectLayout(d);
  assert.equal(l.fallbackRoutes.size, 8);
  for (const [sourceId, expected] of l.fallbackRoutes) {
    assert.equal(resolveScrollTarget(l, d.layers, sourceId, '4294967295:4294967295'), expected);
  }
  assert.equal(resolveScrollTarget(l, d.layers, '338:234', '34:9'), '34:9');
  assert.throws(() => resolveScrollTarget(l, d.layers, 'unknown', 'bad'), /Navigation target missing/);
});
test('viewer uses axis-aligned bounds of the rotated author vector', () => {
  const b = transformedBounds({ size: { x: 544.2636108398438, y: 551.3665771484375 },
    transform: { m00: 0.9764159321784973, m01: -0.21589794754981995, m02: 365.8084716796875,
      m10: 0.21589794754981995, m11: 0.9764159321784973, m12: 6.547601222991943 } });
  assert.ok(Math.abs(b.width - 650.46657) < 0.001);
  assert.ok(Math.abs(b.height - 655.86851) < 0.001);
  assert.ok(Math.abs(b.x - 246.76956) < 0.001);
});
