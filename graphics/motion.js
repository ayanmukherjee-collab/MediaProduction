// Presentation effects only. The TV renderer and navigation work independently.
const $=selector=>document.querySelector(selector);
const list=selector=>[...document.querySelectorAll(selector)];
const ease='cubic-bezier(.18,.8,.22,1)';

export function createMotion(state){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const still=()=>state.paused||reduced.matches;
  const active=new Set();
  function animate(node,frames,duration,delay=0){
    if(still())return;
    const motion=node.animate(frames,{duration,delay,easing:ease,fill:'backwards'});
    active.add(motion);
    motion.oncancel=motion.onfinish=()=>active.delete(motion);
    return motion;
  }

  // Turn the printed title a letter at a time. The original accessible name stays intact.
  const titles=list('.kinetic');
  for(const title of titles){
    const name=title.textContent;
    title.setAttribute('aria-label',name);
    title.textContent='';
    for(const ch of name){
      const span=document.createElement('span');
      span.textContent=ch===' '?'\u00a0':ch;
      span.setAttribute('aria-hidden','true');
      title.append(span);
    }
    title.addEventListener('pointerenter',e=>{
      if(e.pointerType!=='mouse'||still()||!title.classList.contains('lit'))return;
      const {x,width}=title.getBoundingClientRect();
      const from=Math.round((e.clientX-x)/width*title.childElementCount);
      Array.from(title.children).forEach((glyph,i)=>{
        if(glyph.getAnimations().length)return;
        animate(glyph,[
          {transform:'rotateY(0deg)'},
          {transform:'rotateY(-30deg) scaleY(1.08)',color:'#ff7668',offset:.28},
          {transform:'rotateY(0deg)'}
        ],455,Math.abs(i-from)*38);
      });
    });
  }
  function project(title){
    const end=title.closest('footer');
    Array.from(title.children).forEach((glyph,i)=>{
      const direction=i%2?-1:1;
      animate(glyph,end?[
        {transform:'perspective(600px) rotateY(-78deg)',opacity:.26,color:'#fc5142'},
        {transform:'perspective(600px) rotateY(7deg)',opacity:1,offset:.68},
        {transform:'perspective(600px) rotateY(0deg)'}
      ]:[
        {transform:'perspective(520px) rotateX('+direction*80+'deg) scale(.84)',opacity:.24},
        {transform:'perspective(520px) rotateX('+direction*(-8)+'deg) scale(1.035)',opacity:1,offset:.66},
        {transform:'perspective(520px) rotateX(0deg) scale(1)'}
      ],620,i*(end?46:31));
    });
  }
  for(let i=0;i<13;i++){
    const bar=document.createElement('i');
    bar.style.setProperty('--h',(.2+.8*Math.abs(Math.sin(i*.82))).toFixed(2));
    bar.style.animationDelay=-i*.37+'s';
    bar.style.animationDuration=(.7+.13*(i%5))+'s';
    $('.levels').append(bar);
  }
  const signal=createSignal($('#scope'),still);
  const watch=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      target.classList.toggle('lit',isIntersecting);
      if(target.id==='scope')signal.update(isIntersecting);
      if(!isIntersecting||still())continue;
      if(target.matches('.kinetic'))project(target);
      if(target.matches('.intro'))animate(target,[
        {clipPath:'inset(-3% 85% -3% 0)',opacity:.42},
        {clipPath:'inset(-3%)',opacity:1}
      ],680);
      if(target.matches('.frame'))focus();
    }
  },{threshold:.09});
  for(const el of [...titles,...list('.frame,.listing,#music,.intro,#scope,.contact-grid')])watch.observe(el);

  // A photo is printed across the front and back faces of seven rotating vanes.
  const frame=$('.print'),image=$('#feature'),counter=$('#counter');
  let revision=0,vanes;
  function clear(){
    vanes?.remove();vanes=null;
    image.style.visibility='';
  }
  function focus(){
    animate($('.viewfinder'),[{transform:'scale(.74)',opacity:0},{transform:'scale(1.028)',opacity:1,offset:.7},{transform:'scale(1)'}],670);
    animate(counter,[{color:'#ff493b',transform:'scale(1.15)'},{transform:'scale(1)'}],540);
  }
  async function changePicture(id,index){
    const ticket=++revision;
    const incoming=new Image();
    incoming.src='media/'+id+'.webp';
    try{await incoming.decode()}catch{return}
    if(ticket!==revision)return;
    const before=image.src;
    if(before===incoming.src)return;
    clear();
    image.src=incoming.src;
    counter.textContent='0'+(index+1)+' / 05';
    if(still()||!frame.parentNode.classList.contains('lit'))return;
    focus();
    const layer=document.createElement('div');
    layer.className='vanes';layer.setAttribute('aria-hidden','true');
    const flips=[];
    for(let i=0;i<7;i++){
      const slat=document.createElement('div');
      slat.className='slat';
      for(let url of [before,incoming.src]){
        const side=document.createElement('div');
        const pic=new Image();pic.src=url;pic.alt='';
        pic.style.left=(-100*i)+'%';
        side.append(pic);slat.append(side);
      }
      layer.append(slat);
      flips.push(animate(slat,[
        {transform:'rotateY(0deg)'},
        {transform:'rotateY(180deg)'}
      ],495,Math.abs(i-3)*39).finished);
    }
    vanes=layer;frame.append(layer);image.style.visibility='hidden';
    await Promise.allSettled(flips);
    if(vanes===layer)clear();
  }

  function setPaused(off){
    const pause=off||reduced.matches;
    document.documentElement.classList.toggle('motion-off',pause);
    if(pause){
      for(const anim of active)anim.cancel();
      clear();
    }
    signal.update();
  }
  setPaused(state.paused);
  return {changePicture,setPaused,reelTitle(el){
    animate(el,[{clipPath:'inset(47% 0)',letterSpacing:'.08em'},{clipPath:'inset(-5% 0)',letterSpacing:'-.028em'}],475);
  }};
}

