// Hinge prototype: immutable accepted GLB -> local rigged copy.
// All distances use glTF metres. Section-sampled clearance is tested separately.
const OPEN_DEG=109;
const OLD_AXIS=[0,.0046,-.0318];
const CLOSED_OFFSET=[0,.0100,-.00185];
const OPEN_OFFSET=[0,.004,-.006];
function readGlb(bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (d.getUint32(0,true)!==0x46546c67 || d.getUint32(4,true)!==2 || d.getUint32(8,true)!==bytes.length) throw Error('Expected GLB v2');
  const jsonLength=d.getUint32(12,true), end=20+jsonLength;
  if(d.getUint32(16,true)!==0x4e4f534a || d.getUint32(end+4,true)!==0x004e4942 || end+8+d.getUint32(end,true)!==bytes.length) throw Error('Unexpected GLB chunk layout');
  const jsonBytes=bytes.subarray(20,end);
  // The accepted generator writes ASCII JSON; reject other encodings rather than alter metadata.
  if(jsonBytes.some(x=>x>127))throw Error('Expected ASCII JSON from the accepted GLB generator');
  const json=JSON.parse(Array.from(jsonBytes,c=>String.fromCharCode(c)).join(''));
  return {json,bin:bytes.slice(end+8)};
}

function writeGlb(json,bin) {
  const source=JSON.stringify(json);
  const jb=Uint8Array.from(source,c=>{if(c.charCodeAt(0)>127)throw Error('Unexpected non-ASCII metadata');return c.charCodeAt(0)});
  const len=(jb.length+3)&~3,blen=(bin.length+3)&~3;
  const result=new Uint8Array(28+len+blen),d=new DataView(result.buffer);
  d.setUint32(0,0x46546c67,true);d.setUint32(4,2,true);d.setUint32(8,result.length,true);
  d.setUint32(12,len,true);d.setUint32(16,0x4e4f534a,true);
  result.fill(32,20,20+len);result.set(jb,20);
  d.setUint32(20+len,blen,true);d.setUint32(24+len,0x004e4942,true);result.set(bin,28+len);
  return result;
}

function correctedAxis() {
  const angle=OPEN_DEG*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle),det=2*(1-c);
  const dy=CLOSED_OFFSET[1]-(c*OPEN_OFFSET[1]-s*OPEN_OFFSET[2]);
  const dz=CLOSED_OFFSET[2]-(s*OPEN_OFFSET[1]+c*OPEN_OFFSET[2]);
  return [0,OLD_AXIS[1]+((1-c)*dy-s*dz)/det,OLD_AXIS[2]+(s*dy+(1-c)*dz)/det];
}

function lidName(name) {
  return /^(lid_|upper_|slider_|speaker_|inner_cam|outer_cam|outer_led$)/.test(name);
}

function hingeName(name) {
  return /^(hinge_pin|hinge_outer_L|hinge_outer_R|hinge_center)$/.test(name);
}

function rigHinge(bytes) {
  const {json,bin}=readGlb(bytes);
  const root=json.nodes[0];
  if(root.name!=='world'||json.meshes.length!==127||json.nodes.length!==128||json.animations?.length||root.children.length!==127||json.buffers.length!==1)throw Error('Unrecognized source model; audit before rigging');
  const lid=root.children.filter(i=>lidName(json.nodes[i].name));
  const hinge=root.children.filter(i=>hingeName(json.nodes[i].name));
  if(lid.length!==46||hinge.length!==4||!lid.some(i=>json.nodes[i].name==='upper_screen_tex'))throw Error('Unexpected lid/hinge membership');
  for(const i of [...lid,...hinge])if(['matrix','translation','rotation','scale','children'].some(k=>k in json.nodes[i]))throw Error('Unexpected original node transform');
  const axis=correctedAxis(),shift=axis.map((x,i)=>x-OLD_AXIS[i]);
  const pivot=json.nodes.length,offset=pivot+1,barrels=pivot+2;
  json.nodes.push({name:'lid_hinge_pivot',translation:axis,rotation:[0,0,0,1],children:[offset]},
    {name:'lid_open_pose_offset',translation:axis.map((x,i)=>OPEN_OFFSET[i]-x),children:lid},
    {name:'hinge_fixed_barrels',translation:shift,children:hinge});
  const moved=new Set([...lid,...hinge]);
  root.children=root.children.filter(i=>!moved.has(i)).concat([pivot,barrels]);
  const angle=OPEN_DEG*Math.PI/180;
  const append=new Uint8Array(bin.length+40);append.set(bin);
  const d=new DataView(append.buffer);
  [0,1,0,0,0,1,Math.sin(angle/2),0,0,Math.cos(angle/2)].forEach((v,i)=>d.setFloat32(bin.length+i*4,v,true));
  const timeView=json.bufferViews.length,rotView=timeView+1;
  json.bufferViews.push({buffer:0,byteOffset:bin.length,byteLength:8},{buffer:0,byteOffset:bin.length+8,byteLength:32});
  const time=json.accessors.length,rotation=time+1;
  json.accessors.push({bufferView:timeView,componentType:5126,count:2,type:'SCALAR',min:[0],max:[1]},
    {bufferView:rotView,componentType:5126,count:2,type:'VEC4'});
  json.animations=[{name:'LidClose',samplers:[{input:time,output:rotation,interpolation:'LINEAR'}],channels:[{sampler:0,target:{node:pivot,path:'rotation'}}]}];
  json.buffers[0].byteLength=append.length;
  return {bytes:writeGlb(json,append),axis,shift,lidCount:lid.length};
}

