'use strict';
const $=s=>document.querySelector(s);
const methods={
  flakes:['碎积雪','Discrete patches'],uniform:['统一融合','Uniform blending'],
  shell:['贴面位移','Grosbellet et al.'],span:['多层再分配','von Festenberg & Gumhold'],
  guided:['分簇融合','Branch-aware blending'],coat:['融合后覆雪','Layered accumulation'],bare:['无雪模型','Bare branches']
};
const config={
  fir:[[0,2.05,0],5.18],shrub:[[0,.78,0],3.72],branch:[[-.05,1.04,0],2.57]
};
let type='fir',modes=['uniform','coat'],dual=true,diagnostic=false;
let yaw,pitch,zoom,pan,wood,frame=0;
const caps=[null,null],params={},controls=[...document.querySelectorAll('input')];
const panes=[$('#left'),$('#right')], stage=$('.stage');
function fail(e){
  $('#busy').hidden=true;$('#error').hidden=false;$('#error').textContent='雪面生成失败，请查看浏览器控制台';
  console.error(e);
}
function home(){yaw=type==='branch' ? 0.07:.44;pitch=.105;zoom=1;pan=[0,0];redraw()}
function changeTree(){
  wood?.dispose();wood=upload(growTree(type).wood);
  for(let i=0;i<2;i++){caps[i]?.dispose();caps[i]=null;targets[i].dirty=true}
  home();calculate();
}
function redraw(){
  if(frame)return;
  frame=requestAnimationFrame(()=>{
    frame=0;
    let dpr=min(1.75,devicePixelRatio),w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const [center,diam]=config[type];
    const vertical=dual&&stacked.matches;
    const mid=dual?Math.floor((vertical?h:w)/2):0;
    for(let i=dual?0:1;i<2;i++){
      let x=i&&!vertical?mid:0,y=!i&&vertical?mid:0;
      renderView(i,x,y,vertical?w:(i?w-mid:mid),vertical?(i?mid:h-mid):h,
        {wood,cap:caps[i],center,diam,yaw,pitch,zoom,pan,diagnostic});
    }
  });
}

