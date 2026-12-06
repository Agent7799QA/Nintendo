import { nodeId } from './figma.mjs';

const rootId = '6:21';
const navbarId = '260:75';
const modelId = '532:180';
const onlinePanelId = '304:407';

const sections = ['1:2', '34:9', '355:173', '64:155', '328:223', '328:162',
  '260:76', '316:142', '249:62', '336:152', '419:175'];

// Button instances in the shared online navigation and their corresponding panels.
export const onlineTabs = new Map([
  ['260:227', '272:36'], // StreetPass
  ['260:231', '297:72'], // SpotPass
  ['260:235', '272:35'], // eShop
  ['260:238', '297:74'], // Miiverse
  ['260:248', '272:37'], // StreetPass Mii Plaza
  ['304:172', '300:123'], // Мультиплеер
]);
export const onlineNavbarId = '300:153';

// The compact variants are stored outside the original component sets.
export const historyStates = new Map([
  ['156:158', ['49:73', '49:76']],
  ['156:196', ['45:28', '45:31']],
  ['329:266', ['156:209', '156:212']],
  ['329:304', ['156:78', '156:81']],
  ['329:327', ['223:37', '223:40']],
  ['329:345', ['156:251', '156:254']],
]);

export function selectLayout({ meta, layers }) {
  const parent = (id) => nodeId(layers.get(id)?.parentIndex?.guid);
  const root = layers.get(rootId);
  const model = layers.get(modelId);
  const panel = layers.get(onlinePanelId);
  const panels = [...onlineTabs.values()];
  if (meta.file_name !== '3DS' || root?.name !== 'Frame 1' ||
      root.size?.x !== 1920 || root.size?.y !== 20491 ||
      ![...sections, navbarId].every((id) => parent(id) === rootId) ||
      parent(modelId) !== '64:155' || !model.fillPaints?.some((paint) => paint.type === 'IMAGE') ||
      parent(parent(onlinePanelId)) !== '249:62' || panel?.type !== 'INSTANCE' ||
      !panels.includes(nodeId(panel.symbolData?.symbolID)) ||
      !panels.every((id) => parent(id) === '272:38' && layers.get(id)?.type === 'SYMBOL')) {
    throw new Error('Unrecognized Nintendo 3DS layout. Use the December 5, 2026 3DS(4).fig export.');
  }
  return { rootId, root, navbarId, modelId, onlinePanelId, height: root.size.y };
}

export function resolveScrollTarget(layout, layers, sourceId, targetId) {
  let layer = layers.get(targetId);
  if (!layer) throw new Error(`Navigation target missing: ${sourceId} -> ${targetId}`);
  while (layer) {
    if (nodeId(layer.guid) === layout.rootId) return targetId;
    layer = layers.get(nodeId(layer.parentIndex?.guid));
  }
  throw new Error(`Navigation target outside desktop: ${sourceId} -> ${targetId}`);
}
