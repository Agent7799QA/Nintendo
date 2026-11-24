import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const base=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const script=readFileSync(resolve(base,"figma-plugin/code.js"),"utf8");
const plan=JSON.parse(readFileSync(resolve(base,"content/restore-v1.json"),"utf8"));
const games=plan.sections.find(s=>s.id==="game-library").games;
const files=games.map((_,index)=>({index,name:"cover-"+index+".png",mime:"image/png",size:3,width:600,height:900,base64:"AQID"}));

function node(type,name,y=0,h=400,characters=""){
  const n={type,name,id:"mock-"+name,x:0,y,width:1920,height:h,characters,children:[],fills:[{type:"SOLID"}],
    visible:true,fontSize:20,textAutoResize:"NONE",fontName:{family:"Inter",style:"Regular"},
    resize(w,z){this.width=w;this.height=z;},setPluginData(){},
    clone(){
      const sample=node(this.type,this.name,this.y,this.height,this.characters);
      sample.width=this.width; sample.fontSize=this.fontSize;
      sample.textAutoResize=this.textAutoResize;
      if(this.parent) add(this.parent,sample);
      // Figma recalculates layout when textAutoResize becomes HEIGHT.
      Object.defineProperty(sample,"textAutoResize",{
        get(){return this._autoResize || "NONE";},
        set(value){
          this._autoResize=value;
          if(value==="HEIGHT"){
            const charsPerLine=Math.max(8,Math.floor(this.width/(this.fontSize*0.53)));
            this.height=Math.ceil(this.characters.length/charsPerLine)*Math.ceil(this.fontSize*1.35);
          }
        }
      });
      return sample;
    },
    remove(){
      if(this.parent){
        const i=this.parent.children.indexOf(this);
        if(i>=0)this.parent.children.splice(i,1);
      }
    }
  };
  return n;
}
function add(p,n){p.children.push(n);n.parent=p;return n;}
function setup(){
  const main=node("FRAME","Frame 1",0,24973);
  const entries=[["интро",0,1056],["история 3",6288,1024],["RESTORE | new-3ds-2014",7312,760],
    ["тех особенности",9047,1085],["RESTORE | ctr001-specifications",10132,1130],
    ["Как работает 3D — процессная инфографика",11262,1080],
    ["Group 15",12342,4333],["RESTORE | game-library",16675,1390],
    ["Group 11",18065,2848],["RESTORE | online-service-closure",20913,860],
    ["Наследие и влияние — интегрированная секция",21773,3200]];
  for(const [name,y,h] of entries)add(main,node("FRAME",name,y,h));
  const gal=main.children.find(n=>n.name==="RESTORE | game-library");
  add(gal,node("TEXT","Header",94,50,"Игры Nintendo 3DS · Галерея"));
  games.forEach((g,i)=>{
    const card=add(gal,node("FRAME","Game "+(i+1)+" — "+g.title,205+Math.floor(i/3)*558,522));
    const slot=add(card,node("RECTANGLE","Game illustration slot "+(i+1),24,150));
    slot.width=487;
    add(card,node("TEXT","Placeholder",78,30,"Место для обложки игры"));
    add(card,node("TEXT","Title",202,70,g.title));
    add(card,node("TEXT","Description",273,150,g.description));
  });
  for(const s of plan.sections){
    if(s.kind==="games")continue;
    const section=main.children.find(n=>n.name==="RESTORE | "+s.id);
    const count={story:6,specs:35,timeline:11}[s.kind];
    for(let i=0;i<count;i++)add(section,node("TEXT","Filler",10+i*22,18,"Original data"));
  }
  const figma={showUI(){},ui:{postMessage(){}},fileKey:null,currentPage:{children:[main]},
    loadFontAsync:async()=>{},base64Decode:()=>Uint8Array.from([1,2,3]),
    createImage:()=>({hash:"image-sha",getSizeAsync:async()=>({width:600,height:900})})};
  const api=new Function("figma","__html__",script+
    "\nreturn {analyze,audit,previewArtwork,importArtwork,previewDesktopGallery,compactDesktopGallery};")(figma,"");
  return {main,gal,api};
}

