import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=(p)=>readFileSync(resolve(root,p),"utf8");
const catalog=JSON.parse(read("content/game-cover-source-catalog.json"));
const manifest=JSON.parse(read("content/game-artwork-manifest.json"));
const games=JSON.parse(read("content/restore-v1.json")).sections.find(x=>x.id==="game-library").games;

test("Catalog maps seven EU original scans to six game cards",()=>{
  assert.equal(catalog.schemaVersion,1);
  assert.equal(catalog.sources.length,7);
  assert.equal(catalog.output.length,6);
  assert.equal(games.length,6);
  assert.deepEqual(catalog.output.map(x=>x.slot),[1,2,3,4,5,6]);
  assert.deepEqual(manifest.artwork.map(x=>x.preparedFilename),
    catalog.output.map(x=>x.localFilename));
  for(const src of catalog.sources){
    assert.equal(src.region,"Europe");
    assert.equal(src.rightsStatus,"UNVERIFIED");
    assert.equal(src.publicUseAllowed,null);
    assert.match(src.imageReferenceUrl,/^https:\/\/thumbnails\.libretro\.com\//);
    assert.ok(src.catalogFilename.includes("(Europe)"));
  }
});

test("Pokémon card requires both original X and Y covers",()=>{
  assert.deepEqual(catalog.output[3].sources,["04a-pokemon-x.png","04b-pokemon-y.png"]);
  assert.notEqual(catalog.sources[3].imageReferenceUrl,catalog.sources[4].imageReferenceUrl);
});

test("Animal Crossing uses original New Leaf, not Welcome amiibo",()=>{
  const ac=catalog.sources.find(x=>x.gameKey==="animal-crossing-new-leaf");
  assert.ok(ac);
  assert.match(ac.catalogFilename,/New Leaf/);
  assert.doesNotMatch(ac.catalogFilename,/Welcome Amiibo/i);
});

test("No game artwork is committed and public-use clearance remains pending",()=>{
  const ignore=read(".gitignore");
  assert.match(ignore,/artwork\/source\//);
  assert.match(ignore,/artwork\/ready\//);
  assert.equal(manifest.assetPreparation.rightsStatus,"not-cleared-for-publication");
  assert.equal(manifest.assetPreparation.downloadableArtworkIncluded,false);
  assert.equal(catalog.legalReview.status,"NOT_CLEARED_FOR_PUBLICATION");
  const script=read("tools/prepare_game_covers.py");
  for(const forbidden of ["urllib", "requests.get", "subprocess.run", "http.client"]){
    assert.equal(script.includes(forbidden),false,"No remote download: "+forbidden);
  }
  assert.match(script,/--dry-run/);
  assert.match(script,/04-pokemon-x-y\.png/);
  assert.match(script,/IMPORT_MANIFEST\.json/);
});
