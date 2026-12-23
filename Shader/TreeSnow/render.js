'use strict';
const canvas=document.querySelector('#scene');
const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true});
if(!gl){
  document.querySelector('#error').hidden=false;
  throw Error('WebGL 2 unavailable');
}
function program(vs,fs){
  const prog=gl.createProgram();
  function attach(type,src){
    let s=gl.createShader(type);
    gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog,s);
  }
  attach(gl.VERTEX_SHADER,vs);attach(gl.FRAGMENT_SHADER,fs);gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  return prog;
}
const shaderNoise=`
float hash(vec2 p) {
  vec3 r=fract(p.xyx*vec3(.1031,.1030,.0973));
  r+=dot(r,r.yzx+33.33);
  return fract((r.x+r.y)*r.z);
}
float noise(vec2 p){
  vec2 u=fract(p),a=floor(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(a),hash(a+vec2(1,0)),u.x),mix(hash(a+vec2(0,1)),hash(a+1.),u.x),u.y);
}
float fbm(vec2 p){
  return noise(p)*.5+noise(p*2.17)*.28+noise(p*4.48)*.14+noise(p*9.21)*.08;
}
`;
// Distant ridges. Same backdrop in both views to make small silhouette changes visible.
const sky=program(`
out vec2 uv;
void main(){
  uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);
  gl_Position=vec4(uv*2.-1.,.9999,1.);
}`,`
in vec2 uv;
out vec4 color;
uniform vec3 offset;
`+shaderNoise+`
void main(){
  vec2 p=vec2((uv.x-.5)*offset.x+offset.y,uv.y+offset.z);
  vec3 c=mix(vec3(.85,.90,.97),vec3(.25,.51,.79),smoothstep(.28,1.16,p.y));
  float cloud=fbm(p*vec2(3.,9.)+8.)+.15*fbm(p*vec2(8.,37.));
  c=mix(c,vec3(.94,.96,1.),smoothstep(.44,.83,cloud)*.53);
  for(int i=0;i<4;i++){
    float k=float(i);
    float x=p.x*1.9+k*6.9+2.2;
    float ridge=.48-.117*k+.32*(fbm(vec2(x,5.7))-.43)+.028*noise(vec2(x*18.,5.));
    float d=ridge-p.y;
    float rock=fbm(vec2(x*4.+p.y*9.,p.y*11.+k));
    vec3 shade=mix(vec3(.39,.56,.77),vec3(.115,.245,.40),k/3.);
    shade+=.13*(rock-.35);
    float frost=smoothstep(.39,.72,rock-d*1.34)*max(.0,1.-k*.44);
    shade=mix(shade,vec3(.85,.91,1.),frost);
    shade=mix(shade,vec3(.78,.85,.95),.15+.39*smoothstep(.0,.24,d));
    c=mix(c,shade,smoothstep(-.016,.016,d));
  }
  color=vec4(c+(hash(gl_FragCoord.xy)-.5)*.013,1.);
}`);
const vertex=`
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec2 attribs;
uniform mat3 view;
uniform vec3 center,scale;
out vec3 P,N;
out vec2 kind;
void main(){
  P=position;N=normal;kind=attribs;
  gl_Position=vec4((view*(position-center))*scale,1.);
}`;
const depth=program(vertex,'void main(){}');
const lit=program(vertex,`
in vec3 P,N;
in vec2 kind;
uniform mat3 lightView;
uniform vec3 sun,origin,eye;
uniform highp sampler2DShadow map;
uniform bool diagnostic;
out vec4 color;
`+shaderNoise+`
float shade(vec3 n){
  vec3 q=(lightView*(P+n*.007-origin))*vec3(.19,.19,-.08)+.5;
  float f=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)
    f+=texture(map,q+vec3(vec2(i,j)*.00086,-.00048));
  return f/9.;
}
void main(){
  vec3 n=normalize(N);
  float k=kind.x;
  if(k>1.&&k<2.&&dot(n,eye)<0.) n=-n;
  vec2 q=vec2(P.x+P.z*.68,P.y+P.z*.4);
  float light=shade(n),d=max(0.,dot(n,sun));
  float ao=.5+.5*n.y;
  vec3 c;
  if(k>1.99){
    float flake=fbm(q*27.)-.5;
    float rim=pow(1.-abs(dot(n,eye)),3.);
    c=mix(vec3(.31,.43,.61),vec3(.66,.785,.965),ao);
    c*=.81+.19*light;
    c+=vec3(.455,.322,.166)*light*max(0.,d+.055*flake);
    c+=.058*rim+.046*flake+(hash(floor(q*660.))-.5)*.035;
    c-=max(vec3(0.),c-.91)*.58;
    if(k>2.5)c*=.72+.28*smoothstep(.065,.46,length(P.xz));
    if(diagnostic&&k<2.5){
      vec3 hue=.59+.37*cos(vec3(.2,2.3,4.4)+kind.y*2.4);
      c=mix(c,hue*(.61+.6*d*light),.77);
    }
  }else{
    float grain=fbm(q*vec2(87.,17.));
    vec3 base=k<1.?mix(vec3(.092,.055,.044),vec3(.46,.32,.23),grain):
      mix(vec3(.023,.098,.103),vec3(.137,.33,.27),k-1.);
    c=base*(.48+.28*ao+.91*d*light)+vec3(.03,.042,.073);
  }
  color=vec4(c,1.);
}`);
function upload(mesh){
  const vao=gl.createVertexArray(), vb=gl.createBuffer(),ib=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vb);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(mesh.vertices),gl.STATIC_DRAW);
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,32,i*12);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(mesh.faces),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {
    count:mesh.faces.length/3,
    draw(){gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,this.count*3,gl.UNSIGNED_INT,0)},
    dispose(){gl.deleteVertexArray(vao);gl.deleteBuffer(vb);gl.deleteBuffer(ib)}
  };
}
function axes(eye){
  let right=unit(cross(up,eye)),v=cross(eye,right);
  return [0,1,2].flatMap(j=>[right[j],v[j],eye[j]]);
}
const sun=unit([-.72,.88,.43]),lightView=axes(sun),resolution=1536;
function shadowTarget(){
  let tex=gl.createTexture(),fb=gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,resolution,resolution);
  for(let [key,val] of [
    [gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],
    [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]
  ])gl.texParameteri(gl.TEXTURE_2D,key,val);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Depth framebuffer');
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  return {tex,fb,dirty:true};
}
const targets=[shadowTarget(),shadowTarget()];
const uniform=(p,name)=>gl.getUniformLocation(p,name);
const vector=(p,name,v)=>gl.uniform3fv(uniform(p,name),v);
const matrix=(p,name,m)=>gl.uniformMatrix3fv(uniform(p,name),false,m);
function renderView(i,x,y,w,h,state){
  const {wood,cap,center,diam,yaw,pitch,zoom,pan,diagnostic}=state;
  const eye=[sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch)];
  const view=axes(eye),s=2*zoom/max(w,h)/diam;
  const target=targets[i];
  gl.enable(gl.DEPTH_TEST);
  if(target.dirty){
    gl.bindFramebuffer(gl.FRAMEBUFFER,target.fb);
    gl.viewport(0,0,resolution,resolution);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(depth);matrix(depth,'view',lightView);vector(depth,'center',center);
    vector(depth,'scale',[.38,.38,-.16]);
    wood.draw();cap?.draw();target.dirty=false;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  }
  gl.viewport(x,y,w,h);
  gl.disable(gl.DEPTH_TEST);gl.useProgram(sky);
  vector(sky,'offset',[w/h,yaw*.22,pitch*.2]);gl.bindVertexArray(null);
  gl.drawArrays(gl.TRIANGLES,0,3);
  gl.enable(gl.DEPTH_TEST);gl.useProgram(lit);
  matrix(lit,'view',view);matrix(lit,'lightView',lightView);
  vector(lit,'sun',sun);vector(lit,'origin',center);vector(lit,'eye',eye);
  vector(lit,'center',center.map((v,j)=>v+pan[0]*view[3*j]+pan[1]*view[3*j+1]));
  vector(lit,'scale',[s*h,s*w,-.13]);
  gl.uniform1i(uniform(lit,'diagnostic'),diagnostic);
  gl.bindTexture(gl.TEXTURE_2D,target.tex);wood.draw();cap?.draw();
}
