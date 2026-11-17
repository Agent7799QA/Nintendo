import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)), "..");
const code=readFileSync(resolve(root, "figma-plugin/code.js"), "utf8");
const plan=JSON.parse(readFileSync(resolve(root, "content/restore-v1.json"), "utf8"));

let serial=0;
function n(type,name,y=0,h=0,w=1920,x=0){
 const obj={id:"mock:"+ ++serial,type,name,x,y,width:w,height:h,visible:true,children:[],
  fills:[],reactions:[],fontName:{family:"Inter",style:"Regular"},
  resize(width,height){this.width=width;this.height=height;},
  appendChild(child){this.insertChild(this.children.length,child);},
  insertChild(index,child){
   if(child.parent){
    const at=child.parent.children.indexOf(child);
    if(at!==-1)child.parent.children.splice(at,1);
   }
   this.children.splice(Math.max(0,Math.min(index,this.children.length)),0,child);
   child.parent=this;
  },
  remove(){if(this.parent){const i=this.parent.children.indexOf(this);if(i>=0)this.parent.children.splice(i,1);this.parent=null;}},
  async setReactionsAsync(value){this.reactions=value}
 };
 return obj;
}
function add(parent,child){parent.appendChild(child);return child}
function setup(options={}){
 serial=0;
 const page=n("PAGE","Page 1",0,0,0);
 const main=add(page,n("FRAME","Frame 1",0,24483,1920));
 const hero=add(main,n("FRAME","интро",0,1056));
 add(main,n("FRAME","что за консоль",1056,1025));
 add(main,n("FRAME","история 1",2081,2047));
 add(main,n("FRAME","история 2",4128,2160));
 add(main,n("FRAME","история 3",6288,1024));
 const story=add(main,n("FRAME","RESTORE | new-3ds-2014",7312,760));
 add(main,n("FRAME","тех строение",8072,975));
 add(main,n("FRAME","тех особенности",9047,1085));
 const specs=add(main,n("FRAME","RESTORE | ctr001-specifications",10132,1130));
 add(main,n("FRAME","Как работает 3D — процессная инфографика",11262,1080));
 add(main,n("FRAME","Group 15",12342,4333));
 const gallery=add(main,n("FRAME","RESTORE | game-library",16675,900));
 const old=add(main,n("FRAME","Group 11",17575,2848));
 const closure=add(main,n("FRAME","RESTORE | online-service-closure",20423,860));
 const legacy=add(main,n("FRAME","Наследие и влияние — интегрированная секция",21283,3200));
 for(const [frame,count] of [[story,6],[specs,35],[closure,11]]){
  for(let i=0;i<count;i++) add(frame,n("TEXT","text"+i,10+i*16,18,100,2));
 }
 add(gallery,n("TEXT","header",90,25,230,130));
 for(let i=0;i<6;i++){
  const card=add(gallery,n("FRAME","Game "+(i+1),205+Math.floor(i/3)*340,310,535,112+(i%3)*567));
  const slot=add(card,n("RECTANGLE","Game illustration slot "+(i+1),24,255,170,24));
  slot.fills=[{type:"IMAGE",imageHash:"img"+i}];
  for(let j=0;j<3;j++)add(card,n("TEXT","card text "+j,12+j*35,20,220,190));
 }
 const nav=options.noNav?null:add(hero,n("FRAME","NAV | desktop-header",34,84,1680,120));
 const online=nav?add(nav,n("FRAME","NAV | link | online",18,48,160,950)):null;
 if(online){
  online.reactions=[{trigger:{type:"ON_CLICK"},actions:[
   {type:"NODE",navigation:"SCROLL_TO",destinationId:old.id,transition:null}
  ]}];
  if(options.badLink)online.reactions[0].actions[0].destinationId="wrong";
  if(options.failUpdate)online.setReactionsAsync=async()=>{throw Error("Simulated Figma prototype failure")};
 }
 let imported=null;
 if(!options.omitSource){
  imported=n("GROUP","IMPORT | Group 11",13000,4364,1920);
  const frames=[
   add(imported,n("FRAME","Desktop - 15",13000,813)),
   add(imported,n("FRAME","Desktop - 16",13813,1175)),
   add(imported,n("FRAME","Desktop - 17",14988,1296)),
   add(imported,n("FRAME","Desktop - 18",16284,1080)),
  ];
  const title=add(frames[0],n("TEXT",options.badTitle?"wrong":"header",222,232,949,485));
  title.characters=options.badTitle?"Wrong":"Онлайн-сервисы и сетевые функции";
  if(!options.omitInstance)add(frames[1],n("INSTANCE","onlik",48,1080));
  if(options.missingFrame)frames[3].remove();
  if(options.inMain)add(main,imported);
  else if(options.nested)add(hero,imported);
  else add(page,imported);
 }
 const figma={
  fileKey:options.original?"or24v6XvbkDh57DH6E1jqi":"JhR9nG7WtwFf4X34EdBsQt",
  currentPage:page,
  ui:{postMessage(){}},
  showUI(){}
 };
 const api=new Function("figma","__html__",code+"\nreturn {previewGroup11Transfer,applyGroup11Transfer,audit};")(figma,"");
 return {page,main,hero,old,closure,legacy,gallery,imported,online,api};
}

