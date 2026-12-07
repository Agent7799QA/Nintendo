// Conservative convex cross-section audit; not a continuous triangle collision proof.
import { readGlb } from './hinge-rig.mjs';
function readAccessor(json,bin,id){
  const a=json.accessors[id],v=json.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3}[a.type],size={5126:4,5125:4,5123:2,5121:1}[a.componentType];
  if(!n||!size)throw Error('Unexpected accessor');
  const d=new DataView(bin.buffer,bin.byteOffset,bin.byteLength),start=(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??size*n;
  return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,j)=>{const o=start+i*stride+j*size;return a.componentType===5126?d.getFloat32(o,true)*1000:a.componentType===5125?d.getUint32(o,true):a.componentType===5123?d.getUint16(o,true):d.getUint8(o)}));
}

function hull(points){points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);let lower=[],upper=[];for(const p of points){while(lower.length>1&&cross(lower.at(-2),lower.at(-1),p)<=1e-8)lower.pop();lower.push(p)}for(const p of points.slice().reverse()){while(upper.length>1&&cross(upper.at(-2),upper.at(-1),p)<=1e-8)upper.pop();upper.push(p)}return lower.slice(0,-1).concat(upper.slice(0,-1))}

function section(m,x){if(x<=m.xmin+1e-5||x>=m.xmax-1e-5)return [];let ps=[];for(const tri of m.tri)for(let i=0;i<3;i++){const a=tri[i],b=tri[(i+1)%3];if(((a[0]<=x&&b[0]>=x)||(b[0]<=x&&a[0]>=x))&&Math.abs(b[0]-a[0])>1e-9){const t=(x-a[0])/(b[0]-a[0]);ps.push([a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])])}}return hull(ps)}

function bounds(a){let y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;for(const [y,z] of a){y0=Math.min(y0,y);y1=Math.max(y1,y);z0=Math.min(z0,z);z1=Math.max(z1,z)}return [y0,y1,z0,z1]}

function depth(a,b,ab){const bb=bounds(b);if(ab[0]>bb[1]||ab[1]<bb[0]||ab[2]>bb[3]||ab[3]<bb[2])return -1;let min=Infinity;for(const p of [a,b])for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length],dy=r[0]-q[0],dz=r[1]-q[1],l=Math.hypot(dy,dz);if(l<1e-7)continue;const y=-dz/l,z=dy/l;let amin=Infinity,amax=-Infinity,bmin=Infinity,bmax=-Infinity;for(const p of a){let t=y*p[0]+z*p[1];amin=Math.min(amin,t);amax=Math.max(amax,t)}for(const p of b){let t=y*p[0]+z*p[1];bmin=Math.min(bmin,t);bmax=Math.max(bmax,t)}const sep=Math.min(amax-bmin,bmax-amin);if(sep<0)return sep;min=Math.min(min,sep)}return min}

function auditSections(bytes) {
  const {json,bin}=readGlb(bytes),g=json;
  const pivot=g.nodes.find(n=>n.name==='lid_hinge_pivot'),offset=g.nodes.find(n=>n.name==='lid_open_pose_offset'),barrels=g.nodes.find(n=>n.name==='hinge_fixed_barrels');
  if(!pivot||!offset||!barrels)throw Error('Missing rig hierarchy');
  const mesh=i=>{const n=g.nodes[i],p=g.meshes[n.mesh].primitives[0],v=readAccessor(g,bin,p.attributes.POSITION),ind=readAccessor(g,bin,p.indices).flat();return{name:n.name,v,tri:Array.from({length:ind.length/3},(_,i)=>ind.slice(i*3,i*3+3).map(j=>v[j])),xmin:Math.min(...v.map(p=>p[0])),xmax:Math.max(...v.map(p=>p[0]))}};
  const base=g.nodes[0].children.filter(i=>g.nodes[i].mesh!==undefined).map(mesh),lid=offset.children.map(mesh),pairs=[];
  for(const a of base)for(const b of lid){const lo=Math.max(a.xmin,b.xmin),hi=Math.min(a.xmax,b.xmax);if(hi-lo<.01)continue;const sec=[];for(const f of [.05,.15,.3,.5,.7,.85,.95]){const x=lo+(hi-lo)*f,p=section(a,x),q=section(b,x);if(p.length>=3&&q.length>=3)sec.push([p,q,bounds(p)])}if(sec.length)pairs.push({a:a.name,b:b.name,sec})}
  const axis=pivot.translation.map(x=>x*1000),[_,oy,oz]=axis.map((x,i)=>x+offset.translation[i]*1000),hits=new Map();
  for(let angle=0;angle<=109;angle++){const t=(109-angle)*Math.PI/180,c=Math.cos(t),s=Math.sin(t);for(const p of pairs)for(const [a,b,ab] of p.sec){const bb=b.map(q=>[axis[1]+c*(q[0]+oy-axis[1])-s*(q[1]+oz-axis[2]),axis[2]+s*(q[0]+oy-axis[1])+c*(q[1]+oz-axis[2])]);const dep=depth(a,bb,ab);if(dep>.05){const key=p.a+' / '+p.b,r=hits.get(key)||{pair:key,min:angle,max:angle,depth:0};r.min=Math.min(r.min,angle);r.max=Math.max(r.max,angle);r.depth=Math.max(r.depth,dep);hits.set(key,r)}}}
  // The cylindrical joint is excluded from forbidden intersections. Check contact
  // with both mounts and both rotating tabs in representative cross-sections.
  const contacts=[];
  for(const side of ['L','R']){
    const barrel=barrels.children.map(mesh).find(n=>n.name==='hinge_outer_'+side),mount=base.find(n=>n.name==='hinge_chassis_mount_'+side),tab=lid.find(n=>n.name==='lid_hinge_tab_'+side);
    const x=(barrel.xmin+barrel.xmax)/2;
    const p=section(barrel,x).map(q=>[q[0]+barrels.translation[1]*1000,q[1]+barrels.translation[2]*1000]),q=section(mount,x),r=section(tab,x).map(q=>[q[0]+oy,q[1]+oz]);
    contacts.push({side,mountOverlapMm:depth(p,q,bounds(p)),tabOverlapMm:depth(p,r,bounds(p))});
  }
  return {pairs:pairs.length,sections:pairs.reduce((s,p)=>s+p.sec.length,0),angles:110,thresholdMm:.05,intersections:[...hits.values()],contacts};
}
export { auditSections };