// Independent traces are projected at successive depths like an oscilloscope history.
function createSignal(canvas,still){
  const ctx=canvas.getContext('2d');
  let live=false,raf=0,last=0,phase=0,aim=.5,focus=.5;
  const {sin,cos,PI}=Math;
  const tint=ctx.createLinearGradient(0,0,500,0);
  for(const [at,color] of [[0,'#6967ff'],[.28,'#978eff'],[.5,'#ffddd9'],[.74,'#ff463c'],[1,'#ff2a54']])
    tint.addColorStop(at,color);
  function paint(){
    ctx.clearRect(0,0,500,200);
    ctx.globalCompositeOperation='lighter';
    ctx.strokeStyle=tint;
    for(let j=0;j<32;j++){
      const r=j/31,a=phase+r*2.8;
      ctx.globalAlpha=.35+.21*cos(5*r+phase);
      ctx.lineWidth=j%8===0?1.7:1;
      ctx.beginPath();
      for(let k=0;k<=150;k++){
        const u=k/150;
        const field=sin(u*PI)**1.12;
        const wave=sin(u*PI*4.7-a)*.72+cos(u*PI*7.1+a*.86)*.28;
        const height=field*(51+24*cos((u-focus)*5+phase*.35));
        const x=500*u+(r-.5)*54*field;
        const y=100+height*wave+field*(r-.5)*42;
        ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
  }
  function tick(now){
    raf=0;
    if(!live||still())return;
    if(now-last>30){
      phase+=Math.min(60,now-last)*.00125;
      last=now;focus+=(aim-focus)*.12;
      paint();
    }
    raf=requestAnimationFrame(tick);
  }
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse')aim=e.offsetX/canvas.clientWidth;
  });
  canvas.addEventListener('pointerleave',()=>aim=.5);
  paint();
  return {update(visible=live){
    live=visible;
    if(!visible||still()){cancelAnimationFrame(raf);raf=0;return}
    if(!raf)raf=requestAnimationFrame(tick);
  }};
}
