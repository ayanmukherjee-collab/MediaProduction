import {makeSet} from './set.js';
import {vertex} from './shaders.js';

// One locked view from the wings. The only animated light comes from
// changing the feed on the monitor and its spill on the equipment below.
const fragment=`#version 300 es
precision highp float;
in vec3 P,N;
in vec2 uv;
flat in vec4 mat;
out vec4 color;
uniform vec3 eye;
uniform vec2 resolution,focus;
uniform float channel,change;
uniform sampler2D imageMap,previousMap,plate,hall;
float grain(vec2 p){
  return fract(52.982*fract(dot(p,vec2(.06711,.005837))))-.5;
}
float spot(vec3 r,vec3 lamp,float sharp){
  return pow(max(dot(r,normalize(lamp)),0.),sharp);
}
vec3 stage(vec3 accent){
  // Defocus the house lights behind the shooting position. Texture coordinates
  // stay centred on the monitor as the layout changes aspect ratio.
  vec2 xy=gl_FragCoord.xy/resolution;
  vec2 p=(xy-focus)*resolution/resolution.x;
  vec2 st=vec2(.5,.436)+p*vec2(.84,-1.03);
  vec3 venue=textureLod(hall,st,2.7).rgb;
  float haze=venue.g*.76+venue.r*.24;
  float warm=smoothstep(-.08,.35,p.x);
  vec3 light=mix(vec3(.23,.28,.83),vec3(.82,.13,.25),warm);
  light+=.24*accent;
  vec3 c=vec3(.025,.021,.047);
  c+=light*(.61*haze*haze+.23*haze)+.57*pow(haze,10.);
  // Raking beams in the haze between the case and the audience.
  float d=p.x-.48*p.y+.36;
  float beams=.22*exp(-abs(d)*29.)+.12*exp(-abs(d-.09)*49.);
  c+=vec3(.34,.48,1.)*beams*smoothstep(-.24,.24,p.y);
  c*=1.-.76*smoothstep(.16,.56,length(p*vec2(.78,1.)));
  c+=.019*grain(gl_FragCoord.xy);
  return c;
}
vec3 tube(vec3 n,vec3 v,vec3 r){
  vec2 p=uv-.5;
  vec2 st=p*(.952+.111*dot(p,p))+.5;
  float line=1.6*change-.3-st.y;
  vec3 picture=mix(texture(previousMap,st).rgb,texture(imageMap,st).rgb,smoothstep(-.3,.3,line));
  picture+=.062*exp(-abs(line)*29.);
  picture=picture*(.94+.035*sin(st.y*490.))+.035*grain(gl_FragCoord.xy);
  float edge=pow(abs(2.*p.x),8.)+pow(abs(2.*p.y),8.);
  picture*=1.-.32*clamp(edge,0.,1.);
  float fres=pow(1.-max(0.,dot(v,n)),2.);
  float strip=exp(-abs(r.x+.19)*23.)*smoothstep(.15,.68,r.y);
  vec3 glare=vec3(.68,.78,1.)*(.22*spot(r,vec3(-.3,.7,1.),13.)+.17*strip);
  return picture+.016+glare+fres*vec3(.19,.17,.28);
}
void main(){
  vec3 n=normalize(N),v=normalize(eye-P),r=reflect(-v,n);
  // The last mip contains the average light of the frame. Read it in
  // the shader so switching feeds never needs a pixel readback to JS.
  vec3 accent=mix(textureLod(previousMap,vec2(.5),10.).rgb,textureLod(imageMap,vec2(.5),10.).rgb,change);
  vec3 c;
  int kind=int(mat.a+.5);
  if(kind==11)c=stage(accent);
  else if(kind>=10)c=tube(n,v,r);
  else if(kind==2)c=mat.rgb;
  else if(kind==3)c=vec3(.72,.75,.81)*texture(plate,vec2(uv.x,uv.y*.25)).r;
  else if(kind==4)c=vec3(1.,.29,.17)*texture(plate,vec2(uv.x,.25+uv.y*.25)).r;
  else if(kind==5)c=abs(mat.r-channel)<.1?vec3(1.,.34,.18):vec3(.16,.15,.2);
  else{
    vec3 key=normalize(vec3(-1.,6.,4.)-P);
    vec3 blue=normalize(vec3(-4.6,4.6,-3.2)-P);
    vec3 red=normalize(vec3(5.,2.3,-1.2)-P);
    vec3 rim=vec3(.33,.41,1.);
    vec3 light=vec3(.22,.21,.34)+max(dot(n,key),0.)*vec3(.48,.48,.58);
    light+=rim*max(dot(n,blue),0.)*1.51+vec3(.97,.22,.34)*max(dot(n,red),0.);
    float fres=pow(1.-max(dot(v,n),0.),3.);
    float strength=kind==7?.38:kind==8?.14:kind==1?.45:.17;
    float line=pow(max(0.,1.-abs(r.y-.46)),24.);
    vec3 spec=vec3(.6,.68,.95)*(spot(r,key,21.)*.52+line*.61);
    spec+=rim*(spot(r,blue,14.)*1.15+spot(r,vec3(-.4,.84,-.22),22.));
    spec+=vec3(1.,.24,.32)*spot(r,red,23.);
    vec3 base=mat.rgb;
    if(kind==9)base=vec3(.065,.064,.08)+.58*texture(plate,vec2(uv.x,.5+uv.y*.5)).r;
    float textureGrain=grain(gl_FragCoord.xy);
    c=base*light+strength*(spec+fres*vec3(.18,.23,.49));
    if(kind==7)c*=.79+.13*sin(3.7*P.x)+.18*textureGrain;
    if(kind==6||kind==9)c+=.016*textureGrain;
    // Soft contact shadow, with reflected tube light on the metal lip.
    vec2 delta=abs(P.xz)-vec2(1.91,1.24);
    float shadow=1.-smoothstep(-.08,.45,max(delta.x,delta.y));
    float screenLight=exp(-.38*P.x*P.x-1.55*abs(P.y-.14))*smoothstep(1.,1.52,P.z);
    c*=1.-.84*shadow*exp(-abs(P.y)*6.);
    c+=accent*(.24+.38*max(0.,n.y))*screenLight;
    c*=.6+.4*smoothstep(-1.9,.6,P.y);
    c+=.023*textureGrain;
  }
  color=vec4(c,1.);
}`;

