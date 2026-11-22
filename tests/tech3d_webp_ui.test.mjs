import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const html=readFileSync(resolve(root,"figma-plugin/ui.html"),"utf8");
const start=html.indexOf("    async function prepareTechPoster(f) {");
const end=html.indexOf("    let group11RequestId",start);
assert.ok(start>=0 && end>start,"Missing WebP helper");
const helper=html.slice(start,end);
function mockedSource(w=1024,h=768){
 const calls=[];
 const canvas={width:0,height:0,getContext(){return {fillStyle:"",fillRect(...args){calls.push(["fill",...args]);},drawImage(...args){calls.push(["draw",...args]);}};},
  toBlob(callback,mime){assert.equal(mime,"image/png");callback({size:68000,type:"image/png"});}};
 class Img {naturalWidth=w; naturalHeight=h;set src(v){this.onload();}}
 const URL={createObjectURL(){return "blob:test";},revokeObjectURL(){calls.push(["revoke"]);}};
 const document={createElement(type){assert.equal(type,"canvas");return canvas;}};
 const fn=new Function("URL","Image","document",helper+String.fromCharCode(10)+"return prepareTechPoster;")(URL,Img,document);
 return {fn,calls,canvas};
}
test("v2 WebP converts to 780x700 PNG without cropping",async()=>{
 const {fn,calls,canvas}=mockedSource();
 const p=await fn({name:"poster_v2.webp",size:19878,type:"image/webp",lastModified:12});
 assert.equal(p.meta.name,"poster_tech_780x700.png");
 assert.equal(p.meta.sourceName,"poster_v2.webp");
 assert.equal(p.meta.mime,"image/png");
 assert.equal(p.meta.width,780);assert.equal(p.meta.height,700);
 assert.equal(canvas.width,780);assert.equal(canvas.height,700);
 const draw=calls.find(c=>c[0]==="draw");assert.ok(draw);
 const [x,y,dw,dh]=draw.slice(2);
 assert.ok(x>=0&&y>=0&&dw<=780&&dh<=700);
 assert.equal(calls.filter(c=>c[0]==="revoke").length,1);
});
test("exact size PNG is reused without new image encoding",async()=>{
 const {fn,calls}=mockedSource(780,700);
 const input={name:"poster_tech_780x700.png",type:"image/png",size:20000,lastModified:1};
 const p=await fn(input);assert.equal(p.blob,input);
 assert.equal(calls.filter(c=>c[0]==="draw").length,0);
});
test("invalid direct PNG dimensions rejected",async()=>{
 const {fn}=mockedSource(1024,768);
 await assert.rejects(()=>fn({name:"bad.png",type:"image/png",size:14000,lastModified:1}),/PNG должен иметь точный размер/);
});