// Blob workers keep file:// usable without a local server or a CDN.
function buildWorker(){
  const {snow,growTree}=snowLibrary();
  let tree;
  onmessage=({data:{key,mode,type,params}})=>{
    if(type!==tree?.type)tree=growTree(type);
    const result=snow(tree,mode,params);
    let vertices=new Float32Array(result.vertices),faces=new Uint32Array(result.faces);
    postMessage({key,vertices,faces},[vertices.buffer,faces.buffer]);
  };
}
const url=URL.createObjectURL(new Blob([snowLibrary.toString(),'\n(',buildWorker.toString(),')()'],{type:'text/javascript'}));
const workers=panes.map((pane,i)=>{
  const worker=new Worker(url);
  worker.onerror=fail;
  worker.onmessage=({data})=>{
    worker.running=false;
    if(worker.want===data.key){
      caps[i]?.dispose();caps[i]=upload(data);
      caps[i].key=data.key;
      targets[i].dirty=true;redraw();
      pane.querySelector('.count').textContent='雪面  '+caps[i].count.toLocaleString('en-US')+' 三角形';
    }
    dispatch(i);
  };
  return worker;
});
function dispatch(i){
  const w=workers[i];
  if(w.want&&w.want!==caps[i]?.key&&!w.running){
    w.running=true;w.postMessage({type,mode:modes[i],key:w.want,params});
  }
  $('#busy').hidden=workers.every((v,j)=>!v.want||v.want===caps[j]?.key);
}
function calculate(){
  workers.forEach((w,i)=>{
    let m=modes[i];
    w.want=!dual&&!i?'':[type,m,params.depth,['guided','uniform','coat'].includes(m)?params.join:0,
      ['guided','coat'].includes(m)?params.hang:0].join('/');
    dispatch(i);
  });
  const visible=dual?modes:[modes[1]];
  $('#hang').disabled=!visible.some(m=>m==='guided'||m==='coat');
  $('#join').disabled=!visible.some(m=>m==='guided'||m==='uniform'||m==='coat');
  for(let el of controls)el.parentElement.style.opacity=el.disabled?'.38':'1';
}
function updateLabel(i){
  const pane=panes[i],m=modes[i];
  pane.querySelector('select').value=m;
  pane.querySelector('b').textContent=methods[m][0];
  pane.querySelector('small').textContent=methods[m][1];
}
panes.forEach((pane,i)=>{
  let label=i?'B':'A';
  pane.innerHTML='<div class="picker"><strong>'+label+'</strong><div><b></b><small></small></div>'+
    '<svg><use href="#down"/></svg><select aria-label="'+label+' 侧算法">'+
    Object.entries(methods).map(([key,[name]])=>'<option value="'+key+'">'+name+'</option>').join('')+
    '</select></div><div class="metrics"><svg><use href="#mesh"/></svg><span class="count"></span></div>';
  updateLabel(i);
  pane.querySelector('select').onchange=e=>{modes[i]=e.target.value;updateLabel(i);calculate()};
});
let delay;
function readParams(){
  controls.forEach(el=>{
    params[el.id]=Number(el.value)/100;
    el.style.setProperty('--pos',100*el.value/el.max+'%');
    el.parentElement.querySelector('output').textContent=el.value+(el.id==='depth'?' cm':'%');
  });
}
for(let el of controls){
  el.oninput=()=>{readParams();clearTimeout(delay);delay=setTimeout(calculate,125)};
  el.onchange=()=>{clearTimeout(delay);readParams();calculate()};
}
function setActive(id,value){
  document.querySelectorAll(id+' button').forEach(b=>{
    b.classList.toggle('active',b.dataset.value===value);
    b.setAttribute('aria-pressed',b.dataset.value===value);
  });
}
$('#model').onclick=e=>{
  let v=e.target.closest('button')?.dataset.value;
  if(!v||v===type)return;
  type=v;setActive('#model',v);changeTree();
};
$('#layout').onclick=e=>{
  let v=e.target.closest('button')?.dataset.value;
  if(!v)return;
  dual=v==='dual';stage.classList.toggle('single',!dual);
  $('.badge').hidden=!dual;setActive('#layout',v);calculate();redraw();
};
$('#diagnostic').onclick=()=>{
  diagnostic=!diagnostic;$('#diagnostic').classList.toggle('active',diagnostic);
  $('#diagnostic').setAttribute('aria-pressed',diagnostic);redraw();
};
$('#help').onclick=()=>$('#info').showModal();
$('#resetAll').onclick=()=>{
  for(let el of controls)el.value=el.defaultValue;
  if(diagnostic)$('#diagnostic').click();
  readParams();calculate();home();
};
const pointers=new Map();
function magnify(f){zoom=max(.48,min(6,zoom*f));redraw()}
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0012))};
canvas.ondblclick=home;canvas.oncontextmenu=e=>e.preventDefault();
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
};
canvas.onpointermove=e=>{
  let old=pointers.get(e.pointerId);
  if(!old)return;
  let x=e.clientX,y=e.clientY,dx=x-old[0],dy=y-old[1];
  pointers.set(e.pointerId,[x,y]);
  if(pointers.size===2){
    let [a,b]=[...pointers].find(([id])=>id!==e.pointerId)[1];
    magnify(Math.hypot(x-a,y-b)/max(1,Math.hypot(old[0]-a,old[1]-b)));
  }else if(e.buttons===2||e.shiftKey){
    const s=config[type][1]/zoom/min(canvas.clientHeight/(dual&&stacked.matches?2:1),
      canvas.clientWidth/(dual&&!stacked.matches?2:1));
    pan[0]-=dx*s;pan[1]+=dy*s;
  }else{
    yaw-=dx*.008;pitch=max(-1.51,min(1.51,pitch+dy*.008));
  }
  redraw();
};
canvas.onlostpointercapture=canvas.onpointercancel=e=>pointers.delete(e.pointerId);
const stacked=matchMedia('(max-width:650px) and (orientation:portrait)');
stacked.onchange=redraw;
new ResizeObserver(redraw).observe(canvas);
readParams();changeTree();
