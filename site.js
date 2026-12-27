import {createStage} from './graphics/stage.js';
const $=s=>document.querySelector(s);
const hero=$('.hero');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const state={paused:reduced.matches,skip:reduced.matches,visible:true,channel:0,x:0,y:0,scroll:0};
const motion=$('#motion');
let effects;
function togglePause(pause){
  state.paused=pause;
  state.skip=true;
  motion.classList.toggle('still',pause);
  motion.setAttribute('aria-label',pause?'Resume motion':'Pause motion');
  state.refresh?.();
  hero.classList.toggle('paused',pause);
  effects?.setPaused(pause);
}
if(reduced.matches)togglePause(true);
reduced.addEventListener('change',()=>togglePause(reduced.matches));
motion.addEventListener('click',()=>togglePause(!state.paused));
hero.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'||state.paused)return;
  state.x=e.clientX/hero.offsetWidth*2-1;
  state.y=e.clientY/hero.offsetHeight*2-1;
});
hero.addEventListener('pointerleave',()=>state.x=state.y=0);
addEventListener('scroll',()=>state.scroll=Math.min(1,scrollY/hero.offsetHeight),{passive:true});
new IntersectionObserver(([e])=>{
  state.visible=e.isIntersecting;
  hero.classList.toggle('offscreen',!state.visible);
  state.refresh?.();
}).observe(hero);
const scenes=[...document.querySelectorAll('.scenes button')];
function chooseScene(index) {
  if(state.channel===index)return;
  state.channel=index;
  state.refresh?.();
  scenes.forEach((button,i)=>button.setAttribute('aria-pressed',String(index===i)));
  $('.backdrop').style.filter=['','hue-rotate(40deg)','hue-rotate(-38deg)'][state.channel];
}
scenes.forEach((button,index)=>button.onclick=()=>chooseScene(index));
let ready;
function init(){
  try{
    ready=createStage($('#stage'),state);
    ready?.catch(console.error);
  }catch(e){console.error(e)}
}
// Render navigation and readable content before building the WebGL buffers.
requestAnimationFrame(()=>requestAnimationFrame(init));
// Secondary animations should never delay the main render or the navigation.
import('./graphics/motion.js').then(({createMotion})=>{
  effects=createMotion(state);
}).catch(console.error);

// The service selector and the hero use independent channel banks.
const serviceSection=$('#services');
const services=[...serviceSection.querySelectorAll('details')];
const receiver=$('.receiver');
let serviceIndex=0,monitor;
const picture=$('#feature');
// Load this renderer separately so the opening can start immediately.
new IntersectionObserver(([entry],observer)=>{
  if(!entry.isIntersecting)return;
  observer.disconnect();
  import('./graphics/receiver.js').then(({mountReceiver})=>{
    monitor=mountReceiver($('#service-monitor'),picture,state,$('.mark img'));
    monitor?.tune(serviceIndex);
  }).catch(console.error);
},{rootMargin:'280px'}).observe(receiver);
function tuneService(index,announce=false){
  serviceIndex=(index+services.length)%services.length;
  const current=services[serviceIndex];
  services.forEach(item=>{
    const selected=item===current;
    item.open=selected;
    item.querySelector('summary').setAttribute('aria-disabled',String(selected));
  });
  serviceSection.dataset.feed=serviceIndex+1;
  if(announce){
    const title=current.querySelector('summary').innerText;
    $('.service-announcement').textContent=title+' — '+current.querySelector('p').textContent;
  }
  const src='media/'+current.dataset.pic+'.webp';
  if(picture.getAttribute('src')!==src){
    picture.src=src;
    monitor?.tune(serviceIndex);
  }
}
services.forEach((item,index)=>{
  const label=item.querySelector('summary');
  label.addEventListener('click',event=>{
    event.preventDefault();
    if(serviceIndex!==index)tuneService(index);
  });
  label.addEventListener('keydown',event=>{
    const keys={ArrowUp:index-1,ArrowDown:index+1,Home:0,End:services.length-1};
    if(!(event.key in keys)||event.metaKey||event.ctrlKey||event.altKey)return;
    event.preventDefault();
    const next=(keys[event.key]+services.length)%services.length;
    services[next].querySelector('summary').focus();
  });
});
tuneService(0);
// Only a deliberate horizontal gesture on the picture changes the input.
let swipe;
receiver.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.pointerType==='mouse')return;
  swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
});
receiver.addEventListener('pointercancel',()=>swipe=null);
receiver.addEventListener('pointerup',e=>{
  if(swipe?.id!==e.pointerId)return;
  const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;
  swipe=null;
  if(Math.abs(dx)>46&&Math.abs(dx)>Math.abs(dy)*1.6)tuneService(serviceIndex-Math.sign(dx),true);
});
const menu=$('#menu');
$('.menu').onclick=()=>{
  state.menu=true;hero.classList.add('in-menu');
  menu.showModal();$('.menu').setAttribute('aria-expanded','true');
  state.refresh?.();
};
menu.onclick=e=>{
  const link=e.target.closest('a');
  if(link||e.target.closest('button'))menu.close();
};
menu.onclose=()=>{
  $('.menu').setAttribute('aria-expanded','false');
  state.menu=false;hero.classList.remove('in-menu');state.refresh?.();
};