test("preview validates designer's 4 native frames and predicts page shift without editing",()=>{
 const {api,main,old,imported}=setup();
 const before=main.children.length;
 const p=api.previewGroup11Transfer(plan);
 assert.equal(p.readOnly,true);
 assert.equal(p.willChange,true);
 assert.equal(p.currentGroupHeight,2848);
 assert.equal(p.importedGroupHeight,4364);
 assert.equal(p.heightChange,1516);
 assert.equal(p.currentPageHeight,24483);
 assert.equal(p.expectedPageHeight,25999);
 assert.equal(p.menuAnchorUpdate,true);
 assert.deepEqual(p.subframes,["Desktop - 15","Desktop - 16","Desktop - 17","Desktop - 18"]);
 assert.equal(main.children.length,before);
 assert.equal(old.parent,main);
 assert.equal(imported.name,"IMPORT | Group 11");
});

test("apply moves exact designer source group, preserves children and updates online anchor",async()=>{
 const {api,main,page,old,closure,legacy,imported,online}=setup();
 const id=imported.id;
 const result=await api.applyGroup11Transfer(plan);
 assert.equal(result.changed,true);
 assert.equal(result.qaStatus,"PASS");
 assert.equal(result.qaWarnings,0);
 assert.equal(result.shiftedBy,1516);
 assert.equal(result.newNodeId,id);
 assert.equal(main.height,25999);
 assert.equal(imported.parent,main);
 assert.equal(imported.name,"Group 11");
 assert.equal(imported.x,old.x);
 assert.equal(imported.y,17575);
 assert.equal(imported.height,4364);
 assert.equal(imported.children.length,4);
 assert.equal(imported.children[1].children[0].type,"INSTANCE");
 assert.equal(closure.y,21939);
 assert.equal(legacy.y,22799);
 assert.equal(old.parent,null);
 assert.equal(online.reactions[0].actions[0].destinationId,id);
 assert.equal(page.children.includes(imported),false);
 assert.equal(api.audit(plan).status,"PASS");
 const repeat=api.previewGroup11Transfer(plan);
 assert.equal(repeat.willChange,false);
 assert.equal(repeat.currentPageHeight,25999);
 assert.equal((await api.applyGroup11Transfer(plan)).changed,false);
});

test("transfer also works with source pasted inside Frame 1, not at page root",async()=>{
 const {api,main,imported}=setup({inMain:true});
 const r=await api.applyGroup11Transfer(plan);
 assert.equal(r.changed,true);
 assert.equal(main.children.filter(x=>x.name==="Group 11").length,1);
 assert.equal(imported.parent,main);
 assert.equal(api.audit(plan).status,"PASS");
});

test("missing pasted source refuses to touch accepted page",async()=>{
 const {api,main,old,closure}=setup({omitSource:true});
 assert.throws(()=>api.previewGroup11Transfer(plan),/Designer copy not found/);
 await assert.rejects(()=>api.applyGroup11Transfer(plan),/Designer copy not found/);
 assert.equal(main.height,24483);
 assert.equal(old.parent,main);
 assert.equal(closure.y,20423);
});

test("original source file refuses transfer, even if designer copy exists",async()=>{
 const {api,main,old}=setup({original:true});
 assert.throws(()=>api.previewGroup11Transfer(plan),/original Figma file detected/);
 await assert.rejects(()=>api.applyGroup11Transfer(plan),/original Figma file detected/);
 assert.equal(main.height,24483);
 assert.equal(old.name,"Group 11");
});

test("incomplete original frames refuse transfer before scene mutation",async()=>{
 const {api,main,old}=setup({missingFrame:true});
 assert.throws(()=>api.previewGroup11Transfer(plan),/four direct Desktop frames/);
 await assert.rejects(()=>api.applyGroup11Transfer(plan),/four direct Desktop frames/);
 assert.equal(main.height,24483);
 assert.equal(old.name,"Group 11");
});

test("designer copy missing source onlik instance must not be imported",async()=>{
 const {api,main}=setup({omitInstance:true});
 assert.throws(()=>api.previewGroup11Transfer(plan),/lacks original intro title or image/);
 assert.equal(main.height,24483);
});

test("copy pasted into another nested frame is refused",async()=>{
 const {api,main}=setup({nested:true});
 assert.throws(()=>api.previewGroup11Transfer(plan),/Designer copy not found|must be directly on the page/);
 assert.equal(main.height,24483);
});

test("pre-existing modified header reaction refuses replacement before writes",async()=>{
 const {api,main,old,imported,online}=setup({badLink:true});
 assert.throws(()=>api.previewGroup11Transfer(plan),/route no longer points/);
 await assert.rejects(()=>api.applyGroup11Transfer(plan),/route no longer points/);
 assert.equal(main.height,24483);
 assert.equal(old.parent,main);
 assert.equal(imported.name,"IMPORT | Group 11");
 assert.equal(online.reactions[0].actions[0].destinationId,"wrong");
});

test("failed header retarget rolls back moved node and all page geometry",async()=>{
 const {api,page,main,old,imported,closure,legacy}=setup({failUpdate:true});
 const mainChildren=main.children.length;
 const pageChildren=page.children.length;
 await assert.rejects(()=>api.applyGroup11Transfer(plan),/Simulated Figma prototype failure/);
 assert.equal(main.height,24483);
 assert.equal(main.children.length,mainChildren);
 assert.equal(page.children.length,pageChildren);
 assert.equal(old.parent,main);
 assert.equal(old.name,"Group 11");
 assert.equal(old.visible,true);
 assert.equal(imported.parent,page);
 assert.equal(imported.name,"IMPORT | Group 11");
 assert.equal(closure.y,20423);
 assert.equal(legacy.y,21283);
});
