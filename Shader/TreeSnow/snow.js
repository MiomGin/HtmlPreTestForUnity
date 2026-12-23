// Metres, Y up. One group is a bough and its side shoots.
'use strict';
function snowLibrary(){
const {sin,cos,sqrt,abs,min,max,floor,ceil,pow,PI}=Math;
const add=(a,b)=>a.map((x,i)=>x+b[i]), mul=(a,t)=>a.map(x=>x*t),
  sub=(a,b)=>add(a,mul(b,-1)), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u],
  len=a=>sqrt(dot(a,a)), unit=a=>mul(a,1/(len(a)||1)),
  move=(p,v,d)=>add(p,mul(v,d)), up=[0,1,0], dir=a=>[cos(a),0,sin(a)],
  clamp=x=>min(1,max(0,x)), mix=(a,b,t)=>a+(b-a)*t;
function randomSequence(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
class Mesh {
  vertices=[]; faces=[];
  vertex(p,n,k,g=0){
    this.vertices.push(...p,...n,k,g);
    return this.vertices.length/8-1;
  }
  quad(a,b,c,d){this.faces.push(a,b,c,a,c,d)}
  tube(points,r0,r1,k,sides=7){
    let last;
    points.forEach((p,i)=>{
      let t=unit(sub(points[min(points.length-1,i+1)],points[max(0,i-1)]));
      let u=unit(cross(t,abs(t[1])>.9?[1,0,0]:up)),v=cross(t,u);
      let start=this.vertices.length/8;
      for(let j=0;j<sides;j++){
        let a=j*2*PI/sides,n=add(mul(u,cos(a)),mul(v,sin(a)));
        this.vertex(move(p,n,mix(r0,r1,i/(points.length-1))),n,k);
        if(i){let h=(j+1)%sides;this.quad(last+j,last+h,start+h,start+j)}
      }
      last=start;
    })
  }
}

function growTree(type){
  const rnd=randomSequence(941), rand=(a,b)=>mix(a,b,rnd()), wood=new Mesh(), groups=[];
  const detail=randomSequence(1147);
  // Short needle fans give each snow support a visible attachment.
  function needles(p,t,scale){
    let side=unit(cross(t,up)),top=cross(side,t);
    for(let j=0;j<10;j++){
      let a=j*2.4+rand(-.3,.3), n=add(mul(side,cos(a)),mul(top,sin(a)));
      let q=move(p,t,rand(-.052,.028)*scale);
      let e=move(move(q,t,rand(.032,.105)*scale),n,rand(.034,.096)*scale);
      let w=mul(cross(t,n),scale*rand(.004,.012)), normal=unit(add(n,mul(up,.3)));
      let color=rand(1.05,1.95), i=wood.vertex(add(q,w),normal,color);
      wood.vertex(sub(q,w),normal,color);wood.vertex(e,normal,color);
      wood.faces.push(i,i+1,i+2);
    }
  }
  function bough(root,a,L,rise,spread,droop){
    let id=groups.length+1, group=[],axis=dir(a),side=dir(a+PI/2);
    groups.push(group);
    let bend=rand(-.15,.15), arch=rand(.055,.16);
    function stem(t){
      return move(move(move(root,axis,L*t),side,bend*t*t*L),up,
        L*(rise*t+arch*sin(t*PI)-droop*t*t*.22));
    }
    // Sample curved shoots at equal parameter intervals, retaining their tangents.
    function shoot(curve,n,width,main){
      const pts=[],seeds=[];
      for(let j=0;j<=n;j++)pts.push(curve(j/n));
      wood.tube(pts,main ? 0.029*width:.009*width,.002,.35,main?7:4);
      let size=rand(.81,1.22), gap=rnd()<.26?rand(.64,.96):1.1;
      for(let j=0;j<=n;j++){
        let t=j/n,p=pts[j],v=sub(pts[min(n,j+1)],pts[max(j-1,0)]), T=unit(v);
        let r=width*size*(main ? 0.11:.09)*(1-.54*t**3);
        let s={p,T,r,t,id,step:len(v)/(j&&j<n?2:1),main,
          load:rand(.87,1.11),tip:clamp((gap-t)*8),sky:0,received:0,area:0};
        seeds.push(s);
        if(!main||t>.55)needles(p,T,width);
        // Sets of finer, hanging twigs below the supporting fan. These are
        // present in all views, including the bare tree, with a separate RNG.
        if(!main&&t>.42&&t<.95&&j%2&&detail()>.19){
          const side=unit(cross(T,up)),sign=detail()>.5?1:-1;
          const L=width*(.11+.15*detail());
          const D=unit(add(add(mul(T,.44),mul(side,sign*(.26+detail()*.53))),mul(up,-.73)));
          let mid=move(move(p,D,L*.49),up,L*.09),end=move(p,D,L);
          wood.tube([p,mid,end],width*.004,.001,.36,4);
          for(let j=0;j<5;j++){
            let q=move(mid,D,L*(j-2)*.16);
            let w=mul(side,.006*width),k=wood.vertex(add(q,w),D,1.4);
            wood.vertex(sub(q,w),D,1.4);
            wood.vertex(move(move(q,D,.054),side,(detail()-.5)*.12),D,1.4);
            wood.faces.push(k,k+1,k+2);
          }
          s.sprig={mid,end,D,L,weight:.43+.57*detail()};
        }
      }
      group.push(seeds);
    }
    let scale=clamp(.43+L*.49);
    shoot(stem,max(6,ceil(L/.055)),scale,true);
    let count=max(5,floor(11*L));
    for(let j=0;j<count;j++){
      let t=.12+.83*(j+rand(.04,.94))/count,origin=stem(t),sign=j%2?1:-1;
      let v=dir(a+sign*rand(.57,1.2)), length=spread*rand(.73,1.19)*(1-.47*t);
      let lift=rand(-.1,.24),drop=droop*rand(.24,1.04),twist=rand(-.13,.13);
      let curve=u=>move(move(move(origin,v,length*(u-.19*u**3)),side,length*twist*u*u),
        up,length*(lift*u-drop*u**2.45));
      shoot(curve,max(5,ceil(length/.055)),rand(.78,1.19)*scale,false);
    }
  }
  if(type==='fir'){
    const trunk=t=>[.085*sin(4*t),4.05*t,.09*sin(8*t)];
    wood.tube(Array.from({length:25},(_,i)=>trunk(i/24)),.103,.01,.27,12);
    for(let k=0;k<8;k++){
      let count=k<5?6:5,phase=k*2.32;
      for(let j=0;j<count;j++){
        let level=.184+.107*k+rand(-.036,.036),L=(1.37-.139*k)*rand(.84,1.09);
        bough(trunk(level),phase+2*PI*j/count+rand(-.23,.23),L,
          rand(-.07,.12)+.043*k,L*.35+.11,rand(.63,1.05));
      }
    }
    for(let i=0;i<3;i++) bough(trunk(.934),2.1*i,.16,1.9,.14,.42);
  }else if(type==='shrub'){
    for(let i=0;i<27;i++){
      let a=i*2.4,dist=rand(.09,.98),p=move(mul(dir(a),dist*.72),up,1.05-dist*.65+rand(-.12,.18));
      wood.tube([mul(dir(a),.11),p],.026,.012,.29);
      bough(p,a+rand(-.7,.7),rand(.56,.96),rand(.27,.69),.47,rand(.64,1.1));
    }
  }else{
    wood.tube([[-.94,-.3,0],[-.98,1.85,0]],.097,.063,.33,12);
    bough([-.968,1.01,0],-.16,1.68,.05,.71,1.05);
    bough([-.98,1.51,0],.37,1.29,-.02,.55,.98);
    bough([-.94,.57,0],.27,1.18,.03,.44,.88);
  }
  if(type!=='branch'){
    // A small snow bank provides a ground contact and a common shadow receiver.
    const R=type==='fir' ? 0.92:1.12;
    const center=wood.vertex([0,.094,0],up,3);
    for(let i=1;i<=16;i++)for(let j=0;j<80;j++){
      const a=j*PI/40,u=i/16,r=R*u*(1+.084*sin(5*a)+.046*cos(9*a));
      let y=.094-.075*u**1.5-.14*u**9+.021*u*sin(4*a+u*3);
      let k=wood.vertex([cos(a)*r,y,sin(a)*r],unit(move(up,dir(a),(.13*u+1.34*u**8)/R)),3);
      let b=j===79?k-79:k+1;
      if(i===1)wood.faces.push(center,b,k);
      else wood.quad(k-80,b-80,b,k);
    }
  }
  const seeds=groups.flat(2);
  distribute(seeds);
  return {wood,groups,seeds,type};
}

// Sparse vertical columns. Overlapping samples of the SAME bough count only once.
// alpha = unblocked area, received = mean incident fraction with edge spill.
function distribute(seeds){
  const step=.027,columns=new Map();
  for(let s of seeds){
    let [x,y,z]=s.p,r=s.r;
    for(let i=ceil((x-r)/step);i<=(x+r)/step;i++)
    for(let j=ceil((z-r)/step);j<=(z+r)/step;j++){
      let u=1-Math.hypot(i*step-x,j*step-z)/r;
      if(u<0)continue;
      const key=i*4096+j;
      if(!columns.has(key))columns.set(key,[]);
      columns.get(key).push({s,y,u});
    }
  }
  for(let sites of columns.values()){
    const layers=new Map();
    for(let {s,y,u} of sites){
      if(!layers.has(s.id))layers.set(s.id,{y,capacity:0,samples:[]});
      let layer=layers.get(s.id);
      layer.samples.push(s);layer.y=max(layer.y,y);
      layer.capacity=max(layer.capacity,profile('span',u)*min(1,s.r/.105)*sqrt(1-s.T[1]**2));
    }
    let remaining=1;
    for(let layer of [...layers.values()].sort((a,b)=>b.y-a.y)){
      for(let s of layer.samples){
        s.sky+=+(remaining===1);s.received+=remaining;s.area++;
      }
      remaining*=1-layer.capacity;
    }
  }
  for(let s of seeds){
    s.sky=s.area?s.sky/s.area:1;
    s.received=s.area?s.received/s.area:1;
  }
}
function profile(mode,u){
  return mode==='shell'?(1-(1-clamp(u))**2)**4:1-(1-clamp(u))**4;
}

// Two paper-derived edge profiles on exactly the same shoot ribbons.
function displacement(tree,mode,h){
  let mesh=new Mesh(),N=16;
  for(let shoot of tree.groups.flat()){
    const heights=shoot.map(s=>h*(mode==='shell'?s.sky:s.received*min(1,s.r/.105)));
    let last;
    shoot.forEach(({p,T,r,t,id},i)=>{
      let side=unit(cross(T,up)),start=mesh.vertices.length/8;
      let H=(heights[i]*2+heights[max(0,i-1)]+heights[min(i+1,heights.length-1)])/4;
      for(let j=0;j<=N;j++){
        let x=2*j/N-1,u=min(1-abs(x),min(t,1-t)*shoot.length*.68);
        let y=profile(mode,u)*H;
        let v=move(move(p,side,r*x),up,.018+y-.02*x*x);
        mesh.vertex(v,[0,0,0],2,id);
        if(i&&j&&(H>0.001||heights[i-1]>.001))mesh.quad(last+j-1,last+j,start+j,start+j-1);
      }
      last=start;
    });
  }
  return mesh;
}

// Compact anisotropic kernels. The uniform baseline shares one volume and
// one horizontal radius. The guided version never blends across bough IDs.
function kernels(group,mode,{depth:h,join,hang}){
  const out=[];
  function put(p,t,a,b,c){
    if(min(a,b,c)<.006)return;
    let side=unit(cross(t,up));
    out.push({p,t,side,n:cross(side,t),a,b,c});
  }
  for(let shoot of group){
    for(let i=0;i<shoot.length;i++){
      let {p,T,r,t,main,received,load,tip,step,sprig}=shoot[i];
      let slope=sqrt(max(0,1-T[1]**2)),sky=received;
      if(mode==='uniform'){
        if(sky<.12)continue;
        const radius=(.058+join*.168)*min(1,sqrt(h/.18));
        put(move(p,up,h*.34),[1,0,0],radius,radius,h*.47);
      }else if(mode==='flakes'){
        if(i%2||sky<.06)continue;
        put(move(p,up,.029),[1,0,0],min(.05,r*.69),min(.049,r*.65),min(.047,h*.25));
      }else{
        // A local average stabilises the profile along a shoot, not across gaps.
        let access=(2*sky+shoot[max(0,i-1)].received+shoot[min(shoot.length-1,i+1)].received)/4;
        let support=min(1,r/.09)*(.36+.64*slope);
        let height=h*load*support*(.11+.89*sqrt(access))*tip;
        if(main&&t===0&&access<.03)continue;
        if(height<.017)continue;
        let edge=main ? 0.12*t**3:t**2;
        let width=(r*.56+min(.105,height*.39)*join*1.43)*min(1,sqrt(height/.085));
        let tail=hang*edge*min(h,.36)*(.27+.5*(1-slope))*tip*sqrt(access);
        // Endpoints stay attached. A tapered second lobe follows the shoot down.
        let center=move(p,up,height*.35+.009-tail*.26);
        let axis=unit([T[0],T[1]*.64,T[2]]);
        put(center,axis,max(step*.73,width*1.19),width,height*.56+tail*.36);
        if(!main&&tail>.019){
          let q=move(move(p,T,width*.13),up,-tail*.46);
          put(q,axis,width*.8,width*.72,tail*.76+.015);
        }
        if(sprig&&height>.038&&hang>.04){
          let {mid,end,D,L,weight}=sprig;
          let w=min(.053,height*.39,width*.66)*weight*(.63+.46*hang);
          let fraction=min(1.04,hang*(.61+weight*.61)*sqrt(height/.12));
          // Grow from the supporting shoot outward, leaving bare tips.
          for(let j=1;j<=5;j++){
            let u=fraction*j/5;
            let a=u<.5?move(p,sub(mid,p),u*2):move(mid,sub(end,mid),2*u-1);
            let b=w*(1-.53*u);
            put(a,D,max(b,L*fraction*.173),b,b*1.3);
          }
        }
      }
    }
  }
  return out;
}

// Surface nets. Use local boxes per bough so empty space between branches is free.
const edges=[];
for(let i=0;i<8;i++)for(let j of [1,2,4])if(!(i&j))edges.push([i,i|j]);
function polygonize(mesh,balls,dx,id,mode){
  if(!balls.length)return;
  let lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
  const scale=mode==='flakes'?1.19:1.47;
  for(let s of balls){
    s.ext=s.p.map((p,j)=>{
      let v=scale*sqrt((s.a*s.t[j])**2+(s.b*s.side[j])**2+(s.c*s.n[j])**2);
      lo[j]=min(lo[j],p-v);hi[j]=max(hi[j],p+v);return v;
    });
  }
  lo=lo.map(x=>x-2*dx);
  const [X,Y,Z]=lo.map((x,j)=>ceil((hi[j]-x)/dx)+3),XY=X*Y;
  let grid=new Float32Array(XY*Z),verts=new Int32Array(XY*Z);
  // Smooth maximum avoids density-dependent inflation at crowded junctions.
  for(let {p,t,side,n,a,b,c,ext} of balls){
    let [x0,y0,z0]=sub(p,lo),[w,h,d]=ext;
    let l=ceil((x0-w)/dx),right=floor((x0+w)/dx);
    let U=mul(t,1/(a*scale)),V=mul(side,1/(b*scale)),W=mul(n,1/(c*scale));
    for(let k=ceil((z0-d)/dx);k*dx<=z0+d;k++)
    for(let j=ceil((y0-h)/dx);j*dx<=y0+h;j++){
      let z=k*dx-z0,y=j*dx-y0,m=k*XY+j*X;
      let u=U[1]*y+U[2]*z,v=V[1]*y+V[2]*z,f=W[1]*y+W[2]*z;
      for(let i=l;i<=right;i++){
        let x=i*dx-x0,q=1-(U[0]*x+u)**2-(V[0]*x+v)**2-(W[0]*x+f)**2;
        if(q<=0)continue;
        let old=grid[m+i],blend=mode==='uniform' ? 0.34:.175;
        grid[m+i]=mode==='flakes'?max(old,q):max(old,q)+max(0,blend-abs(q-old))**2/(4*blend);
      }
    }
  }
  const offsets=[0,1,X,1+X,XY,XY+1,XY+X,XY+X+1],stride=[1,X,XY];
  const iso=1-1/(scale*scale);
  const f=new Float32Array(8);
  for(let k=0;k<Z-1;k++)for(let j=0;j<Y-1;j++)for(let i=0;i<X-1;i++){
    let m=k*XY+j*X+i;
    let inside=grid[m]>iso;
    if(inside===(grid[m+1]>iso)&&inside===(grid[m+X]>iso)&&inside===(grid[m+1+X]>iso)
      &&inside===(grid[m+XY]>iso)&&inside===(grid[m+XY+1]>iso)
      &&inside===(grid[m+XY+X]>iso)&&inside===(grid[m+XY+X+1]>iso))continue;
    for(let b=0;b<8;b++)f[b]=grid[m+offsets[b]]-iso;
    let x=0,y=0,z=0,count=0;
    for(let [a,b] of edges){
      if((f[a]>0)===(f[b]>0))continue;
      const t=f[a]/(f[a]-f[b]);
      x+=(a&1)+((b^a)===1?t:0); y+=((a>>1)&1)+((b^a)===2?t:0);
      z+=(a>>2)+((b^a)===4?t:0);count++;
    }
    let pos=[lo[0]+(i+x/count)*dx,lo[1]+(j+y/count)*dx,lo[2]+(k+z/count)*dx];
    // Continuous world-space warp, bounded below the local support radius.
    if(mode==='guided'){
      const [u,v,w]=pos;
      pos[1]+=.009*sin(29*u+8*w)*sin(27*w+17*v)+.003*cos(68*u+37*v-52*w);
      pos[0]+=.005*sin(33*w+12*u)*cos(41*v);
      pos[2]+=.004*sin(40*v+17*w+33*u);
    }
    let v=verts[m]=mesh.vertex(pos,[0,0,0],2,id);
    for(let ax=0;ax<3;ax++){
      if(inside===(f[1<<ax]>0))continue;
      let u=stride[(ax+1)%3],w=stride[(ax+2)%3];
      if(inside)mesh.quad(v,verts[m-u],verts[m-u-w],verts[m-w]);
      else mesh.quad(v,verts[m-w],verts[m-u-w],verts[m-u]);
    }
  }
}

function normals(mesh){
  let v=mesh.vertices,F=mesh.faces;
  for(let i=0;i<F.length;i+=3){
    let a=8*F[i],b=8*F[i+1],c=8*F[i+2];
    let x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2],
      u=v[c]-v[a],w=v[c+1]-v[a+1],t=v[c+2]-v[a+2];
    for(let j=i;j<i+3;j++){
      let q=8*F[j]+3;
      v[q]+=y*t-z*w;v[q+1]+=z*u-x*t;v[q+2]+=x*w-y*u;
    }
  }
  for(let i=3;i<v.length;i+=8){
    let d=Math.hypot(v[i],v[i+1],v[i+2])||1;
    v[i]/=d;v[i+1]/=d;v[i+2]/=d;
  }
  return mesh;
}
// Re-sample the actual merged caps. Do not dilate the silhouette in image space.
// A separate height map per bough preserves openings and lower layers.
function coatTops(mesh,amount,step){
  const v=mesh.vertices, sky=new Map(), layers=new Map(), stride=4096;
  const bin=(x,z)=>Math.round(x/step)*stride+Math.round(z/step);
  for(let i=0;i<v.length;i+=8){
    if(v[i+4]<=0)continue;
    const id=v[i+7],k=bin(v[i],v[i+2]),y=v[i+1];
    if(!layers.has(id))layers.set(id,new Map());
    const patch=layers.get(id);
    if(!patch.has(k)||patch.get(k).y<y)patch.set(k,{y,lift:0});
    if(!sky.has(k)||sky.get(k)<y)sky.set(k,y);
  }
  const window=[];
  for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++){
    if(x*x+z*z<=9)window.push(x*stride+z);
  }
  for(let patch of layers.values()){
    for(let [key,site] of patch){
      let count=0,available=0,sum=0;
      for(let d of window){
        let k=key+d,adj=patch.get(k);
        if(!adj||abs(adj.y-site.y)>step*3.5)continue;
        count++;
        sum+=adj.y-site.y;
        available+=+(sky.get(k)-adj.y<step*.75);
      }
      const support=count/window.length, dip=clamp(sum/count/step);
      site.lift=amount*(available/count)*profile('span',support*.6)*(.65+.35*dip);
    }
  }
  // Smooth within the same connected neighbourhood. Only move top vertices.
  const liftField=new Float32Array(v.length/8);
  for(let i=0;i<v.length;i+=8){
    if(v[i+4]<=0)continue;
    const patch=layers.get(v[i+7]),key=bin(v[i],v[i+2]),site=patch.get(key);
    let top=clamp(1-(site.y-v[i+1])/(step*1.8));
    if(!top)continue;
    let lift=0,count=0;
    for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
      let n=patch.get(key+x*stride+z);
      if(n&&abs(n.y-site.y)<step*2){lift+=n.lift;count++}
    }
    liftField[i/8]=top*(lift/count)*clamp(v[i+4]*1.65);
  }
  // Relax only the new displacement along mesh edges to remove bin boundaries.
  const sum=new Float32Array(liftField.length),degree=new Uint16Array(liftField.length);
  const f=mesh.faces;
  for(let pass=0;pass<4;pass++){
    sum.fill(0);degree.fill(0);
    for(let j=0;j<f.length;j+=3){
      const a=f[j],b=f[j+1],c=f[j+2];
      sum[a]+=liftField[b]+liftField[c];degree[a]+=2;
      sum[b]+=liftField[c]+liftField[a];degree[b]+=2;
      sum[c]+=liftField[a]+liftField[b];degree[c]+=2;
    }
    for(let j=0;j<liftField.length;j++)if(liftField[j]&&degree[j])
      liftField[j]=mix(liftField[j],sum[j]/degree[j],.66);
  }
  for(let i=0;i<v.length;i+=8){
    v[i+1]+=liftField[i/8];
    v[i+3]=v[i+4]=v[i+5]=0;
  }
  return normals(mesh);
}
function snow(tree,mode,params){
  if(params.depth===0||mode==='bare')return new Mesh();
  if(mode==='shell'||mode==='span')return normals(displacement(tree,mode,params.depth));
  let m=new Mesh(),dx=tree.type==='branch' ? 0.014:.022;
  if(mode==='coat'){
    const caps=snow(tree,'guided',{...params,depth:params.depth*.8});
    return coatTops(caps,params.depth*.2,dx*1.25);
  }
  if(mode==='uniform')polygonize(m,kernels(tree.groups.flat(),mode,params),dx,0,mode);
  else tree.groups.forEach((g,i)=>polygonize(m,kernels(g,mode,params),mode==='flakes' ? 0.017:dx,i+1,mode));
  return normals(m);
}
return {growTree,snow,unit,cross,up,max,min,sin,cos,clamp,profile};
}
const {growTree,snow,unit,cross,up,max,min,sin,cos,clamp}=snowLibrary();
if(typeof module!=='undefined')module.exports=snowLibrary();
