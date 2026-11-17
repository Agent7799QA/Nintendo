import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const script=readFileSync(resolve(root,"figma-plugin/code.js"),"utf8");
const plan=JSON.parse(readFileSync(resolve(root,"content/restore-v1.json"),"utf8"));

let nodeCounter=0;
function createMockNode(type,name,width=0,height=0,y=0,overWideText=false) {
  const n={
    type,name,id:"test-node:"+ ++nodeCounter,
    width,height,x:0,y,visible:true,children:[],
    fills:[],reactions:[],fontName:{family:"Inter",style:"Regular"},
    fontSize:18,clipsContent:false,cornerRadius:0,
    resize(w,h){this.width=w;this.height=h;},
    appendChild(child){
      if(child.parent){
        const i=child.parent.children.indexOf(child);
        if(i>=0)child.parent.children.splice(i,1);
      }
      this.children.push(child);child.parent=this;
    },
    remove(){
      if(this.parent){
        const i=this.parent.children.indexOf(this);
        if(i>=0)this.parent.children.splice(i,1);
        this.parent=null;
      }
    },
    async setReactionsAsync(reactions){this.reactions=reactions;},
  };
  if(type==="TEXT"){
    let chars="",autoResize="NONE";
    function update(){
      if(autoResize==="WIDTH_AND_HEIGHT"){
        n.width=Math.ceil(chars.length*n.fontSize*(overWideText?2.25:0.53));
        n.height=Math.ceil(n.fontSize*1.3);
      }
    }
    Object.defineProperty(n,"characters",{get(){return chars;},set(v){chars=v;update();}});
    Object.defineProperty(n,"textAutoResize",{get(){return autoResize;},set(v){autoResize=v;update();}});
  }
  return n;
}
function add(parent,child){parent.appendChild(child);return child;}
function setup(options={}){
  nodeCounter=0;
  const make=(type,name,w=0,h=0,y=0)=>createMockNode(type,name,w,h,y,options.overWideText);
  const main=make("FRAME","Frame 1",1920,24483);
  const hero=add(main,make("FRAME","интро",1920,1056,0));
  const originalLogo=add(hero,make("RECTANGLE","3DS VECTOR LOGO 1",560,138,297));
  const targets=[
    add(main,make("FRAME","что за консоль",1920,1080,1056)),
    add(main,make("FRAME","история 1",1920,2048,2081)),
    add(main,make("FRAME","тех строение",1920,975,8072)),
    null,
    add(main,make(options.group11Type || "FRAME","Group 11",1920,2848,17750)),
    add(main,make("FRAME","Наследие и влияние — интегрированная секция",1920,3200,21283))
  ];
  add(main,make("FRAME","Как работает 3D — процессная инфографика",1920,1080,11262));
  const group15=add(main,make("FRAME","Group 15",1920,4333,12342));
  targets[3]=add(group15,make("FRAME","ПО",1920,925,0));
  if(!options.noSignature){}
  else main.children=main.children.filter(n=>n.name!=="Как работает 3D — процессная инфографика");
  if(options.missingTarget){
    const target=targets[options.missingTargetIndex??4];
    target.remove();
  }
  const figma={
    fileKey:options.fileKey===undefined?"JhR9nG7WtwFf4X34EdBsQt":options.fileKey,
    currentPage:{children:[main]},
    showUI(){},ui:{postMessage(){}},
    createFrame(){return make("FRAME","",100,100);},
    createText(){return make("TEXT","",30,20);},
    createRectangle(){return make("RECTANGLE","",20,20);},
    async loadFontAsync(){}
  };
  const api=new Function("figma","__html__",script+
    "\nreturn {previewHeaderNavigation,applyHeaderNavigation};")(figma,"");
  return {api,figma,main,hero,originalLogo,targets};
}

test("header preview is read-only and resolves all six actual section frames",()=>{
  const {api,hero,targets}=setup();
  const before=hero.children.length;
  const p=api.previewHeaderNavigation(plan);
  assert.equal(p.readOnly,true);
  assert.equal(p.willChange,true);
  assert.equal(p.count,6);
  assert.deepEqual(p.links.map(x=>x.label),[
    "что за консоль?","история","техническое составляющее",
    "Программные обеспечения","Онлайн сервисы","наследие"
  ]);
  assert.deepEqual(p.links.map(x=>x.nodeId),targets.map(t=>t.id));
  assert.deepEqual(p.links.map(x=>x.anchor),[
    "#console","#history","#technical","#software","#online","#legacy"
  ]);
  assert.equal(hero.children.length,before);
});

