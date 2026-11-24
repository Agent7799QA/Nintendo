import { inflateRawSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import { decompress } from 'fzstd';
import { compileSchema, decodeBinarySchema } from 'kiwi-schema';

export const nodeId = (guid) => guid && `${guid.sessionID}:${guid.localID}`;

export function loadDesign(bytes) {
  const archive = unzipSync(bytes);
  const meta = JSON.parse(Buffer.from(archive['meta.json']).toString());
  const canvas = Buffer.from(archive['canvas.fig']);
  if (canvas.toString('ascii', 0, 8) !== 'fig-kiwi') {
    throw new Error('Expected a Figma local copy.');
  }

  function readChunk(offset) {
    const begin = offset + 4;
    const end = begin + canvas.readUInt32LE(offset);
    if (end > canvas.length) throw new Error('Truncated Figma data.');
    const bytes = canvas.subarray(begin, end);
    const decoded = bytes.readUInt32LE(0) === 0xfd2fb528
      ? decompress(bytes)
      : inflateRawSync(bytes);
    return { decoded, end };
  }

  const schema = readChunk(12);
  const message = compileSchema(decodeBinarySchema(schema.decoded))
    .decodeMessage(readChunk(schema.end).decoded);

  const layers = new Map();
  const children = new Map();
  for (const layer of message.nodeChanges) {
    if (layer.phase === 'REMOVED') continue;
    layers.set(nodeId(layer.guid), layer);
    const parent = nodeId(layer.parentIndex?.guid);
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(layer);
  }
  for (const siblings of children.values()) {
    siblings.sort((a, b) => {
      const left = a.parentIndex?.position ?? '';
      const right = b.parentIndex?.position ?? '';
      return left < right ? -1 : left > right ? 1 : 0;
    });
  }
  return { meta, archive, layers, children, blobs: message.blobs };
}

const pathCommands = [['Z', 0], ['M', 2], ['L', 2], ['Q', 4], ['C', 6]];

export function svgPath(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const commands = [];
  let offset = 0;
  while (offset < bytes.length) {
    const operation = pathCommands[bytes[offset++]];
    if (!operation) throw new Error('Unknown Figma path command.');
    const [letter, coordinateCount] = operation;
    const coordinates = [];
    for (let i = 0; i < coordinateCount; i++) {
      coordinates.push(number(view.getFloat32(offset, true)));
      offset += 4;
    }
    if (letter !== 'Z' || commands.length) {
      commands.push(letter + coordinates.join(' '));
    }
  }
  return commands.join(' ');
}

export const number = (value) => Number(value.toFixed(5));
export const xml = (value) => String(value).replace(/[&<>"']/g,
  (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

export function matrix(transform) {
  if (!transform) return '';
  const { m00, m01, m02, m10, m11, m12 } = transform;
  return `matrix(${[m00, m10, m01, m11, m02, m12].map(number).join(' ')})`;
}

export function inverse(t) {
  const determinant = t.m00 * t.m11 - t.m01 * t.m10;
  if (!determinant) throw new Error('Singular Figma paint transform.');
  return {
    m00: t.m11 / determinant,
    m01: -t.m01 / determinant,
    m10: -t.m10 / determinant,
    m11: t.m00 / determinant,
    m02: (t.m01 * t.m12 - t.m11 * t.m02) / determinant,
    m12: (t.m10 * t.m02 - t.m00 * t.m12) / determinant,
  };
}
