import test from 'node:test';
import assert from 'node:assert/strict';
import { renderDesign } from '../website/render.mjs';
const guid = (id) => { const [sessionID, localID] = id.split(':').map(Number); return { sessionID, localID }; };
const transform = (y = 0) => ({ m00: 1, m01: 0, m02: 0, m10: 0, m11: 1, m12: y });
const labels = [['2008:73','Верхний экран'],['2008:77','Circle Pad'],['2008:81','Регулятор 3D'],['2008:85','Нижний экран']];
function fixture(original) {
  const layers = new Map(), children = new Map();
  const add = (id, parent, props = {}) => {
    const layer = { guid: guid(id), parentIndex: { guid: guid(parent) }, name: id, type: 'FRAME', size: { x: 10, y: 10 }, transform: transform(), ...props };
    layers.set(id, layer);
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(layer);
    return layer;
  };
  add('6:21','0:1',{name:'Frame 1',size:{x:1920,y:original?21995:25999}});
  add('64:155','6:21',{name:'тех строение',size:{x:1920,y:975},transform:transform(original?7029:8072),frameMaskDisabled:false});
  add('89:7','64:155');
  add('64:159','89:7',{type:'VECTOR',visible:original});
  add('38:5','64:155',{name:'тут должна быть 3d модель',visible:false});
  add(original?'300:1':'300:2','6:21',{frameMaskDisabled:false});
  add(original?'300:3':'300:4',original?'300:1':'300:2');
  if (original) {
    add('355:169','0:1',{name:'Подвал учебного проекта',size:{x:1920,y:210}});
    add('304:407','0:1');
  } else {
    add('2008:70','64:155',{size:{x:780,y:700}});
    for(const [id,label] of labels) add(id,'64:155',{name:label,type:'TEXT',textData:{characters:label},derivedTextData:{glyphs:[],baselines:[{position:{x:0,y:12},width:100,firstCharacter:0,endCharacter:label.length}]},fontSize:20,fontName:{style:'Regular'}});
    add('2008:87','64:155');
  }
  return {meta:{file_name:original?'3DS':'Nintendo 3DS — Development'},layers,children,archive:{},blobs:[]};
}
test('combined build preserves the entire old section and four labels at the Original position', () => {
  const original=fixture(true), development=fixture(false);
  const result=renderDesign(original,{technicalDesign:development});
  const section=renderDesign(development,{technicalOnly:true,placement:original.layers.get('64:155')});
  assert.equal(result.width,1920);assert.equal(result.height,22205);
  assert.ok(result.artwork.includes(section.artwork));
  assert.match(section.artwork,/matrix\(1 0 0 1 0 7029\)/);
  assert.doesNotMatch(section.artwork,/8072/);
  for(const [id,label] of labels){assert.ok(section.artwork.includes('data-figma-node="'+id+'"'));assert.ok(section.artwork.includes('>'+label+'</text>'));}
  assert.match(section.artwork,/data-figma-node="2008:87"/);
  assert.match(result.artwork,/data-figma-node="300:1"/);
  assert.doesNotMatch(result.artwork,/data-figma-node="300:2"|data-figma-node="64:159"|model-slot--original/);
  assert.equal((result.artwork.match(/id="console3d"/g)??[]).length,1);
  const ids=[...result.defs.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);assert.ok(ids.some(id=>id.startsWith('technical-')));
});
test('rejects incorrect source, geometry or missing technical cards',()=>{
  const original=fixture(true), development=fixture(false);
  assert.throws(()=>renderDesign(original,{technicalDesign:original}),/previous Development/);
  assert.throws(()=>renderDesign(development,{technicalDesign:development}),/Original as the primary source/);
  development.layers.get('64:155').size.y=976;
  assert.throws(()=>renderDesign(original,{technicalDesign:development}),/geometry does not match/);
  development.layers.get('64:155').size.y=975;
  for(const [id,label] of labels){
    const card=development.layers.get(id);
    card.visible=false;
    assert.throws(()=>renderDesign(original,{technicalDesign:development}),e=>e.message.includes(label));
    card.visible=true;
  }
});

test('WEB-003 moves both lower cards with their content, centers the caption and shortens only the technical viewer', () => {
  const original = fixture(true), development = fixture(false);
  for (const id of ['2008:77', '2008:85']) development.layers.get(id).transform.m12 = 684;
  for (const id of ['2008:73', '2008:81']) development.layers.get(id).transform.m12 = 288;
  const caption = development.layers.get('2008:87');
  caption.size = { x: 978, y: 27 };
  caption.transform = { ...transform(855), m02: 559 };
  caption.derivedTextData = { baselines: [{ position: { x: 0, y: 21.5 }, width: 680 }] };
  const result = renderDesign(original, { technicalDesign: development });
  for (const id of ['2008:77', '2008:85']) {
    assert.ok(result.artwork.includes('data-figma-node="' + id + '" transform="matrix(1 0 0 1 0 614)"'));
    assert.equal(development.layers.get(id).transform.m12, 684);
  }
  for (const id of ['2008:73', '2008:81']) {
    assert.ok(result.artwork.includes('data-figma-node="' + id + '" transform="matrix(1 0 0 1 0 288)"'));
  }
  assert.ok(result.artwork.includes('data-figma-node="2008:87" transform="matrix(1 0 0 1 620 810)"'));
  assert.match(result.artwork, /<foreignObject width="780" height="620">/);
  assert.match(result.artwork, /class="model-fallback"><svg width="780" height="620" viewBox="0 40 780 620"/);
  assert.match(result.artwork, /model-slot--technical/);
  assert.match(result.artwork, /field-of-view="28.5deg"/);
  assert.equal(result.height, 22205);
  assert.equal(caption.transform.m12, 855);
});
