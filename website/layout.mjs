import { nodeId } from './figma.mjs';

const rootId = '6:21';
const technicalId = '64:155';
const navbarId = '260:75';
const originalFooterId = '355:169';
const originalModelId = '64:159';
const originalPlaceholderId = '38:5';
const originalFooterRoutes = new Map([
  ['419:179', '1:2'], ['419:181', '34:9'], ['419:182', '355:173'],
  ['419:183', technicalId], ['419:184', '260:76'], ['419:185', '316:142'],
  ['419:186', '249:62'], ['419:187', '336:152'],
]);

// The exported source is an input, not a file to modify or publish.
export function selectLayout(design) {
  const { meta, layers } = design;
  const root = layers.get(rootId);
  const parent = (id) => nodeId(layers.get(id)?.parentIndex?.guid);
  if (root?.name !== 'Frame 1' || root.size?.x !== 1920 || parent(technicalId) !== rootId) {
    throw new Error('Expected the Nintendo 3DS desktop frame.');
  }
  if (meta.file_name === 'Nintendo 3DS — Development' && parent('2008:70') === technicalId) {
    return { rootId, root, navbarId, modelId: '2008:70', onlinePanelId: '2070:182', original: false,
      height: root.size.y, footer: null, fallbackRoutes: new Map(), historyPoints: new Map([
        ['156:158', '2004–2009'], ['156:196', '2010'], ['156:233', '2011'],
      ]) };
  }
  const model = layers.get(originalModelId);
  const footer = layers.get(originalFooterId);
  if (meta.file_name !== '3DS' || root.size.y !== 21995 || model?.type !== 'VECTOR' ||
      parent(parent(originalModelId)) !== technicalId || parent(originalPlaceholderId) !== technicalId ||
      layers.get(originalPlaceholderId)?.name !== 'тут должна быть 3d модель' ||
      footer?.name !== 'Подвал учебного проекта' || footer.size?.x !== root.size.x ||
      parent(originalFooterId) !== parent(rootId) || !layers.has('304:407')) {
    throw new Error('Unrecognized Nintendo 3DS source snapshot; audit the layout before building.');
  }
  return { rootId, root, navbarId, modelId: originalModelId, onlinePanelId: '304:407', original: true,
    placeholderId: originalPlaceholderId, height: root.size.y + footer.size.y, footer,
    fallbackRoutes: originalFooterRoutes, historyPoints: new Map() };
}

export function transformedBounds(layer) {
  const { m00, m01, m02, m10, m11, m12 } = layer.transform;
  const { x: width, y: height } = layer.size;
  const xs = [m02, m02 + m00 * width, m02 + m01 * height, m02 + m00 * width + m01 * height];
  const ys = [m12, m12 + m10 * width, m12 + m11 * height, m12 + m10 * width + m11 * height];
  return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

export function resolveScrollTarget(layout, layers, sourceId, targetId) {
  if (layers.has(targetId)) return targetId;
  const fallback = layout.fallbackRoutes.get(sourceId);
  if (!fallback || !layers.has(fallback)) throw new Error(`Navigation target missing: ${sourceId} -> ${targetId}`);
  return fallback;
}
