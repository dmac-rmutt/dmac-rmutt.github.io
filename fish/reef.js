// ตู้ปลาขนฟู โดย DMAC มทร.ธัญบุรี : ทุกตัวปั้นจากสูตร ไม่มีไฟล์โมเดล 3 มิติ
import * as T from 'three';
const $=i=>document.getElementById(i),{sin,cos,PI,min,max,abs,sqrt,hypot,exp,random}=Math;
const clamp=(x,a,b)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const V=(x,y,z)=>new T.Vector3(x,y,z),GOLD=PI*(3-sqrt(5));
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

/* ---------- ฉาก กล้อง แสง ---------- */
const R=new T.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
R.toneMapping=T.NeutralToneMapping;R.toneMappingExposure=1.2;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
const S=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.3,140);
S.fog=new T.Fog('#bfeee6',14,40);
const hemi=new T.HemisphereLight('#c9f4ff','#e8b9b0',1.7),sun=new T.DirectionalLight('#fff1d6',2.7);
sun.position.set(-4.5,11,7);sun.target.position.set(0,1.5,0);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-6.5,right:6.5,top:6.5,bottom:-6.5,near:1,far:26});
sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.0012;sun.shadow.normalBias=.05;sun.shadow.radius=5;sun.shadow.autoUpdate=false;
S.add(hemi,sun,sun.target);
const U={uT:{value:0},uNight:{value:0},uFlow:{value:1},uN:{value:16},uTop:{value:new T.Color()},uMid:{value:new T.Color()},uSand:{value:null},uGL:{value:Array.from({length:12},()=>new T.Vector4())},uGC:{value:Array.from({length:12},()=>new T.Vector3())}};
const MOODS={ฟ้าใส:['#1488b4','#b9efe4','#ffe3bd'],ไลแลค:['#6d5ad0','#f3c9ea','#ffdcc9'],มะม่วง:['#e2607c','#ffd49a','#ffcf9e'],มรกต:['#0f7f78','#c8f2bd','#f3e8bd']};

/* ---------- วัสดุร่วม ---------- */
const GL=`
varying vec3 vW,vNw,vG;uniform float uT,uNight;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float hash3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float caus(vec2 p){p*=.9;vec2 i=p;float c=0.,t=uT*.55;for(int n=0;n<3;n++){float k=t*(1.-.3*float(n));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)+1.3),p.y/(cos(i.y+k)+1.3))+3.);}c/=3.;return pow(clamp(1.55-abs(c*5.-1.),0.,1.6),6.);}
`;
// caustic แบบเซลล์: ใช้ระยะขอบของจุดที่ลอยไปมา ได้ลายตาข่ายแสง
const WEB=`float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){p=mod(p,8.);return vec2(hash(p),hash(p+17.3));}
float web(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),o=h2(i+g);o=.5+.42*sin(uT*.7+6.28*o);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return smoothstep(.16,.0,b-a);}`;
// วาดลายแสงลงภาพเล็กที่ต่อกันได้ทุกด้านครั้งเดียวต่อเฟรม แล้วให้ทุกผิวหยิบไปใช้ (เบากว่าคำนวณใหม่ทุกจุด)
const cauT=new T.WebGLRenderTarget(512,512,{depthBuffer:false,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});U.uCau={value:cauT.texture};
const cauS=new T.Scene(),cauC=new T.OrthographicCamera(-1,1,1,-1,0,1);{const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{uT:U.uT},depthTest:false,depthWrite:false,vertexShader:'varying vec2 q;void main(){q=uv*8.;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform float uT;varying vec2 q;'+WEB+'void main(){gl_FragColor=vec4(vec3(web(q)),1.);}'}));m.frustumCulled=false;cauS.add(m)}
function draw3(){R.setRenderTarget(cauT);R.render(cauS,cauC);R.setRenderTarget(null);R.render(S,cam)}
const CAU=`uniform sampler2D uCau;
float light(vec3 w){vec2 q=w.xz+w.y*vec2(.4,-.55);q+=.18*vec2(sin(q.y*1.7+uT*.5),cos(q.x*1.9-uT*.4));return texture2D(uCau,q*.11875).r*.65+texture2D(uCau,q*.2125+.5).r*.35;}
`;
const SPILL=`uniform vec4 uGL[12];uniform vec3 uGC[12];vec3 spill(vec3 p,vec3 n){vec3 c=vec3(0.);for(int i=0;i<12;i++){vec3 d=uGL[i].xyz-p;float q=dot(d,d),r=uGL[i].w;c+=uGC[i]*(.35+.65*max(0.,dot(n,d)*inversesqrt(q+.01)))/(1.+q*r)*smoothstep(9.,2.,q);}return c;}`;
function mat(o={}){
  const m=new T.MeshLambertMaterial({color:o.color||'#fff',vertexColors:!!o.vc,side:o.side||T.FrontSide,alphaToCoverage:!!o.a2c});
  if(o.a2c)Object.assign(m,{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.ZeroFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor});
  const u=m.userData.u=Object.assign({},U,o.u||{});
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW,vNw,vG;uniform float uT,uNight,uFlow,uN;\n'+SPILL+(o.vp||''))
     .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+(o.vn||''))
     .replace('#include <begin_vertex>','#include <begin_vertex>\n'+(o.v||'')+'\nvW=(modelMatrix*vec4(transformed,1.)).xyz;vNw=normalize(mat3(modelMatrix)*objectNormal);vG=vec3(0.);'+(o.own||o.px?'':'if(uNight>.01)vG=spill(vW,vNw);'));
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+GL+CAU+(o.px?SPILL:'')+(o.fp||''))
     .replace('#include <color_fragment>','#include <color_fragment>\n float glow=.10;vec3 glowC=diffuseColor.rgb;\n'+(o.f||''))
     .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n'+(o.fn||''))
     .replace('#include <opaque_fragment>',`
      vec3 vd=normalize(cameraPosition-vW);float fr=pow(1.-clamp(dot(normalize(vNw),vd),0.,1.),2.2);
      outgoingLight+=diffuseColor.rgb*fr*.55*${(o.rim??.55).toFixed(2)}*mix(vec3(1.,.97,.9),vec3(.35,.6,1.),uNight);
      outgoingLight+=diffuseColor.rgb*light(vW)*smoothstep(-.1,.8,normalize(vNw).y)*mix(.42,.22,uNight)*mix(vec3(1.,.98,.86),vec3(.25,.65,1.),uNight);
      outgoingLight+=glowC*glow*uNight*${o.own?'(1.+1.1*fr)':'.55'};
      ${o.own?'':`outgoingLight+=(diffuseColor.rgb*.9+.06)*${o.px?'spill(vW,normalize(vNw))':'vG'}*uNight;`}
      #include <opaque_fragment>`)};
  m.customProgramCacheKey=()=>o.key||JSON.stringify([o.v,o.f,o.vp,o.fp,o.fn,o.rim,o.own,o.px]);
  return m}

/* ---------- ขน: วางเปลือกบาง ๆ ซ้อนกันหลายชั้น แล้วเจาะให้เหลือแต่เส้นขน ---------- */
const FURV=`attribute float aS;varying float vH;varying vec3 vD;varying float vC;`;
const FURF=`varying float vH;varying vec3 vD;varying float vC;
vec2 cube(vec3 d){vec3 a=abs(d);return a.x>a.y&&a.x>a.z?d.yz/a.x+7.:a.y>a.z?d.xz/a.y+13.:d.xy/a.z+19.;}
void strand(vec2 q,inout vec4 c){q+=.55*vec2(sin(q.y*.61+1.3*sin(q.x*.23)),sin(q.x*.53+1.1*sin(q.y*.31)));q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q)-.5;float r=hash(i),r2=hash(i+9.1);f-=.42*(vec2(r,r2)-.5);float hh=.55+.45*r2,w=.66*(1.-pow(vH/hh,1.4)),d=length(f),e=max(fwidth(q.x)+fwidth(q.y),.02)*.5;
 float a=vH<.01?1.:smoothstep(w+e,w-e,d);if(vH>hh)a=0.;if(a<.08)discard;c.a*=a;c.rgb*=mix(.70,1.08,vH)*(.95+.10*r);}
`;
function shells(g,n=16){const ig=new T.InstancedBufferGeometry();ig.index=g.index;for(const k in g.attributes)ig.setAttribute(k,g.attributes[k]);
  const a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=i;ig.setAttribute('aS',new T.InstancedBufferAttribute(a,1));ig.instanceCount=n;return ig}
const ghost=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
function furMesh(g,m){const a=new T.Mesh(shells(g),m);a.frustumCulled=false;a.receiveShadow=true;const b=new T.Mesh(g,ghost);b.castShadow=true;b.frustumCulled=false;a.add(b);furs.push(a);return a}
const furs=[];

/* ---------- ปั้นรูปทรงจากทรงกลม: ทิศ d -> ตำแหน่ง ---------- */
function blob(parts){ // part:{f,nu,nv,part,piv,cell,fur}
  const P=[],N=[],D=[],A=[],Pv=[],I=[];
  for(const p of parts){const nu=p.nu||20,nv=p.nv||14,b=P.length/3,piv=p.piv||[0,0,0];
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const th=clamp(j/nv,.004,.996)*PI,ph=i/nu*2*PI,at=(t,h)=>p.f([sin(t)*cos(h),cos(t),sin(t)*sin(h)]);
      const o=at(th,ph),e=.012,a=at(th+e,ph),a0=at(th-e,ph),c=at(th,ph+e/max(.05,sin(th))),c0=at(th,ph-e/max(.05,sin(th)));
      const ax=a[0]-a0[0],ay=a[1]-a0[1],az=a[2]-a0[2],cx=c[0]-c0[0],cy=c[1]-c0[1],cz=c[2]-c0[2];
      let nx=cy*az-cz*ay,ny=cz*ax-cx*az,nz=cx*ay-cy*ax;const l=hypot(nx,ny,nz)||1;
      P.push(...o);N.push(nx/l,ny/l,nz/l);D.push(sin(th)*cos(ph)*(p.cell||9),cos(th)*(p.cell||9),sin(th)*sin(ph)*(p.cell||9));
      A.push(p.part||0,p.fur??1);Pv.push(...piv);
      if(j<nv&&i<nu){const k=b+j*(nu+1)+i,m=k+nu+1;I.push(k,k+1,m,k+1,m+1,m)}}}
  const g=new T.BufferGeometry(),s=(n,a,k)=>g.setAttribute(n,new T.Float32BufferAttribute(a,k));
  s('position',P,3);s('normal',N,3);s('aD',D,3);s('aA',A,2);s('aP',Pv,3);g.setIndex(I);
  // ให้หน้าสามเหลี่ยมหันออกเสมอ
  const pa=g.attributes.position.array,na=N;let sgn=0;for(let i=0;i<I.length;i+=3){const[a,b,c]=[I[i]*3,I[i+1]*3,I[i+2]*3];const u=[0,1,2].map(k=>pa[b+k]-pa[a+k]),v=[0,1,2].map(k=>pa[c+k]-pa[a+k]);const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const s=n[0]*na[a]+n[1]*na[a+1]+n[2]*na[a+2];const mid=n;
    if(s<0){const t=I[i+1];I[i+1]=I[i+2];I[i+2]=t}}
  g.setIndex(I);return g}
const rot=(v,ax,ay,az)=>{let[x,y,z]=v,c=cos(ax),s=sin(ax);[y,z]=[y*c-z*s,y*s+z*c];c=cos(ay);s=sin(ay);[x,z]=[x*c+z*s,-x*s+z*c];c=cos(az);s=sin(az);[x,y]=[x*c-y*s,x*s+y*c];return[x,y,z]};
const ell=(c,r,a=[0,0,0])=>d=>{const v=rot([d[0]*r[0],d[1]*r[1],d[2]*r[2]],...a);return[v[0]+c[0],v[1]+c[1],v[2]+c[2]]};
const bodyF=(W,H,L,tp=.5)=>d=>{const k=d[2]<0?1-tp*Math.pow(-d[2],1.6):1-.06*d[2];return[d[0]*W*k,d[1]*H*k,d[2]*L]};
// หาง: พัดสองแฉก
const tailF=(z,h,l,w=.075)=>d=>{const s=(1-d[2])/2,y=d[1];return[d[0]*w,y*(.35+1.1*s)*h,z-s*l*(1+.45*y*y)+.02]};