test("image preview validates six files and does not change Figma",()=>{
  const {main,api}=setup();
  assert.equal(api.previewArtwork(plan,files).missingCovers,6);
  assert.equal(main.height,24973);
  assert.throws(()=>api.previewArtwork(plan,files.slice(0,5)),/six game cards/);
  const bad=files.map(f=>({...f}));
  bad[0].mime="image/webp";
  assert.throws(()=>api.previewArtwork(plan,bad),/PNG or JPEG/);
});
test("import adds six images, preserves titles and compacts by 310px",async()=>{
  const {main,gal,api}=setup();
  const result=await api.importArtwork(plan,files);
  assert.equal(result.imported,6);
  assert.equal(main.height,24663);
  assert.equal(gal.height,1080);
  const cards=gal.children.filter(n=>n.name.startsWith("Game "));
  cards.forEach((c,i)=>{
    assert.equal(c.children[0].fills[0].type,"IMAGE");
    assert.equal(c.children[0].fills[0].scaleMode,"FIT");
    assert.equal(c.children[1].visible,false);
    assert.equal(c.children[2].characters,games[i].title);
    assert.equal(c.children[3].characters,games[i].description);
  });
  assert.equal(api.audit(plan).pendingGameIllustrations,0);
  const repeated=await api.importArtwork(plan,files);
  assert.equal(repeated.changed,false);
  assert.equal(main.height,24663);
});
test("original document without Development-only signatures is rejected",()=>{
  const {main,api}=setup();
  main.children=main.children.filter(n=>!n.name.includes("инфографика")&&!n.name.includes("интегрированная секция"));
  assert.throws(()=>api.previewArtwork(plan,files),/REFUSED/);
});

test("import refuses to overwrite author edits that differ from the restoration plan",async()=>{
  const {main,gal,api}=setup();
  const cards=gal.children.filter(n=>n.name.startsWith("Game "));
  const authored=cards.map((card,i)=>{
    const title="Авторский заголовок "+(i+1);
    const description="Описание автора · строка "+(i+1)+".\nСохранить перенос.";
    card.children[2].characters=title;
    card.children[3].characters=description;
    return {title,description};
  });

  await assert.rejects(()=>api.importArtwork(plan,files),/Author text mismatch/);
  assert.equal(main.height,24973);
  assert.equal(gal.height,1390);
  for(const [i,card] of cards.entries()){
    assert.equal(card.children[2].characters,authored[i].title);
    assert.equal(card.children[3].characters,authored[i].description);
    assert.equal(card.children[0].fills[0].type,"SOLID");
    assert.equal(card.children[1].visible,true);
    assert.equal(card.height,522);
  }
});

test("too-long author text refuses import before modifying any original card",async()=>{
  const {main,gal,api}=setup();
  const extended=JSON.parse(JSON.stringify(plan));
  const g=extended.sections.find(s=>s.id==="game-library").games[5];
  g.description="Длинное описание. ".repeat(100);
  const card=gal.children.find(c=>c.name.startsWith("Game 6 "));
  card.children[3].characters=g.description;
  await assert.rejects(()=>api.importArtwork(extended,files),/will overflow compact layout/);
  assert.equal(main.height,24973);
  assert.equal(gal.height,1390);
  for(const c of gal.children.filter(c=>c.name.startsWith("Game "))) {
    assert.equal(c.children[0].fills[0].type,"SOLID");
    assert.equal(c.height,522);
  }
  assert.equal(gal.children.filter(c=>c.name==="Game 6 — "+g.title).length,1);
  assert.equal(card.children.filter(x=>x.type==="TEXT").length,3);
});

