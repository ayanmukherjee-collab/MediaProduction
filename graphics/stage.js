import { makeSet, lens } from './set.js';
import { vertex, fragment, full, air, blur, grade } from './shaders.js';

const mix=(a,b,k)=>a+(b-a)*k;
const clamp=n=>Math.min(1,Math.max(0,n));
// Each take is a physical track in the set, with its own aim, lens and roll.
//                target xyz     near,far  yaw in/out   tilt   roll  channel
const tracks=[
  [-.20,4.15,1.45, 10.1,2.65, -.73,-.18, -.05, -.12, 0],
  [-3.05,2.62,.07, 1.26,2.75, .52,-.01, .05, .12, 0],
  [-.77,6.58,.64, 4.05,1.32, .48,-.14,-.12,.19,0],
  [-1.65,1.31,.94, 1.32,3.4, -.5,-.05, .13,-.12,0],
  [2.91,3.54,.14, 1.96,3.32,-.19,-.82,-.12,.12,0],
  [-.22,4.17,1.39, 3.42,5.4, -.12,.22,-.13,.14,0],
  [1.29,1.27,.97, 3.6,1.45, -.66,-.08,.13,-.11,0],
  [0,3.68,0, 9.75,15.9, .12,-.55,-.123,-.037,2]
];
const palettes=[
  [[.33,.414,1.05],[1.18,.215,.36]],
  [[.82,.31,1.06],[1.19,.44,.145]],
  [[.26,.76,1.035],[1.15,.165,.29]]
];
export function createStage(canvas, state) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if(!gl) return null;
  function compile(v,f){
    const prog=gl.createProgram();
    for(const [kind,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,src);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(prog,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    const uniforms={};
    for(let i=0;i<gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);i++){
      const {name,type}=gl.getActiveUniform(prog,i);
      const loc=gl.getUniformLocation(prog,name);
      uniforms[name]=type===gl.FLOAT?x=>gl.uniform1f(loc,x):
        type===gl.FLOAT_VEC2?x=>gl.uniform2fv(loc,x):
        type===gl.FLOAT_VEC3?x=>gl.uniform3fv(loc,x):x=>gl.uniform1i(loc,x);
    }
    return function use(values){
      gl.useProgram(prog);
      for(let key in uniforms) uniforms[key](values[key]);
    };
  }
  const set=compile(vertex,fragment), room=compile(full,air), soften=compile(full,blur), finish=compile(full,grade);
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  const mesh=makeSet();
  for(const [kind,data] of [[gl.ARRAY_BUFFER,mesh.data],[gl.ELEMENT_ARRAY_BUFFER,mesh.faces]]){
    gl.bindBuffer(kind,gl.createBuffer());
    gl.bufferData(kind,data,gl.STATIC_DRAW);
  }
  for(let i=0;i<4;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,[3,3,4,2][i],gl.FLOAT,false,48,[0,12,24,40][i]);
  }
  gl.bindVertexArray(null);
  const tex2=gl.TEXTURE_2D, array=gl.TEXTURE_2D_ARRAY;
  function bind(texture,unit,target=tex2) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(target,texture);
  }
  function params(target,mip=false,wrap=gl.CLAMP_TO_EDGE){
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    for(let dir of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(target,dir,wrap);
  }
  const random=gl.createTexture();
  bind(random,0);
  gl.texImage2D(tex2,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,crypto.getRandomValues(new Uint8Array(65536)));
  params(tex2,false,gl.REPEAT);
  const photos=gl.createTexture();
  bind(photos,1,array);
  const width=768,height=576;
  gl.texStorage3D(array,10,gl.RGBA8,width,height,10);
  params(array,true);
  const temp=document.createElement('canvas');
  temp.width=width;temp.height=height;
  const art=temp.getContext('2d',{alpha:false});
  let loaded=0,dirty=true;
  function upload(index){
    bind(photos,1,array);
    gl.texSubImage3D(array,0,0,0,index,width,height,1,gl.RGBA,gl.UNSIGNED_BYTE,temp);
  }
  // Equipment plates are separate from the logo slate broadcast on the TVs.
  art.fillStyle='#080808';art.fillRect(0,0,width,height);
  art.fillStyle='white';art.textAlign='center';art.font='bold 168px Arial';
  art.save();art.scale(1,2.8);art.fillText('MCP',384,165);art.restore();
  upload(9);

  const logo=new Image();
  logo.src=new URL('../mcp-odia-white.png',import.meta.url).href;
  const slate=logo.decode().catch(()=>{}).then(()=>{
    art.fillStyle='#080808';art.fillRect(0,0,width,height);
    if(logo.naturalWidth){
      const logoWidth=620,logoHeight=logoWidth*logo.naturalHeight/logo.naturalWidth;
      art.drawImage(logo,(width-logoWidth)/2,(height-logoHeight)/2,logoWidth,logoHeight);
    }
    upload(8);
  });
  const pictures=[5,12,44,29,3,18,30].map(async(id,i)=>{
    const img=new Image();img.src='media/'+id+'.webp';
    try{await img.decode()}catch{return}
    const scale=Math.max(width/img.width,height/img.height)*(i===0?1.09:1);
    art.drawImage(img,(width-img.width*scale)*.5,(height-img.height*scale)*(i===0?.94:.5),img.width*scale,img.height*scale);
    upload(i);
  });
  const ready=Promise.all([slate,...pictures]).then(()=>{
    bind(photos,1,array);gl.generateMipmap(array);loaded=1;dirty=true;
  });
  let surfaces=[],scene,reflection,glowA,glowB;
  function target(w,h,depth=false,mip=false){
    const tex=gl.createTexture(), fb=gl.createFramebuffer();
    bind(tex,2);params(tex2,mip);
    gl.texImage2D(tex2,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex2,tex,0);
    let buf;
    if(depth){
      buf=gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER,buf);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,buf);
    }
    const item={fb,tex,buf,w,h};surfaces.push(item);return item;
  }
  let W=0,H=0,quality=1;
  function resize(){
    const ratio=Math.min(devicePixelRatio,1.5,Math.sqrt(1900000/(canvas.clientWidth*canvas.clientHeight)))*quality;
    W=canvas.width=Math.max(8,Math.round(canvas.clientWidth*ratio));
    H=canvas.height=Math.max(8,Math.round(canvas.clientHeight*ratio));
    for(const item of surfaces){
      gl.deleteFramebuffer(item.fb); gl.deleteTexture(item.tex); gl.deleteRenderbuffer(item.buf);
    }
    surfaces=[];
    scene=target(W,H,true);
    reflection=target(W>>1,H>>1,true,true);
    glowA=target(W>>2,H>>2);glowB=target(W>>2,H>>2);
    dirty=true;
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  let t=0,last=0,X=0,Y=0,angle=-.315,transition=0,past=0;
  let key=palettes[0][0].slice(),fill=palettes[0][1].slice();
  const camera=(dt)=>{
    const aspect=W/H, portrait=aspect<.92;
    const ease=1-Math.exp(-dt*3.6);
    if(state.channel!==past){past=state.channel;transition=state.paused?0:1;}
    const row=palettes[past];
    transition=Math.max(0,transition-dt*2.3);
    X=mix(X,state.x,ease);Y=mix(Y,state.y,ease);
    const k=state.paused?1:ease;
    angle=mix(angle,[-.315,.174,-.53][past],k);
    key=key.map((n,i)=>mix(n,row[0][i],k));fill=fill.map((n,i)=>mix(n,row[1][i],k));
    const intro=state.skip?0:(1-clamp(t/2.65))**3;
    const pan=angle+X*.118+Math.sin(t*.34)*.055;
    const shot=state.shot,take=shot&&tracks[shot.index],pct=shot?.progress;
    const a=state.menu?-.61+.115*Math.sin(t*.61):shot?mix(take[5],take[6],pct):mix(pan,-.115,intro);
    const tilt=state.menu?-.14:shot?take[7]:mix(-.099+Y*.056+.026*Math.sin(.54*t),.048,intro);
    const ca=Math.cos(a),sa=Math.sin(a),cp=Math.cos(tilt),sp=Math.sin(tilt);
    const distance=(portrait?13.4:12.9)+.32*Math.cos(.73*t)+.81*Math.sin(transition*Math.PI)+.8*state.scroll;
    const height=portrait?Math.max(12.8,7.8/aspect):Math.max(9.55,11.4/aspect);
    const range=state.menu?9.6+.34*Math.sin(t*.45):shot?mix(take[3],take[4],pct):mix(distance,3.46,intro);
    const target=shot?take.slice(0,3):[mix(0,lens[0],intro),mix(3.74,lens[1],intro),mix(0,lens[2],intro)];
    const view=[sa*cp,sp,ca*cp],right0=[ca,0,-sa],up0=[-sa*sp,cp,-ca*sp];
    const roll=state.menu?-.18:shot?take[8]*(1.25-1.9*pct):.055*intro+.012*Math.sin(.37*t);
    const s=state.menu?Math.max(aspect*2.63,1.05):shot?(portrait?1.89:2.78):2*distance/height;
    const sceneX=portrait?0:Math.min(.505,.468+.045*(aspect-1.15));
    return {right:right0.map((n,i)=>n*Math.cos(roll)+up0[i]*Math.sin(roll)),
      up:up0.map((n,i)=>n*Math.cos(roll)-right0[i]*Math.sin(roll)),
      fore:view.map(n=>-n),eye:view.map((n,i)=>n*range+target[i]),
      shift:state.menu?[-.1,.513]:shot?[0,0]:[sceneX*(1-intro),mix(portrait?.298:-.025,0,intro)+state.scroll*.09],
      scale:[s/aspect,s],keyLight:key,fillLight:fill,channel:shot?take[9]:past,tune:shot?0:transition**3,
      t:shot?shot.time:t,frames:1,noiseMap:0,reflection:2,loaded};
  };
  function destination(item){
    gl.bindFramebuffer(gl.FRAMEBUFFER,item?.fb||null);
    gl.viewport(0,0,item?.w||W,item?.h||H);
  }
  function drawMesh(uniforms,mirror){
    set({...uniforms,mirror});
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES,mesh.faces.length,gl.UNSIGNED_INT,0);
    gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);
  }
  const quad=()=>gl.drawArrays(gl.TRIANGLES,0,3);
  function draw(dt){
    const u=camera(dt);
    if((!state.shot && !state.menu) || state.shot?.index===7){
      destination(reflection);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0,0,reflection.w,Math.ceil(reflection.h*.52));
      gl.clear(gl.COLOR_BUFFER_BIT);drawMesh(u,-1);gl.disable(gl.SCISSOR_TEST);
      bind(reflection.tex,2);gl.generateMipmap(tex2);
    }
    destination(scene);bind(reflection.tex,2);
    room(u);quad();drawMesh(u,1);
    destination(glowA);bind(scene.tex,2);soften({scene:2,stepUV:[5.1/W,0]});quad();
    destination(glowB);bind(glowA.tex,2);soften({scene:2,stepUV:[0,5.1/H]});quad();
    destination(null);bind(scene.tex,2);bind(glowB.tex,3);finish({scene:2,glow:3,t:u.t});quad();
  }
  let frames=0,elapsed=0,live=true,wasPaused;
  let request;
  const tick=now=>{
    request=0;
    if(!live) return;
    if(!document.hidden && (state.visible||state.shot||state.menu) && (!state.paused||dirty||past!==state.channel||wasPaused!==state.paused)) {
      const delta=last?(now-last)/1000:0;
      const dt=Math.min(delta,.06);
      last=now;
      if(!state.paused&&!state.shot)t+=dt;
      draw(dt); dirty=false;wasPaused=state.paused;
      if(t>3&&delta<.3&&delta>0&&!state.paused){
        frames++;elapsed+=delta;
        if(frames>46){
          if(elapsed/frames>.036&&quality>.68){quality*=.82;resize();}
          frames=elapsed=0;
        }
      }
      if(!state.paused&&!state.shot)request=requestAnimationFrame(tick);
    }else last=0;
  };
  state.refresh=()=>{
    dirty=true;
    if(loaded&&!request)request=requestAnimationFrame(tick);
  };
  new ResizeObserver(()=>state.refresh()).observe(canvas);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();live=false;canvas.classList.remove('on');
  });
  canvas.addEventListener('webglcontextrestored',()=>location.reload(),{once:true});
  ready.then(()=>{tick(performance.now());canvas.classList.add('on');});
  return ready;
}