/* ---------- ชนิดปลา ---------- */
const KIND={
 clown:{th:'ปลาการ์ตูน',id:0,W:.43,H:.47,L:.60,sz:.74,az:50,cols:[['#ff7a2f','#ff8f3d'],['#ff5f86','#ff86a3'],['#7a56d6','#ff9d4a'],['#3b3350','#ffb04d'],['#ffc23b','#ff9a2e']],n:2},
 puff:{th:'ปลาปักเป้า',id:1,W:.56,H:.54,L:.59,sz:.80,az:42,cols:[['#4fbfae','#ffd25a'],['#f2b84b','#ff8f5a'],['#8f7be8','#ffc1dc'],['#ff9db5','#ffe08a'],['#74b8f2','#fff0b8']],n:1},
 butter:{th:'ปลาผีเสื้อ',id:2,W:.29,H:.62,L:.52,sz:.74,az:60,cols:[['#ffd23c','#ffb52e'],['#ff9cc2','#ff6f9f'],['#8fe0c8','#38b79b'],['#bda7ff','#7f61e0'],['#ffb27d','#ff7d4d']],n:2},
 tang:{th:'ปลาแทงค์ม่วง',id:3,W:.31,H:.52,L:.63,sz:.78,az:58,cols:[['#6a4bd0','#ffc52e'],['#2f6fe0','#ffd84a'],['#e0559a','#ffc9dd'],['#1fa59a','#ff9a4d'],['#40366e','#8ff0d2']],n:1},
 mini:{th:'ฝูงปลาจิ๋ว',id:4,W:.33,H:.38,L:.56,sz:.40,az:55,cols:[['#ff7fa8','#ffc3d4'],['#6fe3c4','#c9ffe9'],['#ffc857','#fff0b0'],['#8ea2ff','#d5dcff'],['#ff8a5c','#ffd0b0']],n:6},
 octo:{th:'หมึกน้อย',id:5,W:.46,H:.47,L:.44,sz:.8,az:32,cols:[['#ff8b6a','#ffd2b8'],['#b08cff','#e6d8ff'],['#ff86b8','#ffd6e8'],['#4cc3c9','#c8f7ee'],['#ffbf4a','#fff0c0']],n:1},
 jelly:{th:'แมงกะพรุน',id:6,W:.5,H:.5,L:.5,sz:.8,az:30,cols:[['#5b8cff','#a8f4ff'],['#b574ff','#ffc4f4'],['#3fd8d0','#d8ffe8'],['#ff7fbe','#ffe0c4'],['#ffb84f','#fff3b8']],n:4}
};
const NAMES=['พาย','ซิกมา','เดลตา','ทีตา','แลมบ์ดา','โอเมกา','อัลฟา','เบตา','แกมมา','เอปไซลอน','ไฟ','ไซ','คัปปา','โร','มิว','นิว','เทา','ซีตา','อีตา','ไค'];
const FURL={clown:.06,puff:.075,butter:.058,tang:.055,mini:.06,octo:.052,jelly:.05};
function buildKind(k){const K=KIND[k],B=K.B=k=='octo'?d=>{const y=d[1];return[d[0]*K.W*(1-.12*y*(y<0?-1:0)),.52+y*K.H*(y<0?.8:1.08),d[2]*K.L]}:k=='jelly'?d=>{const y=d[1],a=Math.atan2(d[2],d[0]),q=y<0?1-.35*y*y:1,w=1+.035*sin(a*10)*ss(.35,-.1,y);return[d[0]*K.W*q*w,y>0?y*.5:y*.14+.02*sin(a*10)*ss(0,-.4,y),d[2]*K.L*q*w]}:bodyF(K.W,K.H,K.L,k=='puff'?.28:k=='butter'?.42:.5);
  const p=[{f:B,nu:34,nv:24,cell:k=='mini'?9:13}],{W,H,L}=K;
  if(k=='octo'){for(let i=0;i<8;i++){const a=(i+.5)/8*2*PI,ca=cos(a),sa=sin(a);p.push({nu:11,nv:22,cell:5,part:5,fur:.6,piv:[a,0,0],
      f:d=>{const t=Math.acos(clamp(d[1],-1,1))/PI,r=.155*(1-.6*t)*Math.pow(max(0,1-Math.pow(abs(2*t-1),10)),.5),rad=.24+t*.62,y=.30-.27*ss(0,.55,t)+.22*ss(.68,1,t)*(1),h=hypot(d[0],d[2])||1,u=d[0]/h,v=d[2]/h,cv=.35*t*t;
        const cc=cos(a+cv),sc=sin(a+cv);return[cc*rad-sc*u*r,y+v*r,sc*rad+cc*u*r]}})}}
  else if(k!='jelly'){
   const tz=-L*.86;p.push({f:tailF(tz,k=='butter'?.26:.33,k=='puff'?.3:.4),nu:16,nv:14,cell:7,part:1,fur:.5,piv:[0,0,tz]});
   for(const s of[-1,1])p.push({f:ell([s*W*1.12,-H*.22,L*.1],[.045,.13,.2],[-.5,s*-.75,s*.35]),nu:12,nv:10,cell:5,part:s<0?2:3,fur:.45,piv:[s*W*.85,-H*.15,L*.2]});
   const top=k=='puff'?[.045,.1,.17]:k=='butter'?[.05,.2,.36]:k=='tang'?[.045,.17,.46]:[.055,.17,.27];
   p.push({f:ell([0,H*(k=='puff'?1.0:.98),k=='puff'?-.12:-.08],top,[-.22,0,0]),nu:14,nv:10,cell:6,part:4,fur:.6});
   p.push({f:ell([0,-H*.92,-L*.28],[.045,top[1]*.75,top[2]*.7],[.3,0,0]),nu:12,nv:8,cell:5,part:4,fur:.55});
   if(k=='clown'||k=='puff')for(const s of[-1,1])p.push({f:ell([s*W*.42,-H*.95,L*.18],[.07,.085,.1]),nu:10,nv:8,cell:4,part:4,fur:.5});
  }
  const g=blob(p),a=K.az*PI/180,el=k=='octo'?-.12:k=='jelly'?.34:k=='puff'?.1:.12;
  K.arc=(az,e0,rx,ry,up,th,o)=>{ // เส้นโค้งแนบผิวตัวปลา
    const at=(a,e)=>V(...B([sin(a)*cos(e),sin(e),cos(a)*cos(e)])),c=at(az,e0),ka=.02/c.distanceTo(at(az+.02,e0)),ke=.02/c.distanceTo(at(az,e0+.02)),P=[];for(let i=0;i<=16;i++){const t=i/16*PI,A=az+cos(t)*rx*ka,E=e0+up*(sin(t)-.4)*ry*ke,q=at(A,E),x=at(A+.02,E).sub(at(A-.02,E)),y=at(A,E+.02).sub(at(A,E-.02)),n=x.cross(y).normalize();if(n.z<0&&abs(az)<.1||n.x*az<0)n.negate();P.push(q.addScaledVector(n,.012).sub(o||V(0,0,0)))}const t=new Tube();t.add(P,()=>th,7);return t.geo()};
  K.eyes=[-1,1].map(s=>{const d=[s*sin(a)*cos(el),sin(el),cos(a)*cos(el)],q=B(d);const e=.02,q1=B([d[0]+e*cos(a),d[1],d[2]-s*e*sin(a)]),q2=B([d[0],d[1]+e,d[2]]);
    const n=V(q1[0]-q[0],q1[1]-q[1],q1[2]-q[2]).cross(V(q2[0]-q[0],q2[1]-q[1],q2[2]-q[2])).normalize();if(n.x*s<0)n.negate();return{p:V(...q),n}});
  const md=[0,k=='octo'?-.34:k=='jelly'?.13:-.2,.98],mq=B(md);K.mouth=V(...mq);K.el=el;K.mel=Math.atan2(md[1],md[2]);
  K.cheeks=[-1,1].map(s=>{const aa=a*.98,e2=el-.36;return V(...B([s*sin(aa)*cos(e2),sin(e2),cos(aa)*cos(e2)]))});
  const A=g.attributes.aA,P=g.attributes.position;for(let i=0;i<P.count;i++){if(A.getX(i))continue;const v=V(P.getX(i),P.getY(i),P.getZ(i));let f=1;for(const e of K.eyes)f*=mix(.12,1,ss(.07,.2,v.distanceTo(e.p)));f*=mix(.25,1,ss(.03,.13,v.distanceTo(K.mouth)));A.setY(i,A.getY(i)*f)}
  K.g=g}
const FISHV=FURV+`attribute vec3 aD,aP;attribute vec2 aA;varying vec3 vR;varying float vP;uniform float uLen,uPh,uSw,uTurn,uPuff,uOct;
mat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void swim(inout vec3 p,inout vec3 n){
 if(aA.x>.5&&aA.x<1.5){float a=sin(uPh-1.4)*(.28+.5*uSw)+uTurn*.6;p-=aP;p.xz=r2(a)*p.xz;n.xz=r2(a)*n.xz;p+=aP;}
 if(aA.x>1.5&&aA.x<3.5){float s=aA.x<2.5?-1.:1.,a=s*(.3+.38*sin(uPh*.55+s*.4));p-=aP;p.xy=r2(-a)*p.xy;n.xy=r2(-a)*n.xy;p+=aP;}
 if(aA.x>4.5){float t=smoothstep(.25,.9,length(p.xz));p.y+=t*(.05+.085*sin(uT*1.7+aP.x*3.+t*2.5))*(1.+uSw*2.);p.xz*=1.+t*.1*sin(uT*1.1+aP.x*2.);}
 if(uOct>1.5){float k=sin(uPh),q=smoothstep(.42,-.12,p.y);p.xz*=1.+q*.11*k;p.y+=(1.-q)*-.03*k+q*.03*k;}
 if(uOct<.5){float b=smoothstep(.25,-1.1,p.z);p.x+=b*sin(uPh+p.z*2.6)*(.07+.16*uSw)-b*b*uTurn*.35;}
 if(aA.x<.5)p*=1.+uPuff*.3;else p+=normalize(p)*uPuff*.13;
}`;
function fishMat(k,a,b){const K=KIND[k];return mat({key:'fish'+K.id,own:1,a2c:true,rim:.3,
  u:{uA:{value:new T.Color(a)},uB:{value:new T.Color(b)},uLen:{value:FURL[k]},uPh:{value:rnd()*9},uSw:{value:.3},uTurn:{value:0},uPuff:{value:0},uOct:{value:k=='jelly'?2:k=='octo'?1:0},uPet:{value:0},uC0:{value:K.cheeks[0]},uC1:{value:K.cheeks[1]}},
  vp:FISHV,v:`vH=aS/(uN-1.);vD=aD;vR=position;vP=aA.x;vC=aA.y;vec3 nn=normal;swim(transformed,nn);
   float L=uLen*aA.y*(1.+uPuff*.5);transformed+=nn*L*vH+vec3(0.,-.25,-.35)*L*vH*vH*(uOct>.5?.4:1.);`,
  fp:FURF+`varying vec3 vR;varying float vP;uniform vec3 uA,uB,uC0,uC1;uniform float uPet,uOct;
  float band(float x,float c,float w){return smoothstep(w+.025,w-.025,abs(x-c));}
  vec3 coat(vec3 p){vec3 c=uA,w=vec3(1.,.965,.9),k=vec3(.16,.11,.2);float n=(vn(p*9.)-.5)*.05;
  ${[`float z=p.z+n+.25*p.y*p.y;float b1=band(z,.2,.085),b2=band(z,-.1,.1),b3=band(z,-.44,.055),e=max(max(band(z,.2,.12),band(z,-.1,.135)),band(z,-.44,.09));if(vP<.5){c=mix(c,c*.42,e);c=mix(c,w,max(max(b1,b2),b3));}
   if(vP>.5){c=uB;if(vP<1.5)c=mix(c,k,smoothstep(-.88,-.95,p.z-.1*abs(p.y)));else if(vP>3.5&&p.y>0.)c=mix(c,k,smoothstep(.52,.6,p.y));}`,
  `if(vP<.5){float t=smoothstep(-.12,.1,p.y+n*2.);c=mix(vec3(1.,.95,.85),uA,t);vec3 q=p*5.2;q.x=abs(q.x);vec3 i=floor(q);float d=9.;for(int a=0;a<8;a++){vec3 g=vec3(a&1,(a>>1)&1,(a>>2)&1)-.0;vec3 o=i+g-.5;vec3 cc=floor(q-.5)+g;vec3 r=cc+.5+.3*(vec3(hash3(cc),hash3(cc+3.),hash3(cc+7.))-.5);d=min(d,length(q-r)/(.6+.5*hash3(cc+11.)));}c=mix(c,uA*vec3(.5,.52,.62),smoothstep(.42,.32,d)*t*smoothstep(.52,.2,p.z));}else c=uB;`,
  `if(vP<.5){float t=smoothstep(.34,-.05,p.z+n);c=mix(w,uA,t);float s=sin((p.z+abs(p.y)*.55)*34.);c=mix(c,uB*.82,smoothstep(.55,.85,s)*t*smoothstep(-.42,-.3,p.z)*.75);}else{c=uB;if(vP<1.5)c=mix(uA,w,smoothstep(-.6,-.75,p.z));}`,
  `if(vP<.5){vec3 dk=uA*uA*.32;float y=p.y-.12+.22*sin(p.z*5.2+.6);float m=band(y,.13,.075+.05*sin(p.z*4.))*smoothstep(.16,.03,p.z);m=max(m,band(y+.24,.0,.045)*smoothstep(.12,.0,p.z)*smoothstep(-.5,-.3,p.z));c=mix(c*1.05,dk,m);c=mix(c,mix(uA,w,.6),smoothstep(-.2,-.42,p.y)*.6);}else{c=vP<3.5?uB:mix(uA,uB,smoothstep(.55,.68,abs(p.y)));}`,
  `if(vP<.5){c=mix(uB,uA,smoothstep(-.16,.1,p.y+n));c=mix(c,w,band(p.y+n,-.02,.028)*.8);}else c=mix(uA,uB,.55);`,
  `if(vP<.5){vec3 q=p*6.;vec3 i=floor(q);float d=length(fract(q)-.5-.25*(vec3(hash3(i),hash3(i+3.),hash3(i+5.))-.5));c=mix(c,uB,smoothstep(.34,.26,d)*smoothstep(.55,.72,p.y)*.9);}else{float t=length(p.xz);c=mix(uA,uB,smoothstep(.12,.05,p.y)*.85*smoothstep(.3,.5,t));}`,
  `float a=atan(p.z,p.x),y=p.y+n;c=mix(uB,uA,smoothstep(-.02,.3,y));c=mix(c,uB,smoothstep(.05,-.06,y));float q=length(vec2(sin(a*5.)*length(p.xz),(y-.33)*2.6));c=mix(c,uB,smoothstep(.15,.09,q)*step(.12,length(p.xz)));c=mix(c,uB,smoothstep(.13,.09,length(p.xz))*step(.2,p.y));`][K.id]}
  if(vP<.5){float q=min(distance(p,uC0),distance(p,uC1));c=mix(c,vec3(1.,.42,.5),smoothstep(.12,.03,q)*(.55+.4*uPet));}
  return c;}`,
  f:`vec4 st=vec4(1.);strand(cube(vD)*length(vD)*1.55,st);diffuseColor=vec4(coat(vR)*st.rgb,st.a);{vec3 q=diffuseColor.rgb;float l=dot(q,vec3(.3,.45,.25)),hi=max(q.r,max(q.g,q.b)),lo=min(q.r,min(q.g,q.b));vec3 ne=max(mix(vec3(l),q,1.45),0.);glowC=mix(mix(vec3(.45,.88,1.),uA/max(.2,max(uA.r,max(uA.g,uA.b))),.45)*l*1.25,ne,smoothstep(.05,.45,(hi-lo)/max(hi,.01)));glow=(.5+.5*vH*vH)*(vP>.5?1.5:1.)*(uOct>1.5?1.5:1.);diffuseColor.rgb*=1.-.35*uNight;}`})}

