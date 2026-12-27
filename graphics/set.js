// World units in metres. One indexed mesh for the set, including the glass.
const PI = Math.PI, {cos, sin, sqrt, hypot} = Math;
const add = (a,b) => a.map((v,i) => v+b[i]);
const sub = (a,b) => a.map((v,i) => v-b[i]);
const mul = (v,s) => v.map(n => n*s);
const norm = a => mul(a,1/(hypot(...a)||1));
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
export const lens = [0,3.94,1.4];
export function makeSet(scene='stage') {
  const vertices=[], indices=[];
  let seed=186;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  let origin=[0,0,0], yaw=0;
  const rotate=([x,y,z])=>[cos(yaw)*x+sin(yaw)*z,y,cos(yaw)*z-sin(yaw)*x];
  function point(p,n,mat,u=0,v=0) {
    vertices.push(...add(origin,rotate(p)),...rotate(n),...mat,u,v);
    return vertices.length/12-1;
  }
  const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d);
  function join(a,b,count) {
    for(let i=0;i<count;i++) {
      const j=(i+1)%count;
      quad(a+i,b+i,b+j,a+j);
    }
  }
  // Edge profiles are swept around a rounded rectangle. Normals on the lips
  // pick up a narrow strip of light, even on the small adjustment dials.
  function body(x,y,z,w,h,d,r,bevel,mat,steps=4) {
    const b=Math.min(bevel,r*.96,d*.49), count=4*(steps+1);
    let prev;
    for(const [k,a] of [[-1,PI/2],[-1,0],[1,0],[1,.78],[1,PI/2]]) {
      const first=vertices.length/12;
      for(let j=0;j<4;j++) {
        const cx=x+(j===0||j===3?1:-1)*(w*.5-r), cy=y+(j<2?1:-1)*(h*.5-r);
        for(let i=0;i<=steps;i++) {
          const t=(j+i/steps)*PI*.5, u=cos(t),v=sin(t), radius=r+b*(cos(a)-1);
          const px=cx+radius*u,py=cy+radius*v,pz=z+k*(d*.5-b+b*sin(a));
          point([px,py,pz],[u*cos(a),v*cos(a),k*sin(a)],mat,(px-x)/w+.5,.5-(py-y)/h);
        }
      }
      if(prev!==undefined) join(prev,first,count);
      if(a===PI/2) {
        for(let i=1;i<count-1;i++) indices.push(first,first+i,first+i+1);
      }
      prev=first;
    }
  }
  function pipe(points,r,mat,sides=7) {
    let last, axis=[0,0,1];
    for(let i=0;i<points.length;i++) {
      const p=points[i], n=norm(sub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]));
      const right=norm(cross(n,Math.abs(n[2])>.999&&i===0?[0,1,0]:axis));
      axis=norm(cross(right,n));
      const first=vertices.length/12;
      for(let k=0;k<sides;k++) {
        const t=k/sides*PI*2, normal=add(mul(axis,cos(t)),mul(right,sin(t)));
        point(add(p,mul(normal,r)),normal,mat,i/points.length,k/sides);
      }
      if(i) join(last,first,sides);
      last=first;
    }
  }
  // Flexible patch cables, using a Catmull-Rom spline through the tie points.
  function wire(knots,r,mat) {
    const list=[];
    for(let i=0;i<knots.length-1;i++) {
      const a=knots[Math.max(0,i-1)],b=knots[i],c=knots[i+1],d=knots[Math.min(knots.length-1,i+2)];
      for(let j=0;j<12;j++) {
        const t=j/12;
        list.push(b.map((v,k)=>v+.5*t*((c[k]-a[k])+t*((2*a[k]-5*v+4*c[k]-d[k])+t*(3*v-3*c[k]+d[k]-a[k])))));
      }
    }
    pipe([...list,knots.at(-1)],r,mat);
  }
  const rubber=[.038,.035,.06,0], black=[.105,.103,.125,0], iron=[.20,.20,.235,1],
    silver=[.38,.37,.42,1], warm=[.30,.275,.26,0], dark=[.07,.064,.085,0],
    red=[1.6,.09,.035,2], led=[.25,1.5,.65,2], violet=[.78,.7,1.95,2];

  function monitor(x,base,z,w,h,angle,id,shell,style=0) {
    origin=[x,base+h/2,z]; yaw=angle;
    const u=w/4, depth=w*.61, f=depth*.5;
    const side=style===1, rail=side?.55:.04, bot=side?.04:.23;
    const sx=-rail*u*.5, sy=bot*u*.5, sw=w-(.45+rail)*u, sh=h-(.52+bot)*u;
    const box=(cx,cy,cz,bw,bh,bd,r,b,mat,n)=>body(cx,cy,f+cz,bw,bh,bd,r,b,mat,n);
    body(0,0,-.09*u,w-.13*u,h-.19*u,depth,.19*u,.08*u,dark);
    body(0,0,-.40*u,w*.83,h*.82,depth,.16*u,.08*u,black);
    box(0,0,-.44*u,w-.018*u,h-.085*u,.48*u,.135*u,.05*u,black);
    box(0,0,-.195*u,w,h-.075*u,.43*u,.115*u,.041*u,shell);
    box(sx,sy,.021*u,sw+.18*u,sh+.18*u,.062*u,.22*u,.022*u,rubber);
    box(sx,sy,.060*u,sw+.12*u,sh+.12*u,.064*u,.24*u,.026*u,iron);
    box(sx,sy,.094*u,sw+.074*u,sh+.075*u,.07*u,.23*u,.03*u,rubber);
    for(const sign of [-1,1]){
      box(sign*.375*w,-h*.5+.054*u,-f,.53*u,.11*u,depth*.76,.03*u,.016*u,rubber,1);
      // Fins and inset seams in each side of the cabinet.
      for(let i=0;i<14;i++){
        box(sign*(w*.5-.067*u),h*.235,-.82*u-i*.078*u,.023*u,h*.268,.043*u,.01*u,.006*u,i%2?iron:black,1);
      }
    }
    // Convex phosphor tube. Its corners curve in both the image and depth plane.
    const cols=52,rows=36,start=vertices.length/12;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const a=i/cols*2-1,b=j/rows*2-1;
      const px=a*sw*.5*sqrt(1-.135*b**8),py=b*sh*.5*sqrt(1-.135*a**8);
      const pz=f+(.135+.128*(1-a*a)*(1-b*b))*u;
      const n=norm([.32*a+.19*a**7,.31*b+.19*b**7,1]);
      const k=point([sx+px,sy+py,pz],n,[1,1,1,10+id],a*.5+.5,.5-b*.5);
      if(i&&j) quad(k-cols-2,k-cols-1,k,k-1);
    }
    if(!id) lens.splice(0,3,...add(origin,rotate([sx,sy,f+.263*u])));
    const knob=(cx,cy,r)=>{
      for(const [dz,rad,m] of [[.04,r*1.19,rubber],[.091,r,iron],[.122,r*.86,black]]) {
        box(cx,cy,dz*u,2*rad,2*rad,.06*u,rad,.012*u,m,5);
      }
      box(cx,cy+r*.54,.16*u,.019*u,r*.58,.014*u,.008*u,.003*u,silver,1);
    };
    if(side) {
      const lane=w*.5-.34*u;
      box(lane,0,.023*u,.495*u,h-.31*u,.04*u,.045*u,.012*u,dark);
      for(let i=0;i<2;i++) knob(lane,h*.5-u*(.49+i*.46),u*.161);
      for(let i=0;i<21;i++) box(lane,-.12*u-i*.041*u,.05*u,u*.375,.024*u,.021*u,.01*u,.004*u,rubber,1);
      for(let i=0;i<4;i++) box(lane+u*(i-1.5)*.096,-.5*h+.29*u,.067*u,.067*u,.051*u,.05*u,.008*u,.005*u,i===3?red:iron,1);
    } else {
      const yy=-h*.5+.205*u;
      box(0,yy,.029*u,w-.315*u,.18*u,.033*u,.03*u,.012*u,dark);
      for(let i=0;i<4;i++) knob(w*.5-u*(.36+i*.201),yy,.062*u);
      for(let i=0;i<6;i++) box(w*.5-u*(1.25+i*.14),yy,.059*u,u*.094,.055*u,.04*u,.01*u,.007*u,i===4?led:iron,1);
      box(-w*.5+.41*u,yy,.058*u,.41*u,.115*u,.03*u,.01*u,.005*u,[.65,.6,.54,3]);
      box(-w*.5+.77*u,yy,.052*u,.057*u,.036*u,.02*u,.017*u,.004*u,red,2);
      for(let i=0;i<12;i++) box(-w*.5+u*(.92+i*.051),yy,.05*u,u*.026,.10*u,.018*u,.01*u,.004*u,rubber,1);
    }
    for(let dx of [-1,1]) for(let dy of [-1,1])
      box(dx*(w*.5-.092*u),dy*(h*.5-.129*u),.022*u,.045*u,.045*u,.012*u,.022*u,.004*u,iron,2);
  }
  if(scene==='receiver'){
    // A production monitor on a road case at the side of the stage.
    monitor(0,.06,0,4,3.2,0,20,black);
    for(const side of [-1,1]){
      for(const end of [-1,1]){
        body(side*1.51,-1.58,end*.74,.46,.16,.4,.046,.03,rubber);
      }
      body(side*.89,1.537,-.07,.32,.095,.47,.04,.02,black);
      body(side*.89,1.6,-.07,.18,.17,.27,.05,.022,iron);
      body(side*1.94,-.54,-.43,.035,.82,1.05,.015,.009,dark);
      for(let i=0;i<18;i++){
        body(side*1.96,-.54,-.9+i*.055,.014,.72,.033,.006,.005,rubber,1);
      }
      for(let i=0;i<16;i++){
        body(side*(.61+i*.067),1.51,-.68,.044,.012,.76,.005,.003,rubber,1);
      }
      for(let i=0;i<6;i++){
        body(side*1.94,.77,-1.1+i*.105,.032,.054,.06,.015,.005,black,2);
      }
    }
    body(0,1.686,-.07,1.94,.115,.29,.052,.025,black);
    body(0,1.749,-.07,1.34,.024,.22,.01,.009,iron);
    // Recessed channel badge, with a different key lit for each source.
    body(-1.148,-1.395,1.292,.355,.135,.038,.018,.011,rubber);
    body(-1.148,-1.395,1.313,.302,.107,.018,.014,.005,[1,1,1,4]);
    for(let i=0;i<5;i++){
      body(-.54+i*.121,-1.395,1.306,.084,.042,.02,.007,.004,[i,0,0,5],1);
    }

    // The lid, extrusions and corner covers share the same datum as the feet.
    origin=[0,0,0];
    yaw=-.065;
    const ply=[.065,.064,.08,6], alloy=[.32,.318,.34,7];
    body(0,-1.52,0,5.72,3.04,3.94,.075,.052,ply);
    for(const [y,h] of [[-.064,.12],[-.564,.082],[-.674,.08],[-2.97,.13]]){
      body(0,y,0,5.81,h,4.02,.022,.018,alloy,2);
    }
    for(const s of [-1,1]){
      body(s*2.81,-1.55,0,.14,2.96,4,.023,.017,alloy,2);
      for(const y of [-.194,-2.84]){
        body(s*2.74,y,1.996,.38,.42,.066,.068,.023,alloy);
        body(s*2.88,y,1.85,.07,.42,.36,.03,.016,alloy);
        body(s*2.855,y> -1?-.074:-2.97,1.96,.24,.24,.24,.12,.115,silver,5);
      }
      // Recessed butterfly latches on each side of the lid seam.
      const x=s*1.92;
      body(x,-.706,2.01,.67,1,.091,.064,.019,alloy);
      body(x,-.706,2.06,.553,.861,.024,.049,.011,dark);
      body(x,-.678,2.08,.31,.68,.058,.027,.012,iron);
      body(x,-.73,2.125,.121,.46,.109,.043,.02,silver);
      body(x,-.866,2.18,.376,.136,.055,.037,.016,alloy);
      for(const dx of [-.278,.278])for(const y of [-.273,-1.14]){
        body(x+dx,y,2.07,.052,.052,.032,.025,.015,silver,2);
      }
      for(let i=0;i<7;i++){
        body(s*(.16+.404*i),-.06,2.014,.038,.038,.024,.018,.01,iron,2);
      }
      // Side handles and a hanging pair of signal leads.
      origin=[s*2.89,-1.51,0];
      yaw=s*PI/2-.065;
      body(0,0,0,1.46,.86,.11,.109,.034,iron);
      body(0,0,.059,1.29,.69,.05,.078,.017,rubber);
      pipe([[-.54,.15,.12],[.54,.15,.12]],.082,black,10);
      origin=[0,0,0];yaw=-.065;
      for(let j=0;j<2;j++){
        const z=.92-j*.32;
        wire([[s*1.49,.55,-1.56],[s*2.14,.133,-1.37],[s*(2.28+j*.17),.052,z-.66],
          [s*2.83,.05,z],[s*3.06,-.21,z+.14],[s*(3.09+j*.11),-1.65,z+.28],
          [s*(3.41+j*.21),-2.76,z+.61],[s*6,-3,z+.97]],.041+j*.008,[.052,.051,.061,8]);
      }
    }
    // Stencil on the front of the case.
    body(0,-1.626,1.978,1.76,.96,.012,.012,.004,[1,1,1,9]);
    // Out-of-focus concert light beyond the set.
    const back=[0,0,0,11];
    quad(...[[-54,-36],[54,-36],[54,36],[-54,36]].map(([x,y])=>point([x,y,-13],[0,0,1],back)));
    return {data:new Float32Array(vertices),faces:new Uint32Array(indices)};
  }
  // The hero stack. The plinth is made up of two different broadcast monitors.
  monitor(-1.45,0,.05,2.84,2.46,-.25,1,iron);
  monitor(1.57,0,-.04,3.22,2.46,-.13,2,black,1);
  monitor(.06,2.46,0,4.05,3.19,-.18,0,iron);
  monitor(-.78,5.65,-.14,2.41,1.87,.055,3,black,1);
  monitor(1.34,5.65,-.24,1.76,1.53,-.42,4,warm);
  monitor(3.34,2.46,-.53,2.49,2.07,-.58,5,dark);
  monitor(-3.55,0,-.84,2.11,1.75,.36,6,black);
  monitor(-3.14,1.75,-.62,1.85,1.56,.21,7,black);
  monitor(4.78,0,-.65,2.68,2.22,-.51,8,iron);
  monitor(2.9,0,1.91,1.85,1.56,-.55,9,black);
  yaw=0; origin=[0,0,0];
  // Antennae and patch leads.
  for(const [x,h] of [[-2.77,8.75],[-.06,8.31]]) pipe([[-1.2,7.47,-.56],[x,h,-.56]],.013,silver);
  for(let i=0;i<7;i++) {
    let x=-2.41-i*.084;
    wire([[1.91,5.79,-.65],[.32,5.89,-.95],[-1.83,5.82,-.95],[x,5.41,-.6],[x-.45,4.34-i*.12,-.34],[-4.41-i*.216,2.96-i*.21,-.52],[-5.1-i*.132,1.6,-.23],[-5.6-i*.19,.14,.11],[-6.6-i*.4,.034,.51],[-9,.035,3]],.019+random()*.023,i===1?iron:rubber);
  }
  for(let i=0;i<6;i++) {
    const x=2.25+.09*i;
    wire([[1.57,7.01,-.72],[x,6.8,-.71],[x+.13,5.36,-.71],[2.95+i*.24,4.73,-.68],[4.82+i*.122,4.11,-.55],[5.41+.11*i,2.84,.55],[5.56+i*.11,1.4,.94],[6.4+i*.26,.04,1.41],[8,.04,1.09]],.018+random()*.02,rubber);
  }
  for(let i=0;i<9;i++) {
    const q=random()*1.1;
    wire([[-4.14,.2,-.19],[-4.46,.06,.85+q],[-3,.047,2.45+q],[-.8+q,.05,2.71+q],[.19+q,.05,3.03+q],[-.35+q,.045,3.58+i*.15],[-5,.037,5.08+i*.22],[-9,.04,4]],.023+random()*.02,black);
  }
  // Backstage rigging. The slack varies between runs of cable.
  for(let i=0;i<15;i++) {
    const z=-2.9-random()*3, h=5.75+random()*5.7;
    wire([[-13,14,z],[-9,8+random()*3,z],[-5,h-random()*2,z],[1,h,z],[5,h+.8,z],[9,15,z]],.017+random()*.045,dark);
  }
  for(const x of [-6.4,5.7,9.7]) {
    const z=-5;
    for(const s of [-1,1]) pipe([[x+s*.33,0,z],[x+s*.33,14,z]],.054,iron);
    for(let i=0;i<17;i++) {
      const side=i%2?.33:-.33;
      pipe([[x+side,i*.85,z],[x-side,(i+1)*.85,z]],.031,iron,5);
    }
  }
  for(let [x,y,z,dx,dy] of [[-5.3,.19,-2,.04,4.44],[4.96,.11,-2,0,7.15],[5.34,.11,-2,0,7.15],[-3.07,3,-1.95,.11,3.44]]) {
    pipe([[x,y,z],[x+dx,y+dy,z]],.042,violet);
  }
  return {data:new Float32Array(vertices),faces:new Uint32Array(indices)};
}
