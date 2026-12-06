import test from 'node:test';
import assert from 'node:assert/strict';
import { renderDesign } from '../website/render.mjs';

const guid = (id) => {
  const [sessionID, localID] = id.split(':').map(Number);
  return { sessionID, localID };
};
const transform = (x = 0, y = 0) => ({ m00: 1, m01: 0, m02: x, m10: 0, m11: 1, m12: y });
const labels = [['532:196', 'Верхний экран'], ['532:203', 'Circle Pad'],
  ['532:184', 'Регулятор 3D'], ['532:191', 'Нижний экран']];

function fixture() {
  const layers = new Map(), children = new Map();
  const add = (id, parent, props = {}) => {
    const layer = { guid: guid(id), parentIndex: { guid: guid(parent) }, name: id, type: 'FRAME',
      size: { x: 10, y: 10 }, transform: transform(), ...props };
    layers.set(id, layer);
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(layer);
    return layer;
  };
  add('6:21', '0:1', { name: 'Frame 1', size: { x: 1920, y: 20491 } });
  for (const id of ['1:2', '34:9', '355:173', '64:155', '328:223', '328:162', '260:76',
    '316:142', '249:62', '336:152', '419:175', '260:75']) add(id, '6:21');
  add('532:180', '64:155', { type: 'ROUNDED_RECTANGLE', size: { x: 1051, y: 943 },
    transform: transform(435, 16), fillPaints: [{ type: 'IMAGE' }] });
  for (const [id, label] of labels) add(id, '64:155', { name: label, type: 'TEXT',
    textData: { characters: label }, fontSize: 20, fontName: { style: 'Regular' },
    derivedTextData: { glyphs: [], baselines: [
      { position: { x: 0, y: 12 }, width: 100, firstCharacter: 0, endCharacter: label.length },
    ] } });
  add('191:179', '249:62');
  const panel = add('304:407', '191:179', { type: 'INSTANCE', symbolData: { symbolID: guid('272:36') } });
  for (const id of ['272:36', '297:72', '272:35', '297:74', '272:37', '300:123']) {
    add(id, '272:38', { type: 'SYMBOL' });
  }
  return { meta: { file_name: '3DS' }, layers, children, archive: {}, blobs: [], panel };
}

test('the authored technical section embeds one live GLB in the model slot and keeps all four labels', () => {
  const design = fixture();
  const result = renderDesign(design);
  assert.match(result.artwork, /data-figma-node="532:180" transform="matrix\(1 0 0 1 435 16\)"/);
  assert.match(result.artwork, /<foreignObject width="1051" height="943">/);
  assert.match(result.artwork, /<model-viewer id="console3d" src="\.\/assets\/models\/nintendo-3ds\/Nintendo3DS_CleanInteractive\.glb"/);
  assert.equal((result.artwork.match(/id="console3d"/g) ?? []).length, 1);
  assert.doesNotMatch(result.artwork, /poster=|model-fallback|<image\b/);
  assert.equal(result.assets.size, 0);
  for (const [, label] of labels) assert.ok(result.artwork.includes(`>${label}</text>`));
});

test('each online panel is rendered once and the source instance selects the first visible state', () => {
  const design = fixture();
  design.panel.symbolData.symbolID = guid('297:74');
  const result = renderDesign(design);
  const variants = [...result.artwork.matchAll(/data-panel-state="([^"]+)"([^>]*)>/g)];
  assert.deepEqual(variants.map(([, id]) => id), ['272:36', '297:72', '272:35', '297:74', '272:37', '300:123']);
  assert.deepEqual(variants.filter(([, , attributes]) => !attributes.includes('hidden')).map(([, id]) => id), ['297:74']);
});
