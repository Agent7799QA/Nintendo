import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=(name)=>readFileSync(resolve(root,name),"utf8");
const catalog=JSON.parse(read("content/game-cover-source-catalog.json"));
const script=read("tools/fetch_game_covers.py");

test("Fetcher reads seven exact public reference URLs without image binaries",()=>{
  assert.equal(catalog.sources.length,7);
  assert.deepEqual(catalog.sources.map(x=>x.localFilename),[
    "01-super-mario-3d-land.png", "02-mario-kart-7.png",
    "03-animal-crossing-new-leaf.png", "04a-pokemon-x.png",
    "04b-pokemon-y.png", "05-zelda-a-link-between-worlds.png",
    "06-fire-emblem-awakening.png"
  ]);
  for(const {imageReferenceUrl} of catalog.sources){
    const url=new URL(imageReferenceUrl);
    assert.equal(url.protocol,"https:");
    assert.equal(url.host,"thumbnails.libretro.com");
    assert.match(url.pathname,/\/Named_Boxarts\//);
  }
});
test("Fetcher limits downloads to verified HTTPS host and PNG files",()=>{
  assert.match(script,/class SafeRedirects/);
  assert.match(script,/parsed\.scheme != "https"/);
  assert.match(script,/parsed\.hostname != TRUSTED_HOST/);
  assert.match(script,/PNG_SIGNATURE/);
  assert.match(script,/MAX_BYTES = 6 \* 1024 \* 1024/);
  assert.match(script,/temp\.replace\(destination\)/);
  assert.match(script,/--dry-run/);
});
test("Original artwork is kept outside Git, not included in repository",()=>{
  const ignore=read(".gitignore");
  assert.match(ignore,/artwork\/source\//);
  assert.match(ignore,/artwork\/ready\//);
  assert.equal(catalog.legalReview.status,"NOT_CLEARED_FOR_PUBLICATION");
});

test("When Libretro DNS fails, fetcher supports a sparse GitHub mirror fallback",()=>{
  assert.match(script,/GITHUB_MIRROR = "https:\/\/github\.com\/libretro-thumbnails\/Nintendo_-_Nintendo_3DS\.git"/);
  assert.match(script,/def download_from_github\(sources:/);
  assert.match(script,/--filter=blob:none/);
  assert.match(script,/sparse-checkout", "set", "--no-cone"/);
  assert.match(script,/choices=\("auto", "libretro", "github"\)/);
  assert.match(script,/Trying GitHub mirror via sparse checkout/);
});

test("Mirror checkout validates every selected PNG before local writes",()=>{
  const preflight=script.slice(script.indexOf("def download_from_github("),script.indexOf("def main("));
  assert.ok(preflight.indexOf("if not data.startswith(PNG_SIGNATURE)") <
    preflight.indexOf("destination.mkdir(parents=True, exist_ok=True)"));
  assert.match(preflight,/mirror_file\.is_file\(\)/);
  assert.match(preflight,/size > MAX_BYTES/);
  assert.match(preflight,/staged\.replace\(target\)/);
});