/* ---------- ตา ปาก ---------- */
const eyeM=new T.MeshPhongMaterial({color:'#1c1222',specular:'#8a7bb0',shininess:90}),whiteM=new T.MeshBasicMaterial({color:'#fff',fog:true}),lineM=new T.MeshBasicMaterial({color:'#2a1a2c'});
const eyeG=new T.SphereGeometry(1,20,16),arcG=new T.TorusGeometry(1,.17,7,16,PI),mouthG=new T.TorusGeometry(1,.2,7,14,PI);
function face(k){const K=KIND[k],G=new T.Group(),open=new T.Group(),shut=new T.Group(),r=k=='mini'?.1:k=='octo'?.085:.09;
  for(const e of K.eyes){const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(e.n,V(0,0,0),V(0,1,0)));
    const h=new T.Group();h.position.copy(e.p).addScaledVector(e.n,.022);h.quaternion.copy(q);
    const b=new T.Mesh(eyeG,eyeM);b.scale.set(r,r*1.14,r*.55);const w=new T.Mesh(eyeG,whiteM);w.scale.set(r*.32,r*.32,r*.12);w.position.set(-r*.26,r*.42,r*.46);const w2=new T.Mesh(eyeG,whiteM);w2.scale.set(r*.15,r*.15,r*.06);w2.position.set(r*.3,-r*.36,r*.48);h.add(b,w,w2);open.add(h);
    }
  K.shutG||=[-1,1].map(s=>K.arc(s*K.az*PI/180,K.el,r*.92,r*.66,1,.0135));for(const g of K.shutG)shut.add(new T.Mesh(g,lineM));K.mouthG||=K.arc(0,K.mel,.052,.042,-1,.0095,K.mouth);
  const m=new T.Mesh(K.mouthG,lineM);m.position.copy(K.mouth);
  G.add(open,shut,m);shut.visible=false;return{G,open,shut,m}}

/* ---------- หินรูปพาย (π): ระยะถึงผิว แล้วขึงตาข่ายให้ผิวเนียนเป็นชิ้นเดียว ---------- */
const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25};
const cap=(x,y,z,a,b,r0,r1,fz=1)=>{const px=x-a[0],py=y-a[1],pz=(z-a[2])*fz,bx=b[0]-a[0],by=b[1]-a[1],bz=(b[2]-a[2])*fz,h=clamp((px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz),0,1);return(hypot(px-bx*h,py-by*h,pz-bz*h)-mix(r0,r1,h))};
const nz=(x,y,z)=>sin(x*2.3+1.3*sin(y*1.9+z))*sin(y*2.7+1.1*sin(z*2.1+x*.7))*sin(z*2.5+.9*sin(x*1.7));
function rock(x,y,z){
  let d=cap(x,y,z,[-2.05,3.0,0],[-.9,3.42,0],.36,.52,.72);
  d=smin(d,cap(x,y,z,[-.9,3.42,0],[2.05,3.52,0],.52,.40,.72),.3);
  d=smin(d,cap(x,y,z,[-.88,3.2,0],[-1.28,.1,.05],.42,.60),.42);
  d=smin(d,cap(x,y,z,[.98,3.2,0],[1.08,.9,0],.42,.50),.42);
  d=smin(d,cap(x,y,z,[1.08,.9,0],[1.85,.42,.15],.50,.42),.4);
  d=smin(d,cap(x,y,z,[-2.3,-.05,.35],[-1.2,.1,.2],.55,.62),.5);
  d=smin(d,cap(x,y,z,[1.1,.0,.2],[2.6,-.08,.1],.55,.56),.5);
  d=smin(d,hypot(x-.15,(y+.25)*1.25,z+.95)-.72,.35);
  return d+.13*nz(x*1.25,y*1.25,z*1.25)+.045*nz(x*3.1+2,y*3.1,z*3.1)}
const grad=(f,x,y,z,e=.03)=>V(f(x+e,y,z)-f(x-e,y,z),f(x,y+e,z)-f(x,y-e,z),f(x,y,z+e)-f(x,y,z-e)).normalize();
const sandY=(x,z)=>.10*sin(x*.55+.7*sin(z*.4))+.09*sin(z*.6+1.2)+.035*sin(x*1.6+z*.9)-.05;
function nets(f,lo,hi,s){const n=lo.map((a,i)=>Math.ceil((hi[i]-a)/s)+1),F=new Float32Array(n[0]*n[1]*n[2]),id=(i,j,k)=>i+n[0]*(j+n[1]*k);
  for(let k=0;k<n[2];k++)for(let j=0;j<n[1];j++)for(let i=0;i<n[0];i++)F[id(i,j,k)]=f(lo[0]+i*s,lo[1]+j*s,lo[2]+k*s);
  const P=[],M=new Int32Array(F.length).fill(-1),I=[];
  for(let k=0;k<n[2]-1;k++)for(let j=0;j<n[1]-1;j++)for(let i=0;i<n[0]-1;i++){let c=0,x=0,y=0,z=0;
    const v=[];for(let q=0;q<8;q++)v[q]=F[id(i+(q&1),j+(q>>1&1),k+(q>>2&1))];
    for(let a=0;a<8;a++)for(const b of[1,2,4])if(!(a&b)){const w=a|b;if(v[a]<0!==v[w]<0){const t=v[a]/(v[a]-v[w]);x+=(a&1)+(b==1?t:0);y+=(a>>1&1)+(b==2?t:0);z+=(a>>2&1)+(b==4?t:0);c++}}
    if(c){M[id(i,j,k)]=P.length/3;P.push(lo[0]+(i+x/c)*s,lo[1]+(j+y/c)*s,lo[2]+(k+z/c)*s)}}
  const Q=(a,b,c,d,r)=>r?I.push(a,c,b,a,d,c):I.push(a,b,c,a,c,d);
  for(let k=1;k<n[2]-1;k++)for(let j=1;j<n[1]-1;j++)for(let i=1;i<n[0]-1;i++){const a=F[id(i,j,k)]<0,m=(x,y,z)=>M[id(i-x,j-y,k-z)];
    if(a!==F[id(i+1,j,k)]<0)Q(m(0,1,1),m(0,0,1),m(0,0,0),m(0,1,0),!a);
    if(a!==F[id(i,j+1,k)]<0)Q(m(1,0,1),m(1,0,0),m(0,0,0),m(0,0,1),!a);
    if(a!==F[id(i,j,k+1)]<0)Q(m(1,1,0),m(0,1,0),m(0,0,0),m(1,0,0),!a)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);return g}
function makeRock(){const g=nets(rock,[-3.6,-.5,-2.1],[3.6,4.5,1.6],.122),P=g.attributes.position,n=P.count,N=new Float32Array(n*3),O=new Float32Array(n);
  for(let i=0;i<n;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),v=grad(rock,x,y,z);v.toArray(N,i*3);let o=0;for(const t of[.18,.42,.8])o+=clamp((t-min(rock(x+v.x*t,y+v.y*t,z+v.z*t),y+v.y*t-sandY(x,z)))/t,0,1);O[i]=1-o/3*.75}
  g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('aO',new T.BufferAttribute(O,1));
  const m=mat({key:'rock',a2c:true,rim:.3,vp:FURV+'attribute float aO;varying vec3 vR;varying float vO;',
   v:`vH=aS/(uN-1.);vR=position;vO=aO;vD=normal;transformed+=normal*.06*vH+vec3(0.,-.02,0.)*vH*vH;`,
   fp:FURF+'varying vec3 vR;varying float vO;',
   f:`vec3 p=vR,n0=normalize(vD);vec4 st=vec4(1.);{vec3 an=abs(n0);vec2 q=an.x>an.y&&an.x>an.z?p.zy:an.y>an.z?p.xz:p.xy;strand(q*30.,st);}float a=vn(p*1.5),b=vn(p*2.6+7.),c1=vn(p*5.+3.);
    vec3 c=mix(vec3(.20,.17,.50),vec3(.36,.27,.68),a);c=mix(c,vec3(.80,.30,.55),smoothstep(.56,.72,b+.18*(c1-.5)));
    c=mix(c,vec3(.98,.55,.42),smoothstep(.70,.80,vn(p*2.2+21.)+.15*(c1-.5)));
    c=mix(c,vec3(.36,.76,.56),smoothstep(.32,.62,n0.y*.75+.45*a+.2*(c1-.5)-.12));
    c=mix(c,vec3(.72,.88,.42),smoothstep(.62,.8,n0.y*.6+.5*b+.2*(c1-.5)-.12));
    vec3 cs=max(mix(vec3(dot(c,vec3(.33))),c,1.45),0.);diffuseColor.rgb=mix(c,cs*.5,uNight)*mix(mix(.42,.2,uNight),1.05,vO);glow=.20*vO*vO;glowC=cs;diffuseColor*=st;`});
  const r=furMesh(g,m);r.children[0].receiveShadow=false;S.add(r)}

/* ---------- พื้นทราย ---------- */
const sc=document.createElement('canvas');sc.width=sc.height=1024;const sx=sc.getContext('2d',{willReadFrequently:false});
const sandTex=new T.CanvasTexture(sc);U.uSand.value=sandTex;const SB=[-7,-3.5,14]; // x0,z0,size
function smoothSand(){sx.globalCompositeOperation='source-over';sx.fillStyle='#808080';sx.fillRect(0,0,1024,1024);sandTex.needsUpdate=true}
function drawSand(a,b){const f=p=>[(p.x-SB[0])/SB[2]*1024,(p.z-SB[1])/SB[2]*1024],[x0,y0]=f(a),[x1,y1]=f(b);sx.lineCap='round';
  sx.globalCompositeOperation='darken';for(const[w,c]of[[24,'#6a6a6a'],[19,'#4c4c4c'],[14,'#2c2c2c'],[8,'#141414']]){sx.lineWidth=w;sx.strokeStyle=c;sx.beginPath();sx.moveTo(x0,y0);sx.lineTo(x1+.01,y1);sx.stroke()}sandTex.needsUpdate=true}
let sandMat;
function makeSand(){const g=new T.PlaneGeometry(110,90,220,180);g.rotateX(-PI/2);g.translate(0,0,-18);const P=g.attributes.position;for(let i=0;i<P.count;i++)P.setY(i,sandY(P.getX(i),P.getZ(i)));g.computeVertexNormals();
  sandMat=mat({key:'sand',px:1,rim:.05,color:'#ffe3bd',fp:`uniform sampler2D uSand;float sh(vec2 w){vec2 q=(w-vec2(${SB[0].toFixed(1)},${SB[1].toFixed(1)}))/${SB[2].toFixed(1)};return texture2D(uSand,vec2(q.x,1.-q.y)).r;}
    float shb(vec2 w){vec2 q=(w-vec2(${SB[0].toFixed(1)},${SB[1].toFixed(1)}))/${SB[2].toFixed(1)};return texture2D(uSand,vec2(q.x,1.-q.y),4.).r;}
    float rip(vec2 w){return .5*sin(w.y*7.+1.6*sin(w.x*1.1)+.8*sin(w.x*2.7+w.y))+.35*vn(vec3(w*9.,1.));}`,
   f:`float gr=hash(floor(vW.xz*85.)),hh=sh(vW.xz);diffuseColor.rgb*=.93+.11*gr*smoothstep(26.,9.,distance(cameraPosition,vW));diffuseColor.rgb*=mix(.48,1.,smoothstep(.06,.48,hh))*(1.+1.3*clamp(hh-shb(vW.xz),0.,.14));diffuseColor.rgb*=.97+.04*rip(vW.xz);
     float ao=1.;{vec2 q=(vW.xz-vec2(-1.75,.25))*vec2(.62,1.);ao*=1.-.42*smoothstep(1.35,.4,length(q));q=(vW.xz-vec2(1.85,.15))*vec2(.62,1.);ao*=1.-.42*smoothstep(1.35,.4,length(q));}diffuseColor.rgb*=ao;`,
   fn:`{float e=.03;vec2 w=vW.xz;float dx=sh(w+vec2(e,0.))-sh(w-vec2(e,0.)),dz=sh(w+vec2(0.,e))-sh(w-vec2(0.,e));float rx=rip(w+vec2(e,0.))-rip(w-vec2(e,0.)),rz=rip(w+vec2(0.,e))-rip(w-vec2(0.,e));vec3 k=vec3(dx*2.6+rx*.1,0.,dz*2.6+rz*.1);normal=normalize(normal-(viewMatrix*vec4(k,0.)).xyz);}`});
  const m=new T.Mesh(g,sandMat);m.receiveShadow=true;S.add(m);smoothSand()}