export function mountReceiver(canvas,photo,state,logo){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false});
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
  for(const name of ['eye','right','up','fore','shift','scale','mirror','channel','change',
    'imageMap','previousMap','plate','hall','focus','resolution']){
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
  for(const [unit,name] of ['imageMap','previousMap','plate','hall'].entries()){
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
  let channel=-1,revision=0,request=0,start=0,visible=false,feed=0;

  function upload(unit,source=surface){
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.generateMipmap(target);
  }
  const venue=new Image();
  venue.src=new URL('../media/3.webp',import.meta.url).href;
  const backdrop=venue.decode().then(()=>upload(3,venue)).catch(()=>upload(3));
  const wordmark=logo.decode().catch(()=>{});
  function printTextures(){
    surface.width=864;surface.height=600;
    const zoom=Math.max(surface.width/photo.naturalWidth,surface.height/photo.naturalHeight);
    const w=photo.naturalWidth*zoom,h=photo.naturalHeight*zoom;
    ctx.drawImage(photo,(864-w)*.5,(600-h)*.5,w,h);
    feed=1-feed;
    upload(feed);
    surface.width=512;surface.height=512;
    ctx.textAlign='center';ctx.fillStyle='white';
    ctx.font='900 94px Arial';ctx.fillText('MCPODIA',256,98,472);
    ctx.font='bold 128px monospace';ctx.fillText('0'+(channel+1),256,239);
    if(logo.naturalWidth){
      const logoWidth=384,logoHeight=logoWidth*logo.naturalHeight/logo.naturalWidth;
      ctx.drawImage(logo,64,384-logoHeight/2,logoWidth,logoHeight);
    }
    upload(2);
  }

  // Both crops keep the monitor in the space left by the type.
  const compact=matchMedia('(max-width:760px)');
  function draw(now){
    request=0;
    if(channel<0||!visible||gl.isContextLost())return;
    const p=state.paused||!start?1:Math.min(1,Math.max(0,(now-start)/440));
    const small=compact.matches,angle=small ? .305 : -.41,tilt=.124;
    const x=Math.sin(angle),z=Math.cos(angle),sy=Math.sin(tilt),cy=Math.cos(tilt);
    const distance=16;
    const {width,height}=canvas;
    const focal=distance*Math.min(width*(small ? .102 : .095),height*(small ? .146 : .093));
    const cx=small ? .633 : .401,cyScreen=small ? .539 : .47;
    gl.uniform3f(uniforms.eye,x*cy*distance,1.54+sy*distance,z*cy*distance);
    gl.uniform3f(uniforms.fore,-x*cy,-sy,-z*cy);
    gl.uniform3f(uniforms.right,z,0,-x);
    gl.uniform3f(uniforms.up,-x*sy,cy,-z*sy);
    gl.uniform2f(uniforms.shift,2*cx-1,2*cyScreen-1);
    gl.uniform2f(uniforms.focus,cx,cyScreen);
    gl.uniform2f(uniforms.resolution,width,height);
    gl.uniform2f(uniforms.scale,2*focal/width,2*focal/height);
    gl.uniform1i(uniforms.imageMap,feed);
    gl.uniform1i(uniforms.previousMap,start?1-feed:feed);
    gl.uniform1f(uniforms.change,p);
    gl.uniform1f(uniforms.channel,channel);
    gl.uniform1f(uniforms.mirror,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_INT,0);
    canvas.classList.add('ready');
    if(p<1)request=requestAnimationFrame(draw);
  }
  function render(){
    if(!request&&visible)request=requestAnimationFrame(draw);
  }
  async function tune(index){
    const ticket=++revision;
    try{await Promise.all([photo.decode(),backdrop,wordmark])}catch{return}
    if(revision!==ticket)return;
    start=channel<0||!visible||state.paused?0:performance.now();
    channel=index;
    printTextures();
    render();
  }
  new ResizeObserver(()=>{
    const ratio=Math.min(devicePixelRatio,2,1460/Math.max(canvas.clientWidth,canvas.clientHeight));
    canvas.width=Math.max(1,Math.round(canvas.clientWidth*ratio));
    canvas.height=Math.max(1,Math.round(canvas.clientHeight*ratio));
    gl.viewport(0,0,canvas.width,canvas.height);
    render();
  }).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(!visible)start=0;
    render();
  },{rootMargin:'120px'}).observe(canvas);
  canvas.addEventListener('webglcontextlost',()=>canvas.classList.remove('ready'));
  return {tune};
}
