const head = `#version 300 es
precision highp float;
uniform vec3 eye, right, up, fore;
uniform vec2 shift, scale;
uniform float t, channel, tune;
uniform vec3 keyLight, fillLight;
uniform sampler2D noiseMap;
float hash(vec2 a) { return fract(52.982*fract(dot(a,vec2(.06711,.005837)))); }
float noise(vec2 p) {return texture(noiseMap,p/256.).r;}
`;

export const vertex = head+`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 surface;
layout(location=3) in vec2 coords;
out vec3 P, N;
out vec2 uv;
flat out vec4 mat;
uniform float mirror;
void main(){
 P=pos; N=normal; mat=surface; uv=coords;
 vec3 p=pos*vec3(1.,mirror,1.) - eye;
 float z=dot(p,fore);
 gl_Position=vec4(vec2(dot(p,right),dot(p,up))*scale+shift*z,z*1.002-.12,z);
}`;

export const fragment = head+`
precision highp sampler2DArray;
uniform sampler2DArray frames;
uniform float mirror;
uniform float loaded;
in vec3 P,N;
in vec2 uv;
flat in vec4 mat;
out vec4 color;
vec3 screen(int id,vec3 n,vec3 view) {
  vec2 q=uv-.5;
  float phase=t+float(id)*71.2;
  float st=hash(gl_FragCoord.xy+floor(phase*27.));
  float jump=smoothstep(.988,1.,sin(phase*.91))*.018;
  vec2 p=q*(.935+.169*dot(q,q))+.5;
  p.x+=sin(q.y*320.+phase*30.)*.00055+jump*(hash(vec2(floor(q.y*14.),floor(phase*18.)))-.5);
  float dist=abs(p.y-.5);
  p.y+=tune*.2;
  float ch=channel;
  int idx=id;
  if(id==0) idx=ch<.5?0:ch<1.5?1:2;
  if(id==1) idx=ch<.5?2:ch<1.5?4:0;
  if(id==2) idx=ch<.5?4:ch<1.5?0:5;
  if(id==3) idx=ch<.5?1:ch<1.5?3:4;
  if(id==5) idx=ch<.5?5:ch<1.5?2:1;
  if(id==6) idx=6;
  if(id==7) idx=ch<.5?3:6;
  if(id==8) idx=ch<1.5?7:3;
  if(id==9) idx=5;
  vec2 filmUV=(p-.5)*(.92+.036*sin(phase*.69))+.5+vec2(.029*sin(phase*.51),.016*cos(.69*phase));
  vec3 src=texture(frames,vec3(filmUV,float(idx))).rgb;
  src.r=texture(frames,vec3(filmUV+vec2(.0035,0),float(idx))).r;
  float l=dot(src,vec3(.3,.58,.12));
  vec3 c;
  if(id==4 || id==6) {
    c=texture(frames,vec3(p,8.)).rgb*(id==4?keyLight*1.44:fillLight);
  } else if(id==9) {
    float f=sin(13.*p.x+sin(phase*4.))*cos(p.x*44.+t*4.)*.105+sin(28.*p.x-phase*2.)*.08;
    c=fillLight*(.028+.91*exp(-abs(p.y-.5-f)*51.));
  } else if(id==8) {
    c=keyLight*.45*st;
  } else {
    vec3 tint=idx==0||idx==1||idx==6?fillLight:keyLight;
    if(idx==1) l=dot(src,vec3(.79,.18,.03));
    if(idx==4) l=dot(src,vec3(.15,.32,.53));
    c=l*(tint*1.19+smoothstep(.7,1.,l)*.2)+.12*src;
    if(idx==3||idx==5) c=mix(c,src*.94,.38);
    if(id==0) c=c*1.19+.032;
    if(id==7||id==5) c*=.76;
    if(id==2) c*=.83;
    c*=loaded;
  }
  c=mix(c,vec3(st)*.68,tune);
  c*=.942+.058*sin(p.y*790.)+.023*sin(t*18.);
  float sweep=smoothstep(.034,0.,abs(p.y-fract(t*.176+.15*float(id))))*.051;
  c+=(sweep+.105*(st-.5)+.014);
  c*=1.-.68*dot(q,q);
  vec3 r=reflect(-view,n);
  c+=keyLight*(.13*pow(max(0.,dot(r,normalize(vec3(-.74,1.,.44)))),9.));
  c+=vec3(.16,.155,.195)*smoothstep(.43,.49,abs(q.x))*(.4+.6*cos(p.y*6.));
  c+=keyLight*.18*pow(max(0.,1.-abs(dot(n,view))),2.);
  return c;
}
void main(){
  vec3 n=normalize(N);
  vec3 view=normalize(eye*vec3(1.,mirror,1.)-P);
  int kind=int(mat.a+.5);
  vec3 c;
  if(kind>=10) c=screen(kind-10,n,view);
  else if(kind==2) c=mat.rgb;
  else {
    vec3 r=reflect(-view,n);
    float metal=kind==1?1.:.45;
    vec3 key=normalize(vec3(-4.,8.,-1.)-P);
    vec3 fill=normalize(vec3(6.,3.,2.)-P);
    vec3 blue=normalize(vec3(.7,9.,-3.)-P);
    float fres=pow(1.-max(0.,dot(view,n)),3.);
    float ao=.45+.55*smoothstep(0.,1.3,P.y);
    vec3 albedo=mat.rgb;
    if(kind==3) albedo*=texture(frames,vec3(uv,9.)).rgb;
    float dirt=.82+.14*noise(P.xy*41.)+.15*hash(gl_FragCoord.xy);
    vec3 light=vec3(.174,.155,.225)+keyLight*(.35+.67*max(0.,dot(n,key)))+
      fillLight*.56*max(0.,dot(n,fill))+keyLight*.77*max(dot(n,blue),0.);
    float k=max(0.,dot(r,key));
    float b=max(0.,dot(r,blue));
    float f=max(0.,dot(r,fill));
    vec3 spec=keyLight*(pow(k,30.)*.85+pow(b,22.)*.92)+fillLight*pow(f,26.)*.64;
    // Long, softbox reflections in the moulded edges.
    float edge=pow(max(0.,1.-abs(r.y-.62)),18.);
    spec+=(keyLight*.53+vec3(.08))*edge;
    spec+=fillLight*.44*pow(max(0.,1.-abs(r.x-.86)),18.);
    c=albedo*light*dirt+spec*metal*(.41+1.8*albedo.r);
    c+=fres*(.058+keyLight*.12+fillLight*.035);
    c*=ao;
  }
  float fog=1.-exp(-max(0.,-P.z-.9)*.17);
  c=mix(c,keyLight*.138,fog);
  color=vec4(c,1.);
}`;