/* ---------- ปะการังและดอกไม้ทะเล ---------- */
// ท่อโค้ง: สะสมลงรูปเดียว พร้อมค่าปลายท่อ (aK) ไว้ใช้โบกพลิ้วและไล่สี
class Tube{constructor(){this.P=[];this.N=[];this.K=[];this.I=[]}
 add(pts,rad,seg=7,k0=0,k1=1,ph=0){const b=this.P.length/3,n=pts.length;let up=V(.3,.1,.95).normalize();
  for(let i=0;i<n;i++){const t=pts[min(i+1,n-1)].clone().sub(pts[max(i-1,0)]).normalize(),x=up.clone().cross(t).normalize(),y=t.clone().cross(x);up=y;const r=rad(i/(n-1));
   for(let j=0;j<=seg;j++){const a=j/seg*2*PI,d=x.clone().multiplyScalar(cos(a)).addScaledVector(y,sin(a)),p=pts[i];this.P.push(p.x+d.x*r,p.y+d.y*r,p.z+d.z*r);const tip=i==n-1?1:0;d.addScaledVector(t,tip*1.2).normalize();this.N.push(d.x,d.y,d.z);this.K.push(mix(k0,k1,i/(n-1)),ph)}
   if(i)for(let j=0;j<seg;j++){const c=b+i*(seg+1)+j,q=c-seg-1;this.I.push(q,q+1,c,q+1,c+1,c)}}}
 geo(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.P,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.N,3));g.setAttribute('aK',new T.Float32BufferAttribute(this.K,2));g.setIndex(this.I);return g}}
const swayM=(c0,c1,amp,glow='#66ffe0')=>mat({key:'sway',rim:.75,side:T.DoubleSide,u:{uC0:{value:new T.Color(c0)},uC1:{value:new T.Color(c1)},uAmp:{value:amp},uG:{value:new T.Color(glow)},uSeed:{value:rnd()*20}},
  vp:'attribute vec2 aK;varying vec2 vK;uniform float uAmp,uSeed;',v:`vK=aK;{float k=aK.x*aK.x*uAmp*uFlow,s=uSeed+aK.y;transformed+=k*vec3(sin(uT*1.05+s+position.x*1.3)+.45*sin(uT*2.1+s*2.3),-.25*abs(sin(uT*.9+s)),.7*cos(uT*.87+s*1.4+position.z*1.6));}`,
  fp:'varying vec2 vK;uniform vec3 uC0,uC1,uG;',f:`float fz=hash(floor(vW.xy*70.+vW.z*50.));diffuseColor.rgb=mix(uC0,uC1,smoothstep(.1,.95,vK.x))*(.9+.16*fz);diffuseColor.rgb*=mix(.55,1.,smoothstep(0.,.45,vK.x));glow=smoothstep(.55,1.,vK.x)*.55;glowC=uG;`});
const bez=(a,b,c,n=6)=>Array.from({length:n},(_,i)=>{const t=i/(n-1),u=1-t;return a.clone().multiplyScalar(u*u).addScaledVector(b,2*u*t).addScaledVector(c,t*t)});
const bulb=(r,e=.35)=>t=>r*(t>.86?sqrt(max(.02,1-((t-.86)/.14)**2)):mix(.8,1+e,t*t));
const ITEM={
 anem:{th:'ดอกไม้ทะเล',r:.85,h:.5,mk(s=1){const t=new Tube(),n=s<.75?120:200,fat=s<.75?.060:.046; // จัดหนวดด้วยมุมทองแบบดอกทานตะวัน
   for(let i=0;i<n;i++){const q=sqrt((i+.5)/n),a=i*GOLD,x=cos(a),z=sin(a),L=mix(.44,.5,q)*(.85+.3*rnd()),o=V(x*q*.5,.06+.12*(1-q*q),z*q*.5),R1=q*.5+L*.8*q**1.7,e=V(x*R1,.1+L*mix(1.0,.42,q**2.2),z*R1),m=V(mix(o.x,e.x,.55),mix(o.y,e.y,.95),mix(o.z,e.z,.55));const P=bez(o,m,e,7),v=P[6].clone().sub(P[5]).normalize(),w=fat;P.push(e.clone().addScaledVector(v,w*.62),e.clone().addScaledVector(v,w*.94),e.clone().addScaledVector(v,w*1.06));t.add(P,q=>[.8,.8,.82,.86,.92,.98,1,.8,.4,.03][Math.round(q*9)]*w,7,.05,1,rnd()*1.6)}
   const g=new T.Group(),c=ITEM.anem.pal[ITEM.anem.i++%3];g.add(new T.Mesh(t.geo(),swayM(c[0],c[1],.085,c[2])));const b=new T.Mesh(new T.SphereGeometry(.6,24,12),mat({color:c[0],key:'plain',rim:.6}));b.scale.y=.3;g.add(b);return g},i:0,pal:[['#d6488c','#ffc4dd','#ff7fd0'],['#f08a3a','#ffe9b8','#ffd27a'],['#3a9f9a','#c6ffe6','#6bffe0']]},
 tree:{th:'กัลปังหา',r:.6,h:.75,mk(){const t=new Tube(); // แตกกิ่งซ้ำตัวเอง (แฟร็กทัล)
   const go=(p,a,b,L,r,d,k)=>{const e=p.clone().add(V(sin(a)*L,cos(a)*L,sin(b)*L*.5)),m=p.clone().lerp(e,.5).add(V(.05*L*sin(d*3),0,0));t.add(bez(p,m,e,5),q=>mix(r,r*.74,q),7,k,k+.17,0);if(d<5){const s=.3+.14*rnd();go(e,a-s,b+(rnd()-.5)*1.1,L*(.74+.12*rnd()),r*.72,d+1,k+.17);go(e,a+s*.95,b+(rnd()-.5)*1.1,L*(.74+.12*rnd()),r*.72,d+1,k+.17)}else{const n=new T.Vector3().copy(e);t.add([n.clone().add(V(0,-.03,0)),n,n.clone().add(V(sin(a)*.03,.03,0)),n.clone().add(V(sin(a)*.045,.045,0))],q=>r*mix(1.25,.35,q*q),6,1,1,0)}};
   go(V(0,-.08,0),0,0,.36,.062,0,.0);return new T.Group().add(new T.Mesh(t.geo(),swayM(...[['#7a3fd0','#ff9ad8'],['#e0463f','#ffb27a']][ITEM.tree.i++%2],.05,'#c99bff')))},i:0},
 tube:{th:'ฟองน้ำท่อ',r:.5,h:.5,mk(){const g=new T.Group(),pts=[[0,.02],[.10,.0],[.12,.2],[.125,.5],[.16,.62],[.165,.68],[.13,.7],[.095,.64],[.08,.4],[.07,.15]].map(p=>new T.Vector2(...p)),q=new T.LatheGeometry(new T.SplineCurve(pts).getPoints(28),20);
   const m=mat({key:'tubeS',rim:.7,color:['#ffb23e','#ff7f9e'][ITEM.tube.i++%2],f:`diffuseColor.rgb*=.92+.12*hash(floor(vW.xy*60.+vW.z*40.));`,side:T.DoubleSide});
   for(let i=0;i<6;i++){const a=i*GOLD,d=i?.13+.03*i:0,s=.75+.55*rnd(),o=new T.Mesh(q,m);o.position.set(cos(a)*d,-.05,sin(a)*d);o.scale.set(.95,s,.95);o.rotation.set(sin(a)*d*1.3,0,-cos(a)*d*1.3);g.add(o)}return g},i:0},
 ball:{th:'ปะการังปอมปอม',r:.5,h:.45,mk(){const g=new T.Group(),c=['#ff9cc8','#9fd8ff','#ffd97a'][ITEM.ball.i++%3],pts=[];for(let i=0;i<7;i++){const a=i*GOLD,d=i?.13+.045*sqrt(i)*1.7:0;pts.push([cos(a)*d*1.15,.30+.2*rnd()+.12*(1-d*2),sin(a)*d*1.15,.125+.05*rnd()])}
   const t=new Tube();for(const p of pts)t.add(bez(V(p[0]*.35,-.06,p[2]*.35),V(p[0]*.6,p[1]*.6,p[2]*.6),V(...p),5),()=>.042,7,.25,.6,0);g.add(new T.Mesh(t.geo(),swayM(c,'#fff2e4',.0)));
   const gg=blob(pts.map(p=>({f:ell([p[0],p[1],p[2]],[p[3],p[3],p[3]]),nu:16,nv:12,cell:6})));g.add(furMesh(gg,simpleFur(c,'#ffffff',.06,.9)));return g},i:0},
 brain:{th:'ปะการังสมอง',r:.55,h:.3,mk(){const c=[['#7fd37f','#2f7f74'],['#ffb39a','#c04f7a']][ITEM.brain.i++%2],g=blob([{f:d=>{const y=d[1];return[d[0]*.52,y>0?y*.42:y*.1,d[2]*.5]},nu:40,nv:26,cell:12}]);return new T.Group().add(furMesh(g,simpleFur(c[0],c[1],.05,1,1)))},i:0},
 stag:{th:'ปะการังเขากวาง',r:.6,h:.55,mk(){const t=new Tube(),go=(p,d,L,r,k)=>{const e=p.clone().addScaledVector(d,L),m=p.clone().lerp(e,.5).add(V(0,-.03,0)),w=k==2?1:.45+.2*k;t.add([...bez(p,m,e,5),e.clone().addScaledVector(d,r*.6),e.clone().addScaledVector(d,r*.85)],q=>r*(q>.95?.1:q>.8?.72:mix(1.08,.92,q)),9,k*.3,w,0);
    if(k<2)for(let i=0;i<3;i++){const a=i*2.1+rnd()*1.4,q=d.clone().multiplyScalar(.8).add(V(cos(a)*.62,.42,sin(a)*.62)).normalize();go(p.clone().lerp(e,.55+.2*i),q,L*(.62+.2*rnd()),r*.82,k+1)}};
   for(let i=0;i<6;i++){const a=i*GOLD,l=i?.62:.05;go(V(cos(a)*.1,-.08,sin(a)*.1),V(cos(a)*l,1,sin(a)*l).normalize(),.36+.1*rnd(),.058,0)}
   const c=[['#f07a4a','#fff0c4','#ffd08a'],['#3f86d8','#d2f4ff','#7fe6ff'],['#c94fa0','#ffd9ef','#ff9fe0']][ITEM.stag.i++%3];return new T.Group().add(new T.Mesh(t.geo(),swayM(c[0],c[1],.012,c[2])))},i:0},
 rose:{th:'ปะการังกุหลาบ',r:.55,h:.35,mk(){ // แผ่นที่ขอบยาวเกินรัศมี จึงต้องพับเป็นริ้ว (เรขาคณิตไฮเพอร์โบลิก)
   const P=[],K=[],I=[],nu=150,nv=12;for(let l=0;l<3;l++){const b=P.length/3,R0=[.56,.42,.26][l],w=[8,6,5][l],y0=l*.1;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const v=j/nv,a=i/nu*2*PI,f=v*v*v,ru=sin(a*w+l*2)*.075*f+.02*f*sin(a*(w+3)+l),R1=R0*(v+.06*f*cos(a*w+l*2+1));P.push(cos(a)*R1,y0-.05+v*v*(.16+.13*l)+ru,sin(a)*R1);K.push(v,l);if(j<nv&&i<nu){const q=b+j*(nu+1)+i,m=q+nu+1;I.push(q,q+1,m,q+1,m+1,m)}}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('aK',new T.Float32BufferAttribute(K,2));g.setIndex(I);g.computeVertexNormals();
   const c=[['#c2447e','#ffd3b0','#ffb0c8'],['#3c9c86','#eaffb8','#a8ffb8'],['#7a55cc','#ffcdf0','#d0a8ff']][ITEM.rose.i++%3];return new T.Group().add(new T.Mesh(g,swayM(c[0],c[1],.02,c[2])))},i:0},
 grass:{th:'หญ้าทะเล',r:.45,h:.7,mk(){const t=new Tube();for(let i=0;i<22;i++){const a=i*GOLD,d=.055*sqrt(i),h=.8+.9*rnd(),l=(rnd()-.5)*.35,o=V(cos(a)*d,-.08,sin(a)*d);t.add(bez(o,o.clone().add(V(l*.2,h*.55,0)),o.clone().add(V(l,h,cos(a)*.12)),9),q=>.03*(1-q*q*.9)+.004,5,0,1,rnd()*1.2)}return new T.Group().add(new T.Mesh(t.geo(),swayM('#1f8a6a','#b7f07a',.2,'#8dffb0')))},i:0}
};
function simpleFur(c0,c1,len,k,brain=0){return mat({key:'sf'+brain,a2c:true,rim:.45,u:{uC0:{value:new T.Color(c0)},uC1:{value:new T.Color(c1)},uL:{value:len}},vp:FURV+'attribute vec3 aD;attribute vec2 aA;varying vec3 vR;uniform float uL;',
  v:`vH=aS/(uN-1.);vD=aD;vR=position;transformed+=normal*uL*vH;`,fp:FURF+'varying vec3 vR;uniform vec3 uC0,uC1;',
  f:brain?`vec3 p=vR*11.;float w=sin(p.x*1.3+3.2*vn(p*.45)+2.*sin(p.z*.55))+sin(p.z*1.4+3.*vn(p*.5+5.));float g=smoothstep(-.25,.5,abs(w)-.35);diffuseColor.rgb=mix(uC1,uC0,g);if(vH>.25+.75*g)discard;strand(cube(vD)*length(vD)*1.2,diffuseColor);glow=(1.-g)*.5;glowC=vec3(.4,1.,.8);`:`diffuseColor.rgb=mix(uC0,uC1,vH*.45);strand(cube(vD)*length(vD)*1.1,diffuseColor);glow=.16;glowC=uC0;`})}
const items=[];
function addItem(t,p,n,s=1,ry=rnd()*6){const g=ITEM[t].mk(s);g.traverse(o=>{if(o.isMesh&&!o.geometry.isInstancedBufferGeometry&&o.material!==ghost){o.castShadow=o.receiveShadow=true}});
  const o={t,g,s,ry,p:p.clone(),n:n.clone(),grow:0,lift:0};items.push(o);S.add(g);poseItem(o);return o}