test("apply adds 6 styled click targets using Scroll to, preserving old hero and page",async()=>{
  const {api,hero,main,originalLogo,targets}=setup();
  const result=await api.applyHeaderNavigation(plan);
  assert.equal(result.changed,true);
  assert.equal(result.count,6);
  assert.equal(result.navigation,"SCROLL_TO");
  assert.equal(main.height,24483);
  assert.equal(originalLogo.parent,hero);
  const menu=hero.children.find(x=>x.name==="NAV | desktop-header");
  assert.ok(menu);
  assert.equal(menu.x,120);
  assert.equal(menu.y,34);
  assert.equal(menu.width,1680);
  assert.equal(menu.height,84);
  assert.equal(menu.cornerRadius,19);
  assert.equal(menu.fills[0].opacity,0.94);
  const buttons=menu.children.filter(x=>x.name.startsWith("NAV | link | "));
  assert.equal(buttons.length,6);
  for(let i=0;i<buttons.length;i++){
    const button=buttons[i], action=button.reactions[0].actions[0];
    assert.equal(button.reactions[0].trigger.type,"ON_CLICK");
    assert.equal(action.type,"NODE");
    assert.equal(action.navigation,"SCROLL_TO");
    assert.equal(action.destinationId,targets[i].id);
    assert.equal(button.children[0].fontName.family,"Inter");
    assert.equal(button.children[0].fontSize,18);
  }
  assert.ok(menu.children.some(x=>x.name==="NAV | aqua accent"));
  assert.equal(api.previewHeaderNavigation(plan).willChange,false);
});

test("menu creation is idempotent and does not duplicate hotspots",async()=>{
  const {api,hero}=setup();
  await api.applyHeaderNavigation(plan);
  const count=hero.children.length;
  const repeat=await api.applyHeaderNavigation(plan);
  assert.equal(repeat.changed,false);
  assert.equal(hero.children.length,count);
  assert.equal(hero.children.filter(x=>x.name==="NAV | desktop-header").length,1);
});

test("original source file is refused before any mutations",async()=>{
  const {api,hero}=setup({fileKey:"or24v6XvbkDh57DH6E1jqi"});
  const before=hero.children.length;
  assert.throws(()=>api.previewHeaderNavigation(plan),/original Figma file/);
  await assert.rejects(()=>api.applyHeaderNavigation(plan),/original Figma file/);
  assert.equal(hero.children.length,before);
});

test("missing Development signature is refused even if fileKey is hidden",async()=>{
  const {api,hero}=setup({fileKey:null,noSignature:true});
  const before=hero.children.length;
  assert.throws(()=>api.previewHeaderNavigation(plan),/Development-only frame signature/);
  await assert.rejects(()=>api.applyHeaderNavigation(plan),/Development-only frame signature/);
  assert.equal(hero.children.length,before);
});

test("missing named destination aborts without creating menu",async()=>{
  const {api,hero}=setup({missingTarget:true,missingTargetIndex:4});
  assert.throws(()=>api.previewHeaderNavigation(plan),/Header target is missing or ambiguous: Group 11/);
  await assert.rejects(()=>api.applyHeaderNavigation(plan),/Header target is missing or ambiguous: Group 11/);
  assert.equal(hero.children.filter(x=>x.name==="NAV | desktop-header").length,0);
});

test("incorrect existing Scroll to route cannot be silently overwritten",async()=>{
  const {api,hero}=setup();
  await api.applyHeaderNavigation(plan);
  const nav=hero.children.find(x=>x.name==="NAV | desktop-header");
  const item=nav.children.find(x=>x.name==="NAV | link | software");
  item.reactions[0].actions[0].navigation="NAVIGATE";
  assert.throws(()=>api.previewHeaderNavigation(plan),/incorrect Scroll to/);
  await assert.rejects(()=>api.applyHeaderNavigation(plan),/incorrect Scroll to/);
  assert.equal(hero.children.filter(x=>x.name==="NAV | desktop-header").length,1);
});

test("online services destination supports actual GROUP node named Group 11",async()=>{
  const {api,hero,targets}=setup({group11Type:"GROUP"});
  const before=hero.children.length;
  const preview=api.previewHeaderNavigation(plan);
  assert.equal(preview.links[4].frameName,"Group 11");
  assert.equal(preview.links[4].nodeType,"GROUP");
  assert.equal(preview.links[4].nodeId,targets[4].id);
  assert.equal(hero.children.length,before);
  const applied=await api.applyHeaderNavigation(plan);
  assert.equal(applied.changed,true);
  assert.equal(applied.count,6);
  const nav=hero.children.find(n=>n.name==="NAV | desktop-header");
  const online=nav.children.find(n=>n.name==="NAV | link | online");
  assert.equal(online.reactions[0].actions[0].navigation,"SCROLL_TO");
  assert.equal(online.reactions[0].actions[0].destinationId,targets[4].id);
  assert.equal(api.previewHeaderNavigation(plan).willChange,false);
});

test("unsupported online target node type is rejected with exact diagnostics",async()=>{
  const {api,hero}=setup({group11Type:"TEXT"});
  const before=hero.children.length;
  assert.throws(()=>api.previewHeaderNavigation(plan),/unsupported type: Group 11 \(TEXT\)/);
  await assert.rejects(()=>api.applyHeaderNavigation(plan),/unsupported type: Group 11 \(TEXT\)/);
  assert.equal(hero.children.length,before);
});

test("menu rolls back entirely if long labels cannot fit in one row",async()=>{
  const {api,hero}=setup({overWideText:true});
  const before=hero.children.length;
  await assert.rejects(()=>api.applyHeaderNavigation(plan),/does not fit one line/);
  assert.equal(hero.children.length,before);
});
