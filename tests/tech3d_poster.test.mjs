import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)), "..");
const code=readFileSync(resolve(root,"figma-plugin/code.js"),"utf8");
const plan=JSON.parse(readFileSync(resolve(root,"content/restore-v1.json"),"utf8"));
const poster={name:"poster_tech_780x700.png",mime:"image/png",size:6000,
 width:780,height:700,signature:"poster_tech_780x700.png:6000:42:780x700",base64:"mock"};

let nId=0;
function node(type,name,x=0,y=0,w=1920,h=975){
 const n={id:"mock"+ ++nId,type,name,x,y,width:w,height:h,
   children:[],fills:[{type:"SOLID"}],_plugin:{},
   getPluginData(key){return this._plugin[key]||"";},
   setPluginData(key,value){this._plugin[key]=value;},
   appendChild(c){this.children.push(c);c.parent=this;}
 };
 return n;
}
function setup(opts={}){
 nId=0;
 const main=node("FRAME","Frame 1",0,0,1920,25999);
 const tech=node("FRAME","тех строение",0,8072,1920,975);
 main.appendChild(tech);
 main.appendChild(node("FRAME","Как работает 3D — процессная инфографика"));
 main.appendChild(node("FRAME","Наследие и влияние — интегрированная секция"));
 const slot=node("RECTANGLE","Nintendo 3DS — реальные органы управления",566,162,opts.badWidth?800:780,700);
 tech.appendChild(slot);
 for(let i=1;i<=4;i++)tech.appendChild(node("RECTANGLE","Карточка органа управления "+i));
 if(opts.missingCard)tech.children.pop();
 if(opts.untrackedImage)slot.fills=[{type:"IMAGE",imageHash:"designer-hash"}];
 if(opts.confirmedImage)slot.fills=[{type:"IMAGE",imageHash:"d2571f34a972fa8751b3c29f540916008ae0dd20"}];
 const figma={
   fileKey:opts.original?"or24v6XvbkDh57DH6E1jqi":"JhR9nG7WtwFf4X34EdBsQt",
   currentPage:{children:[main]},showUI(){},ui:{postMessage(){}},
   base64Decode(){return new Uint8Array(6000);},
   createImage(){return {hash:"poster-hash",async getSizeAsync(){return {width:opts.badImageWidth?1024:780,height:700}}};}
 };
 const api=new Function("figma","__html__",code+"\nreturn {tech3dPreview,tech3dApply};")(figma,"");
 return {api,main,tech,slot};
}

test("preview is read-only and targets the accepted technical rectangle",()=>{
 const {api,slot,main}=setup();
 const report=api.tech3dPreview(plan,poster);
 assert.equal(report.readOnly,true);
 assert.equal(report.willChange,true);
 assert.equal(report.sectionName,"тех строение");
 assert.equal(report.x,566);
 assert.equal(report.y,162);
 assert.equal(report.width,780);
 assert.equal(report.height,700);
 assert.equal(report.preservedControlCards,4);
 assert.equal(report.currentPageHeight,25999);
 assert.equal(report.expectedPageHeight,25999);
 assert.equal(main.height,25999);
 assert.equal(slot.fills[0].type,"SOLID");
});

test("apply keeps all four control cards, section dimensions and page height",async()=>{
 const {api,main,tech,slot}=setup();
 const cards=tech.children.slice(1);
 const result=await api.tech3dApply(plan,poster);
 assert.equal(result.changed,true);
 assert.equal(slot.fills[0].type,"IMAGE");
 assert.equal(slot.fills[0].imageHash,"poster-hash");
 assert.equal(main.height,25999);
 assert.equal(tech.height,975);
 assert.equal(result.preservedControlCards,4);
 assert.equal(cards.length,4);
 cards.forEach((item,i)=>assert.equal(tech.children[i+1],item));
});

test("same input applied twice does not overwrite poster again",async()=>{
 const {api,slot}=setup();
 await api.tech3dApply(plan,poster);
 assert.equal(api.tech3dPreview(plan,poster).willChange,false);
 const before=slot.fills[0];
 const result=await api.tech3dApply(plan,poster);
 assert.equal(result.changed,false);
 assert.equal(slot.fills[0],before);
});

test("original immutable Figma is rejected",async()=>{
 const {api,slot}=setup({original:true});
 assert.throws(()=>api.tech3dPreview(plan,poster),/original Figma file/);
 await assert.rejects(()=>api.tech3dApply(plan,poster),/original Figma file/);
 assert.equal(slot.fills[0].type,"SOLID");
});

test("unknown designer illustration is not silently replaced",async()=>{
 const {api,slot}=setup({untrackedImage:true});
 assert.throws(()=>api.tech3dPreview(plan,poster),/untracked designer image/);
 await assert.rejects(()=>api.tech3dApply(plan,poster),/untracked designer image/);
 assert.equal(slot.fills[0].imageHash,"designer-hash");
});

test("missing fourth card blocks changes",async()=>{
 const {api,slot}=setup({missingCard:true});
 assert.throws(()=>api.tech3dPreview(plan,poster),/Control card 4 missing/);
 assert.equal(slot.fills[0].type,"SOLID");
});

test("changed placeholder geometry blocks changes",async()=>{
 const {api,slot}=setup({badWidth:true});
 assert.throws(()=>api.tech3dPreview(plan,poster),/changed geometry/);
 assert.equal(slot.fills[0].type,"SOLID");
});

test("incorrect PNG size is rejected",async()=>{
 const {api,slot}=setup();
 const invalid={...poster,width:1024};
 assert.throws(()=>api.tech3dPreview(plan,invalid),/PNG 780×700/);
 await assert.rejects(()=>api.tech3dApply(plan,invalid),/PNG 780×700/);
 assert.equal(slot.fills[0].type,"SOLID");
});

test("intrinsic PNG dimensions verified before fill assignment",async()=>{
 const {api,slot}=setup({badImageWidth:true});
 await assert.rejects(()=>api.tech3dApply(plan,poster),/intrinsic dimensions/);
 assert.equal(slot.fills[0].type,"SOLID");
});

test("verified existing Development illustration can be safely replaced",async()=>{
 const {api,main,tech,slot}=setup({confirmedImage:true});
 const oldHash=slot.fills[0].imageHash;
 const p=api.tech3dPreview(plan,poster);
 assert.equal(p.readOnly,true);
 assert.equal(p.willChange,true);
 assert.equal(p.existingImage[0],oldHash);
 assert.equal(slot.fills[0].imageHash,oldHash);
 const r=await api.tech3dApply(plan,poster);
 assert.equal(r.changed,true);
 assert.equal(tech.height,975);
 assert.equal(main.height,25999);
 assert.equal(slot.fills[0].imageHash,"poster-hash");
 assert.equal(api.tech3dPreview(plan,poster).willChange,false);
});