function positions(json,bin,node) {
  const p=json.meshes[node.mesh].primitives[0],a=json.accessors[p.attributes.POSITION],bv=json.bufferViews[a.bufferView];
  if(a.componentType!==5126||a.type!=='VEC3')throw Error('Unexpected POSITION accessor');
  const d=new DataView(bin.buffer,bin.byteOffset,bin.byteLength),start=(bv.byteOffset??0)+(a.byteOffset??0),stride=bv.byteStride??12;
  return Array.from({length:a.count},(_,i)=>Array.from({length:3},(_,j)=>d.getFloat32(start+i*stride+j*4,true)));
}

function auditHinge(original,rigged) {
  const src=readGlb(original),out=readGlb(rigged),g=out.json;
  const pivot=g.nodes.find(n=>n.name==='lid_hinge_pivot'),offset=g.nodes.find(n=>n.name==='lid_open_pose_offset');
  if(!pivot||!offset)throw Error('Missing pivot');
  const axis=pivot.translation,openOffset=axis.map((x,i)=>x+offset.translation[i]);
  const lid=offset.children.map(i=>({name:g.nodes[i].name,points:positions(g,out.bin,g.nodes[i])}));
  const base=g.nodes.slice(1,82).filter(n=>n.mesh!==undefined);
  const frontLimit=-.024;
  let baseMax=-Infinity;
  for(const n of base)for(const p of positions(g,out.bin,n))if(p[2]>frontLimit&&p[2]<=.037)baseMax=Math.max(baseMax,p[1]);
  let frontMin=Infinity,closedMin=Infinity,closedMax=-Infinity,closedZMin=Infinity,closedZMax=-Infinity,openError=0;
  for(let deg=0;deg<=OPEN_DEG;deg++){
    const a=(OPEN_DEG-deg)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    for(const l of lid)for(const p of l.points){
      const dy=p[1]+openOffset[1]-axis[1],dz=p[2]+openOffset[2]-axis[2],y=axis[1]+c*dy-s*dz,z=axis[2]+s*dy+c*dz;
      if(z>frontLimit&&z<=.037)frontMin=Math.min(frontMin,y);
      if(deg===0){closedMin=Math.min(closedMin,y);closedMax=Math.max(closedMax,y);closedZMin=Math.min(closedZMin,z);closedZMax=Math.max(closedZMax,z)}
      if(deg===OPEN_DEG)openError=Math.max(openError,Math.abs(y-p[1]-OPEN_OFFSET[1]),Math.abs(z-p[2]-OPEN_OFFSET[2]));
    }
  }
  const sourceBinPreserved=src.bin.every((v,i)=>out.bin[i]===v);
  const meshMetadataPreserved=JSON.stringify(src.json.meshes)===JSON.stringify(g.meshes);
  const sceneChildren=g.nodes[0].children;
  const memberships=[...sceneChildren,...offset.children,...g.nodes.find(n=>n.name==='hinge_fixed_barrels').children];
  const uniqueOriginal=memberships.filter(i=>i>0&&i<128);
  const allOriginalNodesReachable=uniqueOriginal.length===127&&new Set(uniqueOriginal).size===127;
  const animation=g.animations[0],rotation=g.accessors[animation.samplers[0].output];
  const bv=g.bufferViews[rotation.bufferView],v=new DataView(out.bin.buffer,out.bin.byteOffset,out.bin.byteLength);
  const lastQ=Array.from({length:4},(_,i)=>v.getFloat32(bv.byteOffset+16+i*4,true));
  return {meshes:g.meshes.length,lidParts:lid.length,sourceBinPreserved,meshMetadataPreserved,allOriginalNodesReachable,animation:animation.name,animationTarget:g.nodes[animation.channels[0].target.node].name,closedRotationDeg:2*Math.atan2(lastQ[0],lastQ[3])*180/Math.PI,openPoseOffsetMm:openOffset.map(x=>x*1000),openPoseMaxErrorM:openError,frontRegionClearanceMm:(frontMin-baseMax)*1000,closedLidMinYmm:closedMin*1000,closedLidMaxYmm:closedMax*1000,closedZBoundsMm:[closedZMin*1000,closedZMax*1000]};
}
export { OPEN_DEG, OPEN_OFFSET, OLD_AXIS, correctedAxis, readGlb, rigHinge, auditHinge };