const qA=new T.Quaternion(),qB=new T.Quaternion(),UP=V(0,1,0);
function poseItem(o){const u=o.n.clone().multiplyScalar(.75).addScaledVector(UP,.55).normalize();o.u=u;o.g.quaternion.copy(qA.setFromUnitVectors(UP,u)).multiply(qB.setFromAxisAngle(UP,o.ry));o.g.position.copy(o.p).addScaledVector(u,o.lift*.18-.03);const e=o.grow<1?1-Math.pow(1-o.grow,3):1;o.g.scale.setScalar(o.s*e*(1+.05*o.lift)+.001)}
const itemC=o=>o.p.clone().addScaledVector(o.u,ITEM[o.t].h*o.s*.7);

// แนวปะการังไกล ๆ ด้านหลัง ให้ตู้ดูลึก (ย้ายไม่ได้)
function farReef(){const M=[[-5.6,-4.2,1.7,.95],[-3.1,-5.6,1.5,1.25],[5.3,-4.4,1.8,1.1],[2.9,-6,1.6,.8],[-8,-2.2,1.5,.8],[8,-2.4,1.5,.9]],g=blob(M.map(([x,z,w,h])=>({f:d=>{const k=1+.16*nz(d[0]*2.2+x,d[1]*2.2,d[2]*2.2+z);return[x+d[0]*w*k,-.1+d[1]*h*k,z+d[2]*w*.75*k]},nu:30,nv:18,cell:16})));
  S.add(furMesh(g,simpleFur('#7a68bd','#c3b2ee',.07,1)));const T_=['tree','stag','rose','tube','stag','tree'];
  M.forEach(([x,z,w,h],m)=>{for(let i=0;i<4;i++){const a=i*GOLD+m,q=.55*sqrt(i/3),t=T_[(i+m)%6],o=ITEM[t].mk(.7);o.position.set(x+cos(a)*w*q,-.1+h*sqrt(1-q*q)*.93,z+sin(a)*w*.75*q);o.scale.setScalar(1.15+.5*rnd());o.rotation.y=a;S.add(o)}
   const o=ITEM.grass.mk();o.position.set(x+w*1.05,sandY(x+w*1.05,z+.4),z+.4);o.scale.setScalar(1.2);S.add(o)})}

/* ---------- ยิงเส้นหาผิวหิน/ทราย ---------- */
function hit(o,d,maxd=60){let t=0;const p=V();for(let i=0;i<160&&t<maxd;i++){p.copy(o).addScaledVector(d,t);const a=rock(p.x,p.y,p.z),b=(p.y-sandY(p.x,p.z))*.8,h=min(a,b);if(h<.012){const r=a<b;return{p,n:r?grad(rock,p.x,p.y,p.z):V(0,1,0),rock:r,t}}t+=max(h*.75,.008)}return null}

/* ---------- น้ำ ลำแสง ฟอง ---------- */
function makeWater(){
  const bg=new T.Mesh(new T.SphereGeometry(90,40,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:U,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 d;uniform vec3 uTop,uMid;uniform float uT,uNight;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(uMid,uTop,smoothstep(-.02,.42,y));c+=.10*(1.-uNight)*smoothstep(.5,.0,abs(n.x+.35-y*.5))*smoothstep(.0,.6,y);
    vec2 q=vec2(atan(n.x,-n.z)*24.,y*30.);vec2 i=floor(q);float r=h(i);vec2 f=fract(q)-.5-.6*(vec2(h(i+3.),h(i+8.))-.5);c+=uNight*step(.72,r)*smoothstep(.10,.0,length(f))*(.5+.5*sin(uT*1.5+r*40.))*vec3(.45,1.,.95)*smoothstep(.02,.2,y);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`}));bg.renderOrder=-2;S.add(bg);
  const rm=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:U,vertexShader:'attribute float aI;varying vec2 u;varying float k;void main(){u=uv;k=aI;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 u;varying float k;uniform float uT,uNight;void main(){float a=sin(u.x*3.1416);a*=a;a*=smoothstep(0.,.5,u.y)*smoothstep(1.02,.8,u.y);a*=.55+.45*sin(uT*(.3+.1*k)+k*2.4);gl_FragColor=vec4(mix(vec3(1.,.97,.85),vec3(.2,.6,1.),uNight),a*mix(.13,.10,uNight));}`});
  const P=[],A=[],Uv=[],I=[];for(let i=0;i<8;i++){const x=-6+i*1.7+rnd(),z=-2.5-rnd()*3+(i%3)*1.2,w=.5+rnd()*.9,b=P.length/3;P.push(x-w*.5,11,z,x+w*.5,11,z,x+3.4-w,-.2,z+1,x+3.4+w,-.2,z+1);Uv.push(0,1,1,1,0,0,1,0);A.push(i,i,i,i);I.push(b,b+2,b+1,b+1,b+2,b+3)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('uv',new T.Float32BufferAttribute(Uv,2));g.setAttribute('aI',new T.Float32BufferAttribute(A,1));g.setIndex(I);const r=new T.Mesh(g,rm);r.frustumCulled=false;S.add(r);
  const n=130,bp=new Float32Array(n*4);for(let i=0;i<n;i++){const cl=i<55;bp.set(cl?[mix(-.4,.4,rnd())+[-2.9,2.75,.1][i%3],rnd()*9,mix(-.2,.2,rnd())+[.6,-.6,-1.2][i%3],.35+rnd()*.9]:[mix(-7,7,rnd()),rnd()*9,mix(-5,5,rnd()),-.35-rnd()*.3],i*4)}
  const bg2=new T.BufferGeometry();bg2.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3));bg2.setAttribute('aB',new T.BufferAttribute(bp,4));
  const bm=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{...U,uPx:pxU},vertexShader:`attribute vec4 aB;uniform float uT,uPx;varying float k;void main(){vec3 p=aB.xyz;k=aB.w;float s=abs(aB.w);if(k>0.){p.y=mod(p.y+uT*(.5+.5*s),9.);p.x+=.09*sin(uT*2.+aB.y*5.);}else{p.y=mod(p.y+uT*.05,9.);p.x+=.4*sin(uT*.2+aB.y*3.);}vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(k>0.?.11:.05)*s*uPx/-m.z;}`,
    fragmentShader:`varying float k;uniform float uNight;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.)discard;float a;vec3 c=vec3(1.);if(k>0.){a=smoothstep(.55,.95,r)*smoothstep(1.,.93,r)*.75+.10;a+=.9*smoothstep(.22,.1,length(q-vec2(-.17,-.18)));}else{a=(1.-r)*mix(.35,1.,uNight);c=mix(c,vec3(.45,1.,.9),uNight);}gl_FragColor=vec4(c,a);}`});
  const b=new T.Points(bg2,bm);b.frustumCulled=false;S.add(b)}
const pxU={value:900};

/* ---------- หนวดแมงกะพรุน: เส้นโค้งห้อยจากขอบร่ม ปลายพลิ้วตามคลื่นไซน์ ---------- */
let tentG;function tents(c){if(!tentG){const t=new Tube();for(let i=0;i<14;i++){const a=(i+.5)/14*2*PI,l=.62+.42*((i*5)%7)/6,o=V(cos(a)*.40,.0,sin(a)*.40);t.add(bez(o,V(cos(a)*.44,-l*.5,sin(a)*.44),V(cos(a)*.33,-l,sin(a)*.33),14),q=>.017*(1-.45*q)*(1+.75*max(0,sin(q*26))**4),6,0,1,i*1.7)}
   for(let i=0;i<5;i++){const a=i/5*2*PI+.3,l=.5+.12*(i%3),o=V(cos(a)*.12,.02,sin(a)*.12);t.add(bez(o,V(cos(a)*.2,-l*.5,sin(a)*.2),V(cos(a)*.1,-l,sin(a)*.1),16),q=>.062*(1-.72*q)*(1+.28*sin(q*30+i)),8,0,.75,i*2.3+.6)}tentG=t.geo()}
  const m=mat({key:'tent',own:1,rim:.6,u:{uC0:{value:new T.Color(c[0])},uC1:{value:new T.Color(c[1])},uPh:{value:0},uDr:{value:new T.Vector3()}},vp:'attribute vec2 aK;varying float vK;uniform float uPh;uniform vec3 uDr;',
   v:`vK=aK.x;{float k=aK.x,s=aK.y;transformed.xz*=1.+.11*sin(uPh-k*2.2)*(1.-.3*k);transformed+=k*k*(uDr+vec3(.13*sin(uT*1.1-k*3.2+s*.35),0.,.11*cos(uT*.9-k*2.8+s*.3)));transformed.y+=.05*k*sin(uPh-1.);}`,
   fp:'varying float vK;uniform vec3 uC0,uC1;',f:`diffuseColor.rgb=mix(uC0,uC1,.25+.6*vK);float run=pow(.5+.5*sin(vK*9.-uT*2.2),6.);glow=.42+.9*run;glowC=mix(uC0,uC1,.35+.4*run);diffuseColor.rgb*=1.-.35*uNight;`});
  const g=new T.Mesh(tentG,m);g.frustumCulled=false;return g}

/* ---------- แสงฟุ้งรอบตัวตอนกลางคืน ---------- */
const HN=64,haloP=new T.InstancedBufferAttribute(new Float32Array(HN*4),4),haloC=new T.InstancedBufferAttribute(new Float32Array(HN*3),3);
function makeHalo(){const g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(2,2);g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('aH',haloP);g.setAttribute('aC',haloC);g.instanceCount=HN;
  const m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:U,vertexShader:'attribute vec4 aH;attribute vec3 aC;varying vec2 q;varying vec3 c;void main(){q=position.xy;c=aC;vec4 m=viewMatrix*vec4(aH.xyz,1.);m.xy+=q*aH.w;gl_Position=projectionMatrix*m;}',
   fragmentShader:'varying vec2 q;varying vec3 c;uniform float uNight;void main(){float r=length(q);if(r>1.||uNight<.01)discard;float a=1.-r;gl_FragColor=vec4(c,a*a*(.35+.65*a)*uNight*.85);\n#include <colorspace_fragment>\n}'}));m.frustumCulled=false;m.renderOrder=3;S.add(m)}
const hc=new T.Color(),hs={h:0,s:0,l:0};
function glowStep(){if(night<.01)return;let n=0,k=0,mc=0;const L=U.uGL.value,G=U.uGC.value,put=(x,y,z,r,c,p)=>{if(k<12){L[k].set(x,y,z,r);G[k].set(c.r,c.g,c.b).multiplyScalar(p);k++}};tmp.set(0,0,0);
  for(const j of[1,0])for(const f of fish){const J=f.k=='jelly';if(J!=!!j||n>=HN)continue;hc.set(f.c[0]).getHSL(hs);hc.setHSL(hs.h,min(1,hs.s*1.15),clamp(hs.l,.5,.62));const p=f.g.position,y=p.y+(f.k=='octo'?.45*f.s:0),e=f.grow*(1+.25*f.pet)*(J?1+.12*sin(f.ph):1),M=f.k=='mini';
    haloP.setXYZW(n,p.x,y,p.z,f.s*e*(J?2.2:M?1.3:1.6));haloC.setXYZ(n,hc.r,hc.g,hc.b);n++;if(M){tmp.add(p);mc++;if(mc==1)cA.copy(hc)}else put(p.x,y,p.z,J?1.5:2.6,hc,J?1.5:.9)}
  if(mc)put(tmp.x/mc,tmp.y/mc,tmp.z/mc,2.2,cA,.8);for(;n<HN;n++)haloP.setW(n,0);for(;k<12;k++)G[k].set(0,0,0);haloP.needsUpdate=haloC.needsUpdate=true}

/* ---------- ปลาแต่ละตัว ---------- */
const JS=[[-1.9,4.95,1.1],[2.35,4.9,1.0],[-3.7,3.9,-.7],[3.75,3.7,-.8],[.1,5.45,-1.5],[-2.75,2.5,1.9],[2.85,2.4,1.9],[0,5.3,1.7]];
function stepJelly(f,i,dt){const n=fish.filter(x=>x.k=='jelly').indexOf(f),q=JS[n%8],t=time*.13+n*2.4;f.sw=.3;f.ph+=dt*(1.7+.25*(n%3));
  acc.set(q[0]+.55*sin(t*1.7),q[1]-.1+.28*sin(t*1.3+1),q[2]+.35*cos(t*1.1)).sub(f.p).multiplyScalar(f.pet>0?0:.55).addScaledVector(f.v,-1.5);
  for(const o of fish)if(o!==f&&o.k!='octo'){tmp.copy(f.p).sub(o.p);const d=tmp.length()||.01,m=f.s*.62+o.s*o.K.L+.15;if(d<m)acc.addScaledVector(tmp,(m-d)*9/d)}
  for(const y of[0,-.75*f.s]){const d=rock(f.p.x,f.p.y+y,f.p.z),r=(y?.35:.55)*f.s+.25;if(d<r)acc.addScaledVector(grad(rock,f.p.x,f.p.y+y,f.p.z),(r-d)*5)}
  acc.y+=.35*max(0,cos(f.ph))-.11;f.v.addScaledVector(acc,dt);f.p.addScaledVector(f.v,dt);
  turn(f,Math.atan2(cam.position.x-f.p.x,cam.position.z-f.p.z)+.4*sin(t*2+n),dt,1.2);f.g.position.copy(f.p);f.g.rotation.set(clamp(f.v.z*.5,-.3,.3)+.05*sin(time+n),f.yaw,clamp(-f.v.x*.8,-.35,.35)+.05*sin(time*.8+n*2));f.g.scale.setScalar(f.s*ease(f.grow)*(1+.06*f.pet));
  const u=f.tn.material.userData.u;u.uPh.value=f.ph;tmp.copy(f.v).multiplyScalar(-1.1).applyAxisAngle(UP,-f.yaw);u.uDr.value.lerp(tmp,min(1,dt*2));fin(f,false,dt)}

