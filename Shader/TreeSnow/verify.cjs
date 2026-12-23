// Run with node verify.cjs, no packages required.
'use strict';
const assert=require('node:assert/strict');
const {snow,growTree,profile}=require('./snow.js');
assert.equal(profile('shell',.5),.31640625);
assert.equal(profile('span',.5),.9375);
const params={depth:.26,join:.62,hang:.78};
function validate(mesh){
  const {vertices:v,faces:f}=mesh;
  assert(v.length&&v.length%8===0&&v.every(Number.isFinite));
  assert(f.length&&f.length%3===0&&f.every(i=>Number.isInteger(i)&&i>=0&&i<v.length/8));
  for(let i=0;i<f.length;i+=3){
    const id=v[f[i]*8+7];
    assert(id===v[f[i+1]*8+7]&&id===v[f[i+2]*8+7]);
  }
}
for(let kind of ['branch','shrub','fir']){
  const tree=growTree(kind);
  assert(tree.seeds.some(s=>s.received>s.sky));
  assert(tree.seeds.every(s=>s.sky<=s.received&&s.received<=1));
  for(let mode of ['shell','span','uniform','guided','flakes','coat']){
    assert.equal(snow(tree,mode,{...params,depth:0}).faces.length,0);
    if(mode!=='coat')validate(snow(tree,mode,params));
  }
  const base=snow(tree,'guided',{...params,depth:.8*params.depth}),coat=snow(tree,'coat',params);
  validate(coat);
  assert.deepEqual(coat.faces,base.faces);
  let changed=0,peak=0;
  for(let i=0;i<base.vertices.length;i+=8){
    let a=base.vertices,b=coat.vertices;
    assert(a[i]===b[i]&&a[i+2]===b[i+2]);
    const dy=b[i+1]-a[i+1];
    assert(dy>=0&&dy<=params.depth*.2+1e-8);
    if(a[i+4]<=0)assert.equal(dy,0);
    if(dy>0)changed++;
    peak=Math.max(peak,dy);
  }
  assert(changed>0&&changed<base.vertices.length/8);
  console.log(kind,tree.groups.length,'groups',coat.faces.length/3,'triangles',changed,'lifted vertices, max', (peak*100).toFixed(2),'cm');
}
