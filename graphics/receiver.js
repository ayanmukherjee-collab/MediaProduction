import {makeSet} from './set.js';
import {vertex} from './shaders.js';

// A close-up of one of the stage monitors. The photos live on the curved
// phosphor mesh. Specular light is calculated in world space, including the
// lacquered top, machined trim and the curved glass.
const fragment=`#version 300 es
precision highp float;
in vec3 P,N;
in vec2 uv;
flat in vec4 mat;
out vec4 color;
uniform vec3 eye,accent;
uniform float channel,mirror,change;
uniform sampler2D imageMap,plate;
float grain(vec2 p){
  return fract(52.982*fract(dot(p,vec2(.06711,.005837))))-.5;
}
float spot(vec3 r,vec3 lamp,float sharp){
  return pow(max(dot(r,normalize(lamp)),0.),sharp);
}
vec3 tube(vec3 n,vec3 v,vec3 r){
  vec2 p=uv-.5;
  vec2 st=p*(.952+.111*dot(p,p))+.5;
  // Brief horizontal loss of sync during a channel change.
  float band=floor(st.y*66.);
  float snow=grain(gl_FragCoord.xy+floor(50.*change));
  st.x+=change*(.038*grain(vec2(band,change))+.008*snow);
  vec3 picture=texture(imageMap,st).rgb;
  picture.r=texture(imageMap,st+vec2(.0014+.012*change,0.)).r;
  picture=picture*(1.05+.043*sin(st.y*880.))+.039*snow;
  picture=mix(picture,vec3(.32+.57*snow),change*.83);
  float edge=pow(abs(2.*p.x),8.)+pow(abs(2.*p.y),8.);
  picture*=1.-.32*clamp(edge,0.,1.);
  float fres=pow(1.-max(0.,dot(v,n)),2.);
  float strip=exp(-abs(r.x+.19)*23.)*smoothstep(.15,.68,r.y);
  vec3 glare=vec3(.68,.78,1.)*(.36*spot(r,vec3(-.3,.7,1.),10.)+.19*strip);
  glare+=accent*.19*spot(r,vec3(1.,.4,.34),9.);
  return picture+.018+glare+fres*vec3(.22,.21,.33);
}
void main(){
  vec3 n=normalize(N),v=normalize(eye*vec3(1.,mirror,1.)-P),r=reflect(-v,n);
  vec3 c;
  int kind=int(mat.a+.5);
  if(kind>=10)c=tube(n,v,r);
  else if(kind==2)c=mat.rgb;
  else if(kind==3)c=vec3(.86,.88,.96)*texture(plate,vec2(uv.x,uv.y*.5)).r;
  else if(kind==4)c=vec3(1.,.29,.17)*texture(plate,vec2(uv.x,.5+uv.y*.5)).r;
  else if(kind==5)c=abs(mat.r-channel)<.1?vec3(1.,.34,.18):vec3(.16,.15,.2);
  else{
    vec3 key=normalize(vec3(-3.,6.,4.)-P);
    vec3 blue=normalize(vec3(-3.6,4.6,-3.2)-P);
    vec3 red=normalize(vec3(5.,3.1,.42)-P);
    vec3 rim=mix(vec3(.29,.38,1.),accent,.26);
    vec3 light=vec3(.25,.24,.34)+max(dot(n,key),0.)*vec3(.64,.64,.72);
    light+=rim*max(dot(n,blue),0.)*1.76+vec3(1.,.29,.44)*max(dot(n,red),0.);
    float fres=pow(1.-max(dot(v,n),0.),3.);
    float strength=(kind==1?.81:.24)*smoothstep(.02,.18,mat.r);
    float line=pow(max(0.,1.-abs(r.y-.46)),24.);
    vec3 spec=vec3(.6,.68,.95)*(spot(r,key,21.)*.41+line*.48);
    spec+=rim*(spot(r,blue,14.)*.65+spot(r,vec3(-.4,.84,-.22),22.));
    spec+=vec3(1.,.34,.40)*spot(r,red,26.);
    spec+=.39*accent*spot(r,vec3(-.81,-.22,-.6),10.);
    c=mat.rgb*light+strength*(spec+fres*vec3(.14,.18,.39));
    if(P.z>1.11) {
      float p=length((P.xy-vec2(-1.23,.265))*vec2(1.,1.1));
      c+=vec3(1.,.06,.01)*.38*exp(-p*21.);
      c+=accent*.087*exp(-abs(P.y-.4)*8.);
    }
    c*=.64+.36*smoothstep(0.,.96,P.y);
    c+=.023*grain(gl_FragCoord.xy);
  }
  float alpha=1.;
  if(mirror<0.){
    alpha=.20*(1.-smoothstep(0.,.63,P.y));
    if(alpha<=.001)discard;
    c*=.6;
  }
  color=vec4(c,alpha);
}`;