const fish=[];let sel=null,nameI=0;
function addFish(k,o={}){const K=KIND[k],c=o.c||K.cols[k=='mini'?0:fish.filter(f=>f.k==k).length%K.cols.length],m=fishMat(k,...c),g=new T.Group(),b=furMesh(K.g,m),F=face(k);g.add(b,F.G);const tn=k=='jelly'?tents(c):null;if(tn)g.add(tn);S.add(g);
  const p=k=='octo'?V(0,0,0):V(mix(-2.4,2.4,random()),mix(1.2,5,random()),mix(1,2.2,random()));
  const f={k,K,g,b,F,tn,u:m.userData.u,c:[...c],p,v:V(random()-.5,0,0),yaw:random()*6,pit:0,ph:random()*9,sw:.3,goal:V(0,3,1),wait:0,blink:random()*4,pet:0,puff:0,grow:o.now?1:0,name:NAMES[nameI++%NAMES.length],eat:0,s:K.sz*(k=='mini'?mix(.88,1.12,random()):mix(.94,1.06,random())),look:0};
  if(k=='octo'){const a=fish.filter(x=>x.k=='octo').length,q=[[.05,1.75],[-1.2,2.3],[1.5,2.2],[-2.9,1.6],[3,1.4]][a%5];f.p.set(q[0],0,q[1]);f.p.y=sandY(...q);f.yaw=.1;f.goal.copy(f.p)}
  if(k=='jelly')f.p.set(...JS[fish.filter(x=>x.k=='jelly').length%8]);
  fish.push(f);newGoal(f);return f}
function delFish(f){fish.splice(fish.indexOf(f),1);S.remove(f.g);const i=furs.indexOf(f.b);if(i>=0)furs.splice(i,1);f.b.material.dispose();f.tn?.material.dispose();if(sel==f)sel=null}
const free=(p,m=.6)=>rock(p.x,p.y,p.z)>m&&p.y-sandY(p.x,p.z)>m*.8;
function newGoal(f){f.wait=2+random()*5;f.look=random()<.4?1:0;
  if(f.k=='octo'){if(random()<.5)return;for(let i=0;i<20;i++){const x=clamp(f.p.x+mix(-1.3,1.3,random()),-2.8,2.8),z=clamp(f.p.z+mix(-.7,.7,random()),1.4,2.9);if(rock(x,.4,z)>.7){f.goal.set(x,sandY(x,z),z);return}}return}
  const hm=f.k=='clown'&&items.find(i=>i.t=='anem');
  for(let i=0;i<24;i++){if(hm&&i<14){const c=itemC(hm);f.goal.copy(c).add(V(mix(-1,1,random()),mix(.35,1.1,random()),mix(-.1,1.1,random())))}
    else f.goal.set(mix(-2.5,2.5,random()),mix(.8,5.1,random()),mix(.3,2.2,random())*(random()<.12?-1:1));
    if(free(f.goal,.65*f.s))return}
  f.goal.set(0,4.8,1.4)}
let miniGoal=V(1,4.6,.6),miniT=0;const tmp=V(),acc=V(),toC=V();
const food=[],foodG=new T.SphereGeometry(.045,8,6),foodM=['#ff9a4d','#ffd45a','#ff6f8f'].map(c=>mat({color:c,key:'plain',rim:.6}));
function feed(x,z,y=6,n=9){for(let i=0;i<n&&food.length<70;i++){const m=new T.Mesh(foodG,foodM[i%3]);m.position.set(x+(random()-.5)*1,y+random()*.7,z+(random()-.5)*.6);S.add(m);food.push({m,p:m.position,t:0,ph:random()*6})}}
const heartT=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#ff5d8f';x.strokeStyle='#fff';x.lineWidth=5;x.beginPath();x.moveTo(32,55);x.bezierCurveTo(-8,28,12,0,32,19);x.bezierCurveTo(52,0,72,28,32,55);x.stroke();x.fill();const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t})();
const hearts=[];function heart(p,s=.26){const m=new T.Sprite(new T.SpriteMaterial({map:heartT,transparent:true,depthTest:false,fog:false}));m.position.copy(p).add(V((random()-.5)*.4,.35,.2));S.add(m);hearts.push({m,t:0,s,ph:random()*6})}

let time=0,night=0,nightT=0;
function bedOf(f,i){if(f.bed)return f.bed;const a=items.filter(x=>x.t=='anem');if(f.k=='clown'&&a.length){const it=a[i%a.length],c=it.p.clone().addScaledVector(it.u,.62*it.s),n=fish.filter(x=>x.k=='clown').indexOf(f);return f.bed=c.add(V(cos(n*GOLD)*.42*(n?1:0),.33,.18+sin(n*GOLD)*.3*(n?1:0)))}
  const q=f.k=='mini'?[mix(-.75,.75,(i%4)/3),1.35+.42*(i>>2&3),.05+.25*((i*7)%3)]:null;if(q)return f.bed=V(...q);
  const j=fish.filter(x=>x.k!='clown'&&x.k!='mini'&&x.k!='octo'&&x.k!='jelly').indexOf(f),near=q=>fish.some(o=>o!==f&&(o.k=='octo'?hypot(o.p.x-q[0],o.p.z-q[1])<.62*o.s+f.s*f.K.L+.15:o.bed&&o.k!='mini'&&hypot(o.bed.x-q[0],o.bed.z-q[1])<.62)),slots=[[-.8,1.75],[.85,1.8],[-1.75,1.75],[1.75,1.75],[0,2.55],[-2.5,1.7],[2.6,1.7],[-1.1,2.6],[1.15,2.6],[-.35,3.1],[.6,3.1],[-1.95,2.9],[2,2.9],[-3.1,2.2],[3.2,2.2]],s=slots.map((_,i)=>slots[(i+j)%slots.length]).find(q=>!near(q))||slots[j%slots.length];let y=sandY(...s)+f.K.H*f.s+.13+(near(s)?1.25:0);for(const o of items)if(hypot(o.p.x-s[0],o.p.z-s[1])<(ITEM[o.t].r*o.s+f.s*.45)*.85)y=max(y,o.p.y+ITEM[o.t].h*o.s*1.5+f.K.H*f.s+.08);return f.bed=V(s[0],min(y,2.4),s[1])}
function stepFish(f,i,dt){
  const K=f.K,S0=f.k=='mini';f.grow=min(1,f.grow+dt*1.6);f.pet=max(0,f.pet-dt*.8);f.eat=max(0,f.eat-dt*2);f.puff+=((f.k=='puff'&&f.pet>.1?1:0)-f.puff)*min(1,dt*5);
  if(f.k=='jelly')return stepJelly(f,i,dt);
  const sleep=night>.55&&!food.length&&f.pet<=0;if(!sleep){f.bed=null;f.bt=0}
  if(f.k=='octo'){tmp.copy(f.goal).sub(f.p);tmp.y=0;const d=tmp.length();f.wait-=dt;if(f.wait<0&&!sleep)newGoal(f);
    if(food.length&&!sleep){let b=null,bd=2.2;for(const q of food){const e=hypot(q.p.x-f.p.x,q.p.z-f.p.z);if(e<bd&&q.p.y<1){bd=e;b=q}}if(b){tmp.set(b.p.x-f.p.x,0,b.p.z-f.p.z);if(bd<.6){eatIt(b,f)}}}
    const mv=tmp.length()>.08&&f.pet<=0&&!sleep?1:0;f.sw+=(mv*.5-f.sw)*min(1,dt*3);if(mv){tmp.normalize();const nx=f.p.x+tmp.x*dt*.32,nzz=f.p.z+tmp.z*dt*.32;const cl=(x,z)=>items.some(o=>o.p.y<.5&&hypot(o.p.x-x,o.p.z-z)<ITEM[o.t].r*o.s*.7+.3);if(rock(nx,.4,nzz)>.62&&(!cl(nx,nzz)||cl(f.p.x,f.p.z))){f.p.x=nx;f.p.z=nzz}}f.p.y=sandY(f.p.x,f.p.z);
    const ty=clamp(Math.atan2(cam.position.x-f.p.x,cam.position.z-f.p.z),-3,3);turn(f,ty,dt,1.5);const br=1+.025*sin(time*1.9+i);f.g.position.copy(f.p);f.g.rotation.set(0,f.yaw,.04*sin(time*1.1));f.g.scale.set(f.s*(2-br),f.s*br,f.s*(2-br)).multiplyScalar(ease(f.grow)*(1+.06*f.pet));return fin(f,sleep,dt)}
  acc.set(0,0,0);let max_=S0?1.5:.75,near=1e9;
  if(f.pet>0){acc.copy(f.v).multiplyScalar(-4)}
  else if(sleep){const b=bedOf(f,i);tmp.copy(b).sub(f.p);let d=tmp.length();near=d;if(!S0&&f.k!='clown'&&d>.9&&f.p.z<1.7&&f.p.y>1){tmp.set((b.x-f.p.x)*.3,0,2.1-f.p.z);d=tmp.length()}if(d>.8&&(f.bt=(f.bt||0)+dt)>8){f.bt=0;let g=0;for(;g<30;g++){tmp2.set(f.p.x+mix(-1.3,1.3,random()),f.p.y+mix(-.2,.9,random()),f.p.z+mix(-.2,1.2,random()));if(free(tmp2,.6)&&items.every(o=>itemC(o).distanceTo(tmp2)>ITEM[o.t].r*o.s+.35)&&fish.every(o=>o===f||(o.bed||o.p).distanceTo(tmp2)>f.s*f.K.L+o.s*o.K.L))break}f.bed=tmp2.clone();tmp.copy(f.bed).sub(f.p)}acc.copy(tmp).multiplyScalar(d>.5?1.6/d:3).addScaledVector(f.v,-2.6)}
  else{let tg=null,bd=S0?4:7;for(const q of food){const e=q.p.distanceTo(f.p);if(e<bd&&free(q.p,.3)){bd=e;tg=q}}
    if(tg){tmp.copy(tg.p).sub(f.p);const d=tmp.length();acc.addScaledVector(tmp,3.2/d);max_*=1.9;if(d<.42*f.s+.12)eatIt(tg,f)}
    else if(S0){tmp.copy(miniGoal).sub(f.p);acc.addScaledVector(tmp.normalize(),.9);const c=V(),av=V();let n=0;for(const o of fish)if(o!==f&&o.k=='mini'){c.add(o.p);av.add(o.v);n++}if(n){c.multiplyScalar(1/n).sub(f.p);acc.addScaledVector(c,.75);av.multiplyScalar(1/n).sub(f.v);acc.addScaledVector(av,1.1)}}
    else{f.wait-=dt;tmp.copy(f.goal).sub(f.p);const d=tmp.length();if(d<.4||f.wait<-6)f.rest=(f.rest||0)+dt;if(f.rest>1.5+f.ph%3||f.wait<-6){f.rest=0;newGoal(f)}near=d;acc.addScaledVector(tmp,(d>.6?.75/d:.5));acc.addScaledVector(f.v,d<.6?-1.4:-.15)}}
  // ไม่ชนกันเอง ไม่ทะลุหิน ไม่จมทราย
  for(const o of fish)if(o!==f){tmp.copy(f.p).sub(o.k=='octo'?tmp2.copy(o.p).setY(o.p.y+.5):o.p);const d=tmp.length()||.01,m=(f.s*f.K.L+o.s*o.K.L)*(S0&&o.k=='mini'?.92:o.k=='octo'?1.2:sleep?.85:1.12);if(d<m)acc.addScaledVector(tmp,(m-d)/m*(o.k=='jelly'?10:sleep&&o.k!='octo'?2.2:6)/d)}
  const r=f.s*max(K.H,K.L)*.95+.08,sd=rock(f.p.x,f.p.y,f.p.z);if(sd<r+.35){const n=grad(rock,f.p.x,f.p.y,f.p.z);acc.addScaledVector(n,(r+.35-sd)*(sleep?3:7));if(sd<r&&!sleep){f.p.addScaledVector(n,(r-sd)*min(1,dt*6));const vn=f.v.dot(n);if(vn<0)f.v.addScaledVector(n,-vn)}else if(sleep&&sd<r*.7)f.p.addScaledVector(n,(r*.7-sd)*min(1,dt*6))}
  const fl=sandY(f.p.x,f.p.z)+f.s*K.H+.12;if(f.p.y<fl){f.p.y+=(fl-f.p.y)*min(1,dt*6);acc.y+=2}
  if(!sleep||f.k!='clown')for(const it of items){const c=itemC(it),R0=ITEM[it.t].r*it.s*.75+r*.6;tmp.copy(f.p).sub(c);const d=tmp.length();if(d<R0)acc.addScaledVector(tmp,(R0-d)*5/d)}
  if(abs(f.p.x)>2.7)acc.x-=Math.sign(f.p.x)*(abs(f.p.x)-2.7)*4;if(f.p.z>2.6)acc.z-=(f.p.z-2.6)*5;if(f.p.z<-1.8)acc.z-=(f.p.z+1.8)*5;if(f.p.y>5.7)acc.y-=(f.p.y-5.7)*5;
  f.v.addScaledVector(acc,dt*1.5);f.v.y*=1-dt*.8;const sp=f.v.length();if(sp>max_)f.v.multiplyScalar(max_/sp);f.p.addScaledVector(f.v,dt);
  const h=hypot(f.v.x,f.v.z);let ty=f.yaw;const cy=Math.atan2(cam.position.x-f.p.x,cam.position.z-f.p.z);
  if(f.pet>0||(sleep&&near<.6))ty=cy+(sleep?.45*sin(i*2.4):0);else if(h>.14)ty=Math.atan2(f.v.x,f.v.z);else if(f.look)ty=cy+.5*sin(i*2);
  turn(f,ty,dt,S0?5:2.6);const tp=clamp(-f.v.y/(h+.45),-.55,.55)*(f.pet>0?0:1);f.pit+=(tp-f.pit)*min(1,dt*3);
  f.sw+=(clamp(sp/(S0?1.6:1),0,1)*(sleep?.1:1)-f.sw)*min(1,dt*4);f.ph+=dt*(sleep?1.2:2.6+f.sw*8);
  f.g.position.copy(f.p);f.g.position.y+=.035*sin(time*1.3+i*1.7);f.g.rotation.set(f.pit,f.yaw,(f.pet>0?.09*sin(time*7):-f.tr*.12),'YXZ');f.g.scale.setScalar(f.s*ease(f.grow));fin(f,sleep&&near<.9,dt)}