// Replace only with addresses supplied by the client.
const links={video:'',youtube:'',instagram:''};
document.querySelectorAll('[data-link]').forEach(span=>{
  const url=links[span.dataset.link];
  if(!url)return;
  const a=document.createElement('a');
  a.href=url;a.textContent=span.dataset.link==='video'?'Watch music video ↗':span.textContent+' ↗';
  span.replaceWith(a);
});

const reel=$('#reel'), slider=$('.transport input'), playback=$('.transport button');
let position=0,playing=false,previous=0,raf=0,lastCut=-1;
const cuts=[
  // Start, caption, still for browsers without 3D
  [0,'',5],[2.4,'Music',29],[4.4,'',12],[6.2,'Live',44],[8.1,'',18],
  [10.6,'Artists',5],[12.5,'',3],[15.2,'MCPODIA',30]
];
function seek(time){
  position=Math.max(0,Math.min(18,time)); slider.value=position;
  const index=cuts.findLastIndex(([start])=>start<=position);
  const [start,title,photo]=cuts[index];
  const frac=(position-start)/((cuts[index+1]?.[0]||18)-start);
  const still=state.paused||reduced.matches;
  state.shot={index,progress:still?.52:frac,time:still?start+.5:position};
  if(lastCut!==index){
    $('.type').textContent=title;
    if(title&&!still)effects?.reelTitle($('.type'));
    if(!$('#stage').classList.contains('on'))$('.backdrop').style.backgroundImage='url(media/'+photo+'.webp)';
    lastCut=index;
  }
  $('.type').style.transform=still?'none':'scale('+(1-.11*(1-frac)**3)+')';
  $('#time').textContent='00:'+String(Math.floor(position)).padStart(2,'0')+' / 00:18';
  state.refresh?.();
}
function play(yes){
  playing=yes;cancelAnimationFrame(raf);
  playback.classList.toggle('still',!yes);
  playback.setAttribute('aria-label',yes?'Pause reel':position>=18?'Replay reel':'Play reel');
  if(yes){
    if(position>=18)seek(0);
    previous=performance.now();
    raf=requestAnimationFrame(tick);
  }
}
function tick(now){
  if(!playing)return;
  seek(position+(now-previous)/1000); previous=now;
  if(position>=18)play(false);
  else raf=requestAnimationFrame(tick);
}
$('.play').onclick=()=>{
  state.skip=true;hero.classList.add('reeling');reel.showModal();
  lastCut=-1;seek(0);play(true);
};
slider.oninput=()=>seek(+slider.value);
playback.onclick=()=>play(!playing);
$('#reel .close').onclick=()=>reel.close();
reel.onclose=()=>{
  play(false);state.shot=null;hero.classList.remove('reeling');state.refresh?.();
  $('.backdrop').style.removeProperty('background-image');
};
reel.onkeydown=e=>{
  if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();play(!playing)}
};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&playing)play(false);
  state.refresh?.();
});