test("invalid image dimensions abort before any existing card mutations",async()=>{
  const {main,gal,api}=setup();
  const modified=files.map(x=>({...x}));
  modified[4].width=1400;
  await assert.rejects(()=>api.importArtwork(plan,modified),/dimensions changed/);
  assert.equal(main.height,24973);
  assert.equal(gal.height,1390);
  assert.equal(gal.children.filter(c=>c.name.startsWith("Game ")).every(c=>c.children[0].fills[0].type==="SOLID"),true);
});

test("desktop-only compaction preserves six covers and all authored game text",async()=>{
  const {main,gal,api}=setup();
  await api.importArtwork(plan,files);
  const before=api.previewDesktopGallery(plan);
  assert.equal(before.readOnly,true);
  assert.equal(before.currentGalleryHeight,1080);
  assert.equal(before.expectedGalleryHeight,900);
  assert.equal(before.currentPageHeight,24663);
  assert.equal(before.expectedPageHeight,24483);
  assert.equal(main.height,24663);
  const coverHashes=gal.children.filter(c=>c.name.startsWith("Game ")).map(c=>c.children[0].fills[0].imageHash);
  const result=await api.compactDesktopGallery(plan);
  assert.equal(result.changed,true);
  assert.equal(result.shiftedBy,-180);
  assert.equal(main.height,24483);
  assert.equal(gal.height,900);
  const cards=gal.children.filter(c=>c.name.startsWith("Game "));
  cards.forEach((c,i)=>{
    assert.equal(c.height,310);
    assert.equal(c.y,205+Math.floor(i/3)*340);
    assert.equal(c.children[0].fills[0].imageHash,coverHashes[i]);
    assert.equal(c.children[2].characters,games[i].title);
    assert.equal(c.children[3].characters,games[i].description);
  });
  assert.equal(api.audit(plan).pendingGameIllustrations,0);
  const repeated=await api.compactDesktopGallery(plan);
  assert.equal(repeated.changed,false);
  assert.equal(main.height,24483);
  assert.equal(api.previewArtwork(plan,files).expectedHeightAfter,900);
  assert.equal(api.previewArtwork(plan,files).willCompact,false);
  const repeatImport=await api.importArtwork(plan,files);
  assert.equal(repeatImport.changed,false);
  assert.equal(main.height,24483);
});

test("desktop compaction refuses incomplete gallery before any writes",async()=>{
  const {main,gal,api}=setup();
  assert.throws(()=>api.previewDesktopGallery(plan),/six original covers/);
  await assert.rejects(()=>api.compactDesktopGallery(plan),/six original covers/);
  assert.equal(main.height,24973);
  assert.equal(gal.height,1390);
});

test("desktop compaction aborts before writes if the actual text would overflow",async()=>{
  const {main,gal,api}=setup();
  await api.importArtwork(plan,files);
  const tooLong=JSON.parse(JSON.stringify(plan));
  const g=tooLong.sections.find(s=>s.id==="game-library").games[4];
  g.description=g.description+" Дополнительный абзац.".repeat(20);
  const card=gal.children.find(c=>c.name.startsWith("Game 5 "));
  card.children[3].characters=g.description;
  await assert.rejects(()=>api.compactDesktopGallery(tooLong),/will overflow compact layout/);
  assert.equal(main.height,24663);
  assert.equal(gal.height,1080);
  assert.equal(gal.children.filter(c=>c.name.startsWith("Game ")).every(c=>c.height===400),true);
});

test("desktop compaction refuses changed layout geometry without writes",async()=>{
  const {main,gal,api}=setup();
  await api.importArtwork(plan,files);
  const card=gal.children.find(c=>c.name.startsWith("Game 3 "));
  card.height=375;
  assert.throws(()=>api.previewDesktopGallery(plan),/edited after import/);
  await assert.rejects(()=>api.compactDesktopGallery(plan),/edited after import/);
  assert.equal(main.height,24663);
  assert.equal(gal.height,1080);
});