const tmp2=V(),ease=t=>t<1?1-Math.pow(1-t,3):1;
function turn(f,ty,dt,k){let d=(ty-f.yaw)%(2*PI);if(d>PI)d-=2*PI;if(d<-PI)d+=2*PI;const s=clamp(d*k,-3.2,3.2)*dt;f.yaw+=s;f.tr=(f.tr||0)+(clamp(d,-1,1)-(f.tr||0))*min(1,dt*4)}
function fin(f,sl,dt){f.blink-=dt;if(f.blink<-.13)f.blink=1.5+random()*4;const c=sl||f.pet>.05||f.blink<0;f.F.open.visible=!c;f.F.shut.visible=c;const pf=1+f.puff*.3;f.F.G.scale.setScalar(pf);
  f.F.m.scale.set(1+.35*f.pet,1+.6*f.pet+1.2*f.eat*abs(sin(time*14)),1);const u=f.u;u.uPh.value=f.ph;u.uSw.value=f.sw;u.uTurn.value=f.tr||0;u.uPuff.value=f.puff;u.uPet.value=min(1,f.pet)}
function eatIt(q,f){const i=food.indexOf(q);if(i<0)return;food.splice(i,1);S.remove(q.m);f.eat=1;if(random()<.4)heart(f.p,.2)}
function step(dt){time+=dt;U.uT.value=time;nightT=st.night?1:0;const n0=night;night+=clamp(nightT-night,-dt*.7,dt*.7);U.uNight.value=night;if(n0!==night)mood();
  miniT-=dt;if(miniT<0||miniGoal.distanceTo((fish.find(f=>f.k=='mini')||{p:miniGoal}).p)<.8){miniT=6;for(let i=0;i<20;i++){miniGoal.set(mix(-2.6,2.6,random()),mix(1.4,5.3,random()),mix(.2,2,random())*(random()<.2?-1:1));if(free(miniGoal,.8))break}}
  for(let i=food.length-1;i>=0;i--){const q=food[i];q.t+=dt;const fl=sandY(q.p.x,q.p.z)+.05;if(q.p.y>fl&&rock(q.p.x,q.p.y,q.p.z)>.1){q.p.y-=dt*.55;q.p.x+=dt*.18*sin(q.t*2+q.ph)}if(q.t>22){S.remove(q.m);food.splice(i,1)}}
  fish.forEach((f,i)=>stepFish(f,i,dt));glowStep();
  for(const o of items){const g=o.grow,l=o.lift;o.grow=min(1,o.grow+dt*2);o.lift+=((o===grab?1:0)-o.lift)*min(1,dt*10);if(g<1||abs(l-o.lift)>1e-4)poseItem(o)}
  for(let i=hearts.length-1;i>=0;i--){const h=hearts[i];h.t+=dt;h.m.position.y+=dt*.55;h.m.position.x+=dt*.2*sin(h.t*5+h.ph);h.m.scale.setScalar(h.s*min(1,h.t*6));h.m.material.opacity=clamp(2.6-h.t*2,0,1);if(h.t>1.3){S.remove(h.m);h.m.material.dispose();hearts.splice(i,1)}}
  camStep(dt)}

/* ---------- สีน้ำและกลางคืน ---------- */
const cA=new T.Color(),cN=(a,b)=>cA.set(a).clone().lerp(new T.Color(b),night);
function mood(){const m=MOODS[st.mood]||MOODS['ฟ้าใส'];U.uTop.value.copy(cN(m[0],'#01020f'));U.uMid.value.copy(cN(m[1],'#081650'));S.fog.color.copy(U.uMid.value);if(sandMat)sandMat.color.copy(cN(m[2],'#22317c'));
  hemi.color.copy(cN('#d3f4ff','#6f9bff'));hemi.groundColor.copy(cN('#e9b7ae','#1d2f8f'));hemi.intensity=mix(1.25,.2,night);sun.color.copy(cN('#fff1d6','#8fc4ff'));sun.intensity=mix(2.25,.26,night)}

/* ---------- กล้อง ---------- */
const C={yaw:.0,pit:.09,z:1,ty:2.35,yawT:-.12,pitT:.07,zT:1,tgt:V(0,2.35,0),follow:false,idle:0};let W=1,H=1,base=14;
function size(){W=innerWidth;H=innerHeight;R.setPixelRatio(min(devicePixelRatio||1,Q.pr));R.setSize(W,H,false);cam.aspect=W/H;const t=Math.tan(cam.fov*PI/360);base=max(2.55/(t*cam.aspect),3.6/t);pxU.value=H*R.getPixelRatio()/(2*t);view()}
function view(){const o=!$('panel').hidden,wide=W>700;if(o)cam.setViewOffset(W,H,wide?165:0,wide?0:H*.2,W,H);else cam.setViewOffset(W,H,0,W<=700?H*.03:0,W,H);cam.updateProjectionMatrix()}
function camStep(dt){const k=min(1,dt*7);C.yaw+=(C.yawT-C.yaw)*k;C.pit+=(C.pitT-C.pit)*k;C.z+=(C.zT-C.z)*k;const f=C.follow&&sel;tmp.set(0,2.35,0);if(f)tmp.copy(sel.p);else if(C.zT<.75)tmp.copy(C.pan||tmp);C.tgt.lerp(tmp,min(1,dt*3));place()}
function place(){const d=base*C.z,cp=cos(C.pit);cam.position.set(C.tgt.x+sin(C.yaw)*cp*d,C.tgt.y+sin(C.pit)*d,C.tgt.z+cos(C.yaw)*cp*d);cam.position.y=max(cam.position.y,sandY(cam.position.x,cam.position.z)+.35);cam.lookAt(C.tgt);S.fog.near=max(d,11)+2+5*night;S.fog.far=max(d,11)+28+8*night}

/* ---------- นิ้วและเมาส์ ---------- */
const cv=$('c');let tool='hand',grab=null,selI=null,petF=null,down=null,lastS=null;const pt=new Map(),ray=new T.Raycaster(),nd=new T.Vector2();
const aim=e=>{nd.set(e.clientX/W*2-1,1-e.clientY/H*2);ray.setFromCamera(nd,cam);return ray.ray};
const sph=(r,c,R0)=>{tmp.copy(c).sub(r.origin);const t=tmp.dot(r.direction),d2=tmp.lengthSq()-t*t;return d2<R0*R0?t:1e9};
function pick(r){let b=1e9,o=null;for(const f of fish){const c=f.k=='octo'?tmp2.copy(f.p).setY(f.p.y+.5*f.s):tmp2.copy(f.p),t=sph(r,c,f.s*max(f.K.H,f.K.L)*(f.k=='mini'?1.2:.98));if(t<b){b=t;o={f}}}
  const h=hit(r.origin,r.direction);if(o&&h&&h.t<b-.5)o=null,b=1e9;let bi=1e9;for(const it of items){const t=sph(r,itemC(it),ITEM[it.t].r*it.s*.72);if(t<b&&t<bi&&(!h||t<h.t+.8)){bi=t;o={it}}}return o}
function stroke(f,p){f.pet=min(1.6,max(f.pet,.5)+.12);if((f.hT=(f.hT||0)+1)%7==1)heart(f.p,.28)}
cv.addEventListener('pointerdown',e=>{try{cv.setPointerCapture(e.pointerId)}catch{}pt.set(e.pointerId,{x:e.clientX,y:e.clientY});hush();if(pt.size>1){end();return}
  down={x:e.clientX,y:e.clientY,m:0};const r=aim(e);
  if(tool=='food'){sprinkle(r);return}
  if(tool=='sand'){const h=hit(r.origin,r.direction);if(h&&!h.rock){lastS=h.p.clone();drawSand(lastS,lastS);return}}
  const o=tool=='hand'&&pick(r);if(o?.f){petF=o.f;choose(o.f);stroke(o.f)}else if(o?.it){grab=o.it;selI=o.it;$('drop').hidden=false}else{selI=null;$('drop').hidden=true}});
function sprinkle(r){const t=(1.3-r.origin.z)/r.direction.z,p=r.origin.clone().addScaledVector(r.direction,t);feed(clamp(p.x,-2.6,2.6),1.3,clamp(p.y+.3,1.2,6),8)}
cv.addEventListener('pointermove',e=>{const q=pt.get(e.pointerId);if(!q)return;const dx=e.clientX-q.x,dy=e.clientY-q.y;
  if(pt.size==2){const[a,b]=[...pt.values()],d0=hypot(a.x-b.x,a.y-b.y);q.x=e.clientX;q.y=e.clientY;const d1=hypot(a.x-b.x,a.y-b.y);zoom(d0/max(d1,1));C.yawT-=dx/W*1.4;return}
  q.x=e.clientX;q.y=e.clientY;if(down)down.m+=abs(dx)+abs(dy);const r=aim(e);
  if(tool=='food'){if(down&&down.m>50){down.m=0;sprinkle(r)}return}
  if(lastS){const h=hit(r.origin,r.direction);if(h&&!h.rock){drawSand(lastS,h.p);lastS=h.p.clone()}return}
  if(petF){if(sph(r,petF.p,petF.s*.95)<1e9||petF.k=='octo')stroke(petF);return}
  if(grab){const h=hit(r.origin,r.direction);if(h&&abs(h.p.x)<4.8&&h.p.z<3.4&&h.p.z>-3){grab.p.lerp(h.p,.6);grab.n.lerp(h.n,.4).normalize();poseItem(grab)}return}
  C.yawT=clamp(C.yawT-dx/W*3.4,-2.6,2.6);C.pitT=clamp(C.pitT+dy/H*2,-.1,1.15)});
function end(){if(grab)save();petF=grab=lastS=null}
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,e=>{pt.delete(e.pointerId);if(document.body.classList.contains('clean')&&down&&down.m<8&&n=='pointerup')document.body.classList.remove('clean');end();down=null});
const zoom=k=>{C.zT=clamp(C.zT*k,.26,1.25)};cv.addEventListener('wheel',e=>{e.preventDefault();zoom(exp(e.deltaY*.0011))},{passive:false});
cv.addEventListener('keydown',e=>{const k=e.key;if(k=='ArrowLeft')C.yawT-=.15;else if(k=='ArrowRight')C.yawT+=.15;else if(k=='+'||k=='=')zoom(.85);else if(k=='-')zoom(1.18);else if(k=='Escape')document.body.classList.remove('clean')});

/* ---------- แผงควบคุม ---------- */
const st={mood:'ฟ้าใส',night:false,flow:1};let kind='clown',slow=false;const KEY='dmac-reef-1';
function save(){try{localStorage.setItem(KEY,JSON.stringify({v:4,...st,fish:fish.map(f=>[f.k,...f.c,f.name]),items:items.map(o=>[o.t,...o.p.toArray().map(x=>+x.toFixed(3)),...o.n.toArray().map(x=>+x.toFixed(3)),o.s,+o.ry.toFixed(2)])}))}catch{}}
const TIP={hand:'ลากบนตัวปลาเพื่อลูบ ลากปะการังเพื่อย้าย ลากที่ว่างเพื่อหมุนตู้',food:'แตะในน้ำเพื่อโปรยอาหาร',sand:'ลากนิ้วบนทรายเพื่อวาดรูป'};let tipT;
function tip(s,ms=5000){const t=$('tip');t.textContent=s;t.style.opacity=1;clearTimeout(tipT);tipT=setTimeout(hush,ms)}function hush(){$('tip').style.opacity=0}
function setTool(t){tool=t;document.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t==t));tip(TIP[t]);if(t!='hand'){selI=null;$('drop').hidden=true}}
document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>setTool(b.dataset.t));
const hex=c=>'#'+new T.Color(c).getHexString();
function choose(f){sel=f;kind=f.k;ui()}
function ui(){const K=KIND[kind],g=fish.filter(f=>f.k==kind);if(!sel||sel.k!=kind)sel=g[0]||null;
  document.querySelectorAll('[data-k]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==kind));$('count').textContent=`${K.th} ${g.length} ตัว`;$('more').disabled=g.length>=(kind=='mini'?24:kind=='octo'?5:8);$('less').disabled=!g.length;
  $('cname').textContent=sel?`สีของน้อง${sel.name}`:'สี';const c=sel?sel.c:K.cols[0];$('ca').value=hex(c[0]);$('cb').value=hex(c[1]);
  $('sw').innerHTML=K.cols.map((q,i)=>`<button class="sw" data-c="${i}" aria-label="สีแบบที่ ${i+1}" aria-pressed="${sel&&hex(q[0])==hex(c[0])&&hex(q[1])==hex(c[1])}"><i style="background:linear-gradient(120deg,${q[0]} 58%,${q[1]} 58%)"></i></button>`).join('');
  document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m==st.mood));$('night').setAttribute('aria-pressed',st.night);$('follow').setAttribute('aria-pressed',C.follow)}
