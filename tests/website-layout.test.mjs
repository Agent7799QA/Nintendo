import test from 'node:test';
import assert from 'node:assert/strict';
import { selectLayout, resolveScrollTarget } from '../website/layout.mjs';

const guid = (id) => {
  const [sessionID, localID] = id.split(':').map(Number);
  return { sessionID, localID };
};

function source() {
  const layers = new Map();
  const children = new Map();
  const add = (id, parent, props = {}) => {
    const layer = { guid: guid(id), parentIndex: { guid: guid(parent) }, ...props };
    layers.set(id, layer);
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(layer);
  };
  add('6:21', '0:1', { name: 'Frame 1', size: { x: 1920, y: 20491 } });
  for (const id of ['1:2', '34:9', '355:173', '64:155', '328:223', '328:162', '260:76',
    '316:142', '249:62', '336:152', '419:175', '260:75']) add(id, '6:21');
  add('532:180', '64:155', { name: 'Nintendo 3DS — реальные органы управления',
    fillPaints: [{ type: 'IMAGE' }] });
  add('191:179', '249:62');
  add('304:407', '191:179', { type: 'INSTANCE', symbolData: { symbolID: guid('272:36') } });
  for (const id of ['272:36', '297:72', '272:35', '297:74', '272:37', '300:123']) {
    add(id, '272:38', { type: 'SYMBOL' });
  }
  return { meta: { file_name: '3DS' }, layers, children };
}

test('December desktop uses the new model slot and the footer already on the artboard', () => {
  const d = source();
  const l = selectLayout(d);
  assert.equal(l.rootId, '6:21');
  assert.equal(l.modelId, '532:180');
  assert.equal(l.onlinePanelId, '304:407');
  assert.equal(l.height, 20491);
});

test('rejects either old desktop snapshot and an incomplete current design', () => {
  for (const height of [21995, 25999]) {
    const d = source();
    d.layers.get('6:21').size.y = height;
    assert.throws(() => selectLayout(d), /Unrecognized/);
  }
  const d = source();
  d.layers.delete('532:180');
  assert.throws(() => selectLayout(d), /Unrecognized/);
  d.layers.delete('419:175');
  assert.throws(() => selectLayout(d), /Unrecognized/);
});

test('only navigation targets on the current desktop can become anchors', () => {
  const d = source();
  const l = selectLayout(d);
  assert.equal(resolveScrollTarget(l, d.layers, '338:234', '34:9'), '34:9');
  assert.equal(resolveScrollTarget(l, d.layers, '419:185', '316:142'), '316:142');
  assert.throws(() => resolveScrollTarget(l, d.layers, '419:179', '272:36'), /outside desktop/);
  assert.throws(() => resolveScrollTarget(l, d.layers, '419:179', 'bad'), /target missing/);
});