export const full = head+`
out vec2 uv;
void main() {
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`;

export const air = head+`
in vec2 uv;
out vec4 color;
uniform sampler2D reflection;
float fbm(vec2 p){
  return noise(p)*.48+noise(p*2.03)*.24+noise(p*4.15)*.14+noise(p*8.4)*.08+noise(p*17.1)*.06;
}
void main(){
 vec2 v=(uv*2.-1.-shift)/scale;
 vec3 rd=normalize(fore+v.x*right+v.y*up);
 vec3 w=eye+rd*((-7.-eye.z)/rd.z);
 vec2 p=w.xy;
 vec3 c=vec3(.013,.011,.023);
 float smoke=fbm(p*.48-t*vec2(.083,.021))*.8+.2*fbm(p*1.72+t*.033);
 float beams=p.x-p.y*.69;
 float ray=noise(vec2(beams*.82+t*.07,1.2))+.32*noise(vec2(3.2*beams,2.6));
 float beam=exp(-.027*pow(abs(beams+4.5),2.))*(.29+ray*.42);
 float radial=exp(-.01*dot(p-vec2(.4,6.),p-vec2(.4,6.)));
 float left=exp(-.015*dot(p-vec2(-7.7,4.1),p-vec2(-7.7,4.1)));
 float rim=exp(-.028*dot(p-vec2(5.,5.),p-vec2(5.,5.)));
 c+=keyLight*(.24*left+.28*radial+.48*beam+.16*rim)*smoke;
 c+=fillLight*rim*.42*smoke;
 c+=keyLight*pow(radial,4.)*.2;
 if(rd.y<0.) {
    vec3 floorP=eye-rd*eye.y/rd.y;
    if(floorP.z>-7.){
      vec2 xy=floorP.xz;
      float rough=fbm(xy*vec2(34.,190.));
      vec2 offset=vec2(noise(xy*100.)-.5,rough-.5);
      vec3 reflected=textureLod(reflection,uv+offset*vec2(.015,.09),2.6).rgb;
      float ao=smoothstep(-.62,2.98,abs(xy.x)*.19+xy.y-.77);
      float lighting=clamp(rough*.6+.19,0.,1.);
      vec3 floorColor=(vec3(.018,.015,.028)+.39*reflected+keyLight*.054)*lighting;
      floorColor+=keyLight*.21*pow(max(0.,1.-abs(xy.x+5.)*.24),4.)*lighting;
      floorColor*=.32+.68*ao;
      c=mix(floorColor,c,smoothstep(2.,7.,-floorP.z));
    }
 }
 color=vec4(c,1.);
}`;
export const blur = head+`
uniform sampler2D scene;
uniform vec2 stepUV;
in vec2 uv;
out vec4 color;
void main(){
 vec3 s=texture(scene,uv).rgb*.227;
 for(int i=1;i<=3;i++){
   vec2 delta=stepUV*(float(i)*1.52-.26);
   float w=(i==1?.226:i==2?.118:.0425);
   s+=(texture(scene,uv-delta).rgb+texture(scene,uv+delta).rgb)*w;
 }
 color=vec4(s,1.);
}`;
export const grade=head+`
uniform sampler2D scene, glow;
in vec2 uv;
out vec4 color;
void main(){
 vec2 center=uv-.5;
 vec2 ca=center*.00155;
 vec3 col=texture(scene,uv).rgb;
 col.r=texture(scene,uv+ca).r;
 col.b=texture(scene,uv-ca).b;
 vec3 bloom=texture(glow,uv).rgb;
 col+=max(bloom-.085,0.)*.255+pow(bloom,vec3(2.))*.18;
 col*=1.-.78*dot(center,center);
 float grain=hash(gl_FragCoord.xy+floor(t*23.))-.5;
 col=pow(max(vec3(0.),col),vec3(1.085))+.029*grain;
 color=vec4(col,1.);
}`;