const colors=[[.32,.48,1],[1,.16,.24],[1,.56,.25],[.95,.2,.58],[.58,.42,1]];
export function mountReceiver(canvas,photo,state){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:false});
  if(!gl)return;
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniforms={};
  for(const name of ['eye','right','up','fore','shift','scale','mirror','channel','accent','change','imageMap','plate']){
    uniforms[name]=gl.getUniformLocation(program,name);
  }

  const {data,faces}=makeSet('receiver');
  for(const [type,buffer] of [[gl.ARRAY_BUFFER,data],[gl.ELEMENT_ARRAY_BUFFER,faces]]){
    gl.bindBuffer(type,gl.createBuffer());
    gl.bufferData(type,buffer,gl.STATIC_DRAW);
  }
  for(let i=0;i<4;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,[3,3,4,2][i],gl.FLOAT,false,48,[0,12,24,40][i]);
  }
  gl.enable(gl.DEPTH_TEST);
  const target=gl.TEXTURE_2D;
  for(const [unit,name] of ['imageMap','plate'].entries()){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(target,gl.createTexture());
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.uniform1i(uniforms[name],unit);
  }
  const surface=document.createElement('canvas');
  const ctx=surface.getContext('2d',{alpha:false});
  let channel=-1,revision=0,request=0,start=0,visible=false;

  function upload(unit){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,surface);
    gl.generateMipmap(target);
  }
  function printTextures(){
    surface.width=864;surface.height=600;
    const zoom=Math.max(surface.width/photo.naturalWidth,surface.height/photo.naturalHeight);
    const w=photo.naturalWidth*zoom,h=photo.naturalHeight*zoom;
    ctx.drawImage(photo,(864-w)*.5,(600-h)*.5,w,h);
    ctx.fillStyle='#fff';ctx.shadowBlur=6;ctx.shadowColor='black';
    ctx.font='bold 36px monospace';
    ctx.fillText('CH 0'+(channel+1),59,80);
    upload(0);
    surface.width=512;surface.height=256;
    ctx.textAlign='center';ctx.fillStyle='white';
    ctx.font='900 94px Arial';ctx.fillText('MCPODIA',256,98,472);
    ctx.font='bold 128px monospace';ctx.fillText('0'+(channel+1),256,239);
    upload(1);
  }

  // A locked three-quarter shot. Only the lens moves when an input is changed.
  function draw(now){
    request=0;
    if(channel<0||!visible||gl.isContextLost())return;
    const p=state.paused||!start?1:Math.min(1,Math.max(0,(now-start)/610));
    const arc=Math.sin(Math.PI*p)*(1-p);
    const angle=-.53-.18*arc,tilt=.187+.059*arc;
    const x=Math.sin(angle),z=Math.cos(angle),sy=Math.sin(tilt),cy=Math.cos(tilt);
    const distance=10.4-.67*arc;
    const f=distance/2.43;
    gl.uniform3f(uniforms.eye,x*cy*distance,1.54+sy*distance,z*cy*distance);
    gl.uniform3f(uniforms.fore,-x*cy,-sy,-z*cy);
    gl.uniform3f(uniforms.right,z,0,-x);
    gl.uniform3f(uniforms.up,-x*sy,cy,-z*sy);
    gl.uniform2f(uniforms.shift,.025,.05);
    gl.uniform2f(uniforms.scale,f*canvas.height/canvas.width,f);
    gl.uniform3fv(uniforms.accent,colors[channel]);
    gl.uniform1f(uniforms.change,Math.pow(1-p,5));
    gl.uniform1f(uniforms.channel,channel);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    for(const mirror of [-1,1]){
      gl.uniform1f(uniforms.mirror,mirror);
      gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_INT,0);
    }
    canvas.classList.add('ready');
    if(p<1)request=requestAnimationFrame(draw);
  }
  function render(){
    if(!request&&visible)request=requestAnimationFrame(draw);
  }
  async function tune(index){
    const ticket=++revision;
    try{await photo.decode()}catch{return}
    if(revision!==ticket)return;
    start=channel<0||!visible||state.paused?0:performance.now();
    channel=index;
    printTextures();
    render();
  }
  new ResizeObserver(()=>{
    const ratio=Math.min(devicePixelRatio,2,1380/canvas.clientWidth);
    canvas.width=Math.max(1,Math.round(canvas.clientWidth*ratio));
    canvas.height=Math.max(1,Math.round(canvas.clientHeight*ratio));
    gl.viewport(0,0,canvas.width,canvas.height);
    render();
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(!visible)start=0;
    render();
  }).observe(canvas);
  canvas.addEventListener('webglcontextlost',()=>canvas.classList.remove('ready'));
  return {tune};
}