function paint(f,a,b){f.c=[a,b];f.u.uA.value.set(a);f.u.uB.value.set(b);if(f.tn){const u=f.tn.material.userData.u;u.uC0.value.set(a);u.uC1.value.set(b)}}
$('sw').onclick=e=>{const b=e.target.closest('[data-c]');if(!b||!sel)return;paint(sel,...KIND[kind].cols[b.dataset.c]);if(kind=='mini')fish.filter(f=>f.k=='mini').forEach(f=>paint(f,...sel.c));heart(sel.p);ui();save()};
$('ca').oninput=$('cb').oninput=()=>{if(sel){paint(sel,$('ca').value,$('cb').value);save()}};
$('all').onclick=()=>{if(sel){fish.filter(f=>f.k==kind).forEach(f=>paint(f,...sel.c));ui();save()}};
$('more').onclick=()=>{const f=addFish(kind,kind=='mini'&&sel?{c:sel.c}:{});applyQ();sel=f;heart(f.p);ui();save()};$('less').onclick=()=>{const g=fish.filter(f=>f.k==kind);if(g.length)delFish(g.at(-1));ui();save()};
$('kinds').innerHTML=Object.entries(KIND).map(([k,K])=>`<button data-k="${k}"><canvas width="108" height="84"></canvas>${K.th}</button>`).join('');$('kinds').onclick=e=>{const b=e.target.closest('[data-k]');if(b){kind=b.dataset.k;sel=null;ui()}};
$('moods').innerHTML=Object.entries(MOODS).map(([k,m])=>`<button data-m="${k}" style="flex-basis:46%;border:3px solid ${m[0]}">${k}</button>`).join('');$('moods').onclick=e=>{const b=e.target.closest('[data-m]');if(b){st.mood=b.dataset.m;mood();ui();save()}};
$('items').innerHTML=Object.entries(ITEM).map(([k,i])=>`<button data-i="${k}" style="flex-basis:46%">${i.th}</button>`).join('');
$('items').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;if(items.length>=52){tip('ตู้เต็มแล้ว เก็บบางชิ้นออกก่อนนะ');return}let q;for(let i=0;i<30;i++){const x=mix(-2.4,2.4,random()),z=mix(1.3,2.7,random());q=V(x,sandY(x,z),z);if(rock(x,.2,z)>.5&&items.every(o=>o.p.distanceTo(q)>.9))break}seed=1+(random()*1e6|0);const o=addItem(b.dataset.i,q,V(0,1,0),.85);selI=o;$('drop').hidden=false;setTool('hand');applyQ();tip('ลากไปวางตรงที่ชอบได้เลย');save()};
$('drop').onclick=()=>{const i=items.indexOf(selI);if(i>=0){S.remove(selI.g);selI.g.traverse(o=>{const j=furs.indexOf(o);if(j>=0)furs.splice(j,1)});items.splice(i,1);save()}selI=null;$('drop').hidden=true};
$('night').onclick=()=>{st.night=!st.night;ui();save();if(st.night)tip('ปิดไฟแล้ว น้อง ๆ เรืองแสงกันใหญ่เลย')};$('flow').oninput=e=>{st.flow=U.uFlow.value=+e.target.value;save()};
const panel=o=>{$('panel').hidden=!o;$('open').setAttribute('aria-pressed',o);$('title').style.opacity=o&&W<=700?0:1;view()};$('open').onclick=()=>panel($('panel').hidden);$('x').onclick=()=>panel(false);
$('home').onclick=()=>{C.follow=false;C.yawT=-.12;C.pitT=.07;C.zT=1;ui()};$('follow').onclick=()=>{C.follow=!C.follow;C.zT=C.follow?.36:1;ui()};$('slow').onclick=e=>{slow=!slow;e.target.setAttribute('aria-pressed',slow)};
$('clean').onclick=()=>{panel(false);selI=null;$('drop').hidden=true;tip('แตะจอหนึ่งครั้งเพื่อเรียกปุ่มกลับมา',2000);setTimeout(()=>document.body.classList.add('clean'),1600)};$('smooth').onclick=smoothSand;
let sure=0;$('reset').onclick=()=>{if(!sure){$('reset').textContent='แตะซ้ำเพื่อล้าง';sure=setTimeout(()=>{sure=0;$('reset').textContent='เริ่มใหม่'},3500);return}try{localStorage.removeItem(KEY)}catch{}location.reload()};
function thumbs(){ // ถ่ายรูปปลาจริงใส่ปุ่ม
  const s=new T.Scene();s.add(new T.HemisphereLight('#fff','#e8c9d8',1.5));const l=new T.DirectionalLight('#fff',1.5);l.position.set(-2,4,4);s.add(l);const c=new T.PerspectiveCamera(26,108/84,.1,20),t=new T.WebGLRenderTarget(216,168,{samples:4,colorSpace:T.SRGBColorSpace}),b=new Uint8Array(216*168*4);t.texture.colorSpace=T.SRGBColorSpace;
  for(const k in KIND){const m=fishMat(k,...KIND[k].cols[0]),g=new T.Group();m.blending=T.NormalBlending;const a=new T.Mesh(shells(KIND[k].g),m);a.frustumCulled=false;g.add(a,face(k).G);if(k=='jelly')g.add(tents(KIND[k].cols[0]));g.rotation.y=.75;g.position.y=k=='octo'?-.42:k=='jelly'?.3:0;s.add(g);c.position.set(0,.12,3.5);c.lookAt(0,0,0);R.setRenderTarget(t);R.setClearColor(0,0);R.clear();R.render(s,c);R.readRenderTargetPixels(t,0,0,216,168,b);R.setRenderTarget(null);s.remove(g);
    const o=document.createElement('canvas');o.width=216;o.height=168;const x=o.getContext('2d'),d=x.createImageData(216,168);for(let y=0;y<168;y++)d.data.set(b.subarray((167-y)*864,(168-y)*864),y*864);x.putImageData(d,0,0);const q=document.querySelector(`[data-k=${k}] canvas`).getContext('2d');q.imageSmoothingQuality='high';q.drawImage(o,0,0,108,84)}}

/* ---------- ความลื่น: ถ้าเครื่องช้า ลดความละเอียดและชั้นขนเอง ---------- */
const phone=matchMedia('(pointer:coarse)').matches,LV=phone?[[1.75,11],[1.5,9],[1.1,8],[1,6],[.8,5]]:[[2,16],[1.5,11],[1.1,9],[1,6],[.8,5]],Q={pr:LV[0][0],n:LV[0][1],lv:0};let fr=0,ft=0;
function applyQ(){U.uN.value=Q.n;for(const m of furs)m.geometry.instanceCount=Q.n}
function level(k){k=clamp(k,0,LV.length-1);if(k==Q.lv)return;if(k>2&&Q.lv<3){sun.shadow.mapSize.set(768,768);sun.shadow.map?.dispose();sun.shadow.map=null}Q.lv=k;[Q.pr,Q.n]=LV[k];applyQ();size()}
function bench(){const g=R.getContext(),p=new Uint8Array(4),go=()=>{draw3();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,p)};go();for(let i=0;i<4&&Q.lv<4;i++){go();const t=performance.now();go();go();const d=(performance.now()-t)/2;if(d<24)break;level(Q.lv+(d>150?3:d>70?2:1))}}
function tune(dt){fr++;ft+=dt;if(fr<45&&ft<1.2)return;const a=ft/fr;fr=ft=0;if(a>1/38)level(Q.lv+(a>1/15?2:1))}
let last=0,run=true,odd=0;
function label(){const w=$('who');if(!sel||(!petF&&!C.follow)){w.style.opacity=0;return}tmp.copy(sel.p).add(V(0,sel.s*.85+(sel.k=='octo'?.55:0),0)).project(cam);w.textContent='น้อง'+sel.name;w.style.opacity=1;w.style.transform=`translate(${(tmp.x+1)/2*W}px,${(1-tmp.y)/2*H}px) translate(-50%,-100%)`}
function loop(t){if(!run)return;requestAnimationFrame(loop);const raw=(t-last)/1000;last=t;if(raw>0&&raw<.5)tune(raw);step(min(raw,.05)*(slow?.3:1));label();sun.shadow.needsUpdate=!(odd=(odd+1)%(Q.lv>2?3:2));draw3()}

/* ---------- เริ่ม ---------- */
function start(){
  for(const k in KIND)buildKind(k);makeWater();makeSand();makeRock();makeHalo();
  let d=null;try{d=JSON.parse(localStorage.getItem(KEY))}catch{}
  if(d&&MOODS[d.mood]){st.mood=d.mood;st.night=!!d.night;st.flow=+d.flow;U.uFlow.value=st.flow;$('flow').value=st.flow}
  const dn=(t,x,z,s)=>{const h=hit(V(x,6,z),V(0,-1,0));if(h)LAY.push([t,h.p,h.n,s])},fr=(t,x,y,s)=>{const h=hit(V(x,y,6),V(0,0,-1));if(h?.rock)LAY.push([t,h.p,h.n,s])},LAY=[];
  dn('anem',1.05,.1,1.0);dn('tree',-1.75,-.05,.95);dn('ball',-.35,.12,.85);dn('tube',2.15,.35,.8);dn('brain',-2.35,.62,.85);dn('grass',-3.05,-.4,1);dn('grass',3.1,-.6,1.05);dn('tree',2.75,.75,.8);dn('anem',-1.35,1.55,.72);dn('ball',2.1,1.45,.75);dn('tube',-2.95,1.25,.7);dn('brain',.2,-.75,.9);dn('grass',.55,-1.75,.9);fr('ball',-1.05,1.75,.55);fr('tube',1.2,2.0,.5);
  const old=LAY.length;
  // แนวปะการังชุดใหญ่: บนคาน บนขา รอบฐาน และด้านหลัง
  dn('rose',-1.12,.12,.8);dn('stag',.32,.05,.62);dn('stag',-2.2,.12,.5);dn('rose',1.78,.22,.62);
  fr('rose',-1.75,3.0,.45);fr('ball',.1,3.38,.42);fr('rose',1.05,1.35,.55);fr('tube',-1.2,.95,.45);fr('anem',-1.1,2.5,.36);fr('stag',1.65,.62,.55);fr('rose',2.35,.3,.5);fr('ball',1.0,2.72,.36);
  dn('stag',-2.15,1.75,.85);dn('rose',1.35,1.6,.85);dn('anem',2.65,2.15,.62);dn('brain',1.75,2.5,.55);dn('rose',-2.75,2.35,.75);dn('ball',-1.75,2.55,.55);dn('stag',-.72,-.95,1);
  dn('tree',-.25,-1.75,1.15);dn('stag',3.5,1.3,1);dn('rose',3.75,.2,1);dn('anem',-3.75,.55,.8);dn('stag',-3.7,1.75,.8);dn('tree',-3.85,-.8,1.2);dn('grass',1.7,-1.9,1.1);dn('grass',-1.8,-2,1.15);dn('tube',4.2,1.9,.8);dn('ball',-4.4,1.3,.8);
  // รุ่น 7 จัดให้โปร่งขึ้น: ตัดชิ้นที่แน่นออกจากชุดเริ่มต้น และจากตู้เดิมเฉพาะชิ้นที่ยังไม่เคยถูกย้าย
  const CUT=[10,11,13,14,16,17,18,20,22,24,25,26,28,29,31,32,33,34,40,42,43].map(i=>LAY[i]),NEW=LAY.filter(l=>!CUT.includes(l)),thin=d&&!(d.v>3);
  if(thin&&d.items)d.items=d.items.filter(i=>!CUT.some(l=>l&&l[0]==i[0]&&hypot(l[1].x-i[1],l[1].y-i[2],l[1].z-i[3])<.06));
  if(thin&&d.fish)for(const[k,n]of Object.entries({clown:3,puff:2,butter:3,tang:2,mini:9,jelly:5}))if(d.fish.filter(f=>f[0]==k).length==n){let c=0;d.fish=d.fish.filter(f=>f[0]!=k||c++<KIND[k].n)}
  if(d?.items){for(const i of d.items)if(ITEM[i[0]])addItem(i[0],V(i[1],i[2],i[3]),V(i[4],i[5],i[6]),i[7],i[8]);if(!d.v)for(const l of LAY.slice(old))if(NEW.includes(l)&&items.every(o=>o.p.distanceTo(l[1])>.45))addItem(...l)}
  else for(const l of NEW)addItem(...l);
  farReef();
  if(d?.fish?.length){for(const f of d.fish)if(KIND[f[0]]){const o=addFish(f[0],{c:[f[1],f[2]]});o.name=f[3]||o.name}if(!(d.v>2))for(let i=0;i<KIND.jelly.n;i++)addFish('jelly')}
  else for(const k in KIND)for(let i=0;i<KIND[k].n;i++)addFish(k);
  applyQ();mood();ui();size();addEventListener('resize',size);thumbs();U.uN.value=Q.n;
  for(let i=0;i<120;i++)step(1/30);C.yaw=C.yawT;place();sun.shadow.needsUpdate=true;bench();sun.shadow.needsUpdate=true;draw3();
  $('load').style.opacity=0;setTimeout(()=>$('load')?.remove(),700);tip(TIP.hand,7000);requestAnimationFrame(t=>{last=t;loop(t)})}
globalThis.reef={fish,items,C,st,Q,S,cam,R,step,place,feed,stroke,choose,panel,drawSand,draw3,level,V,rock,sandY,applyQ,size,stop(){run=false},draw(){sun.shadow.needsUpdate=true;place();label();draw3()}};
setTimeout(()=>{try{start()}catch(e){console.error(e);$('load').textContent='เครื่องนี้เปิดภาพ 3 มิติไม่ได้ ลองเปิดด้วย Chrome หรือ Safari รุ่นใหม่นะ'}},30);
