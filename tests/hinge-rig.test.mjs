import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readGlb, rigHinge, auditHinge } from '../assets/models/nintendo-3ds/hinge-rig.mjs';
import { auditSections } from '../assets/models/nintendo-3ds/hinge-clearance.mjs';
const source=readFileSync(new URL('../assets/models/nintendo-3ds/Nintendo3DS_CleanInteractive.glb',import.meta.url));
test('hinge prototype preserves original mesh metadata and binary geometry',()=>{
 const r=rigHinge(source),a=auditHinge(source,r.bytes);
 assert.equal(a.meshes,127);assert.equal(a.lidParts,46);assert.ok(a.sourceBinPreserved);assert.ok(a.meshMetadataPreserved);assert.ok(a.allOriginalNodesReachable);
});
test('hinge animation targets the shared pivot and retains the corrected open lid pose',()=>{
 const r=rigHinge(source),a=auditHinge(source,r.bytes);
 assert.equal(a.animation,'LidClose');assert.equal(a.animationTarget,'lid_hinge_pivot');assert.ok(Math.abs(a.closedRotationDeg-109)<.0001);assert.ok(a.openPoseMaxErrorM<1e-8);assert.ok(Math.abs(a.openPoseOffsetMm[1]-4)<1e-8);assert.ok(Math.abs(a.openPoseOffsetMm[2]+6)<1e-8);
});
test('sampled front region clears base controls throughout 0–109 degrees',()=>{
 const r=rigHinge(source),a=auditHinge(source,r.bytes);
 assert.ok(a.frontRegionClearanceMm>0);assert.ok(Math.abs(a.closedZBoundsMm[1]-37)<.01);
});
test('rejects invalid or already rigged model',()=>{
 assert.throws(()=>rigHinge(new Uint8Array(28)));assert.throws(()=>rigHinge(rigHinge(source).bytes),/Unrecognized/);
});

test('section sweep clears chassis and controls with connected hinge',()=>{
 const a=auditSections(rigHinge(source).bytes);
 assert.equal(a.angles,110);assert.equal(a.pairs,783);assert.equal(a.sections,5481);assert.deepEqual(a.intersections,[]);assert.ok(a.contacts.every(c=>c.mountOverlapMm>0&&c.tabOverlapMm>0));
});
