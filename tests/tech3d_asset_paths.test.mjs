import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const directory=resolve(root,'assets/models/nintendo-3ds');
const glb=resolve(directory,'Nintendo3DS_CleanInteractive.glb');
const report=JSON.parse(readFileSync(resolve(directory,'report.json'),'utf8'));
const example=readFileSync(resolve(directory,'viewer.html'),'utf8');
const embed=readFileSync(resolve(root,'tilda/technical-3d-embed.html'),'utf8');

test('canonical GLB remains in assets/models/nintendo-3ds/',()=>{
  assert.ok(existsSync(glb),'Expected the canonical 3D asset at its new location');
  assert.equal(report.file,'Nintendo3DS_CleanInteractive.glb');
  assert.equal(statSync(glb).size,report.glb_bytes);
});

test('GLB format and metadata match report after parallel model builds',()=>{
  const buf=readFileSync(glb);
  assert.equal(buf.subarray(0,4).toString('ascii'),'glTF');
  assert.equal(buf.readUInt32LE(4),2);
  assert.equal(buf.readUInt32LE(8),buf.length);
  assert.equal(createHash('sha256').update(buf).digest('hex'),report.sha256);
  assert.ok(report.triangle_count>0);
});

test('repository viewer targets current GLB in the same directory',()=>{
  assert.match(example,/src=["']\.\/Nintendo3DS_CleanInteractive\.glb["']/);
});

test('Tilda embed uses canonical asset path and interactive model-viewer',()=>{
  assert.match(embed,/assets\/models\/nintendo-3ds\/Nintendo3DS_CleanInteractive\.glb/);
  assert.match(embed,/camera-controls/);
  assert.match(embed,/auto-rotate/);
  assert.match(embed,/REPLACE_WITH_PUBLIC_HTTPS_HOST/);
  assert.doesNotMatch(embed,/Nintendo3DS_Pristine_Interactive\.glb/);
});
