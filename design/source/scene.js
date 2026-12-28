// A tiny 3D city drawn on a canvas. No library, no model files.
const mix=(a,b,t)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),x=p(a),y=p(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const isDark=()=>{const t=document.documentElement.dataset.theme;return t?t=='dark':matchMedia('(prefers-color-scheme:dark)').matches};
const hull=P=>{P=P.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const c=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),h=q=>{const r=[];for(const p of q){while(r.length>1&&c(r[r.length-2],r[r.length-1],p)<=0)r.pop();r.push(p)}r.pop();return r};return h(P).concat(h(P.slice().reverse()))};
class Scene{
 // plots: [{x,z,size,builds:[{id,x,z,w,d,h,color,pct,ok,add}]}]
 constructor(cv,plots,o={}){this.cv=cv;this.plots=plots;this.o=o;this.yaw=o.yaw??-.62;this.grow=o.intro&&!calm?0:1;this.drop=o.drop&&!calm?0:1;this.lit=o.lights&&!calm?0:1;this.bt=o.born&&!calm?0:1;this.hits=[];
  this.ro=new ResizeObserver(()=>this.draw());this.ro.observe(cv);
  let px,mv=0,on=false,v=0;
  cv.onpointerdown=e=>{px=e.clientX;mv=0;on=true;v=0;try{cv.setPointerCapture(e.pointerId)}catch{}};
  cv.onpointermove=e=>{if(!on)return;const d=e.clientX-px;px=e.clientX;mv+=Math.abs(d);v=d*.011;this.yaw-=v;this.req();if(mv>12)document.querySelector('.hintr')?.remove()};
  cv.onpointercancel=()=>on=false;
  cv.onpointerup=e=>{on=false;if(mv<7){const r=cv.getBoundingClientRect(),id=this.hit(e.clientX-r.left,e.clientY-r.top);if(id&&o.tap)o.tap(id);return}
   if(calm)return;const spin=()=>{if(on||!cv.isConnected||Math.abs(v)<.002)return;v*=.93;this.yaw-=v;this.draw();requestAnimationFrame(spin)};spin()};
  const T={grow:o.intro?o.ms||1000:0,drop:o.drop?1150:0,lit:o.lights?1900:0,bt:o.born?2300:0},max=Math.max(...Object.values(T));
  if(max&&!calm){const t0=performance.now()+(o.delay||0),run=t=>{if(!cv.isConnected||this.over)return;let more=0;for(const k in T)if(T[k]){this[k]=Math.max(0,Math.min(1,(t-t0)/T[k]));if(this[k]<1)more=1}this.draw();if(more)requestAnimationFrame(run)};requestAnimationFrame(run)}}
 // each building starts a little after the one before it
 gr(b){if(this.grow>=1)return 1;const d=(b.i||0)*.45;return 1-(1-Math.max(0,Math.min(1,(this.grow-d)/.55)))**3}
 req(){if(this.q)return;this.q=1;requestAnimationFrame(()=>{this.q=0;this.draw()})}
 end(){this.ro.disconnect();this.over=1}
 hit(x,y){let b=null;for(const h of this.hits)if(x>h.x0-8&&x<h.x1+8&&y>h.y0-8&&y<h.y1+8)b=h.id;return b}
 draw(){const{cv,plots}=this,W=cv.clientWidth,H=cv.clientHeight;if(!W)return;const D=Math.min(devicePixelRatio||1,2);if(cv.width!=Math.round(W*D)||cv.height!=Math.round(H*D)){cv.width=Math.round(W*D);cv.height=Math.round(H*D)}
  const c=cv.getContext('2d');c.setTransform(D,0,0,D,0,0);c.clearRect(0,0,W,H);const dark=isDark(),mode=this.o.mode??1;this.backdrop(c,W,H,dark,mode);
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,mh=4;for(const p of plots){x0=Math.min(x0,p.x);x1=Math.max(x1,p.x+p.size);z0=Math.min(z0,p.z);z1=Math.max(z1,p.z+p.size);for(const b of p.builds)mh=Math.max(mh,b.pct>0||this.o.ghost?b.h:3)}
  const cx=(x0+x1)/2,cz=(z0+z1)/2,R=Math.max(x1-x0,z1-z0)/2*1.3,pi=.52,sp=Math.sin(pi),cp=Math.cos(pi),top=this.o.top||0,bot=this.o.bottom||0,hh=H-top-bot;
  const s=Math.min(W*.97/(2*R),hh/(2*R*sp+mh*cp*.9)),ox=W/2,oy=top+hh-R*s*sp-2;this.hits=[];
  const ca=Math.cos(this.yaw),sa=Math.sin(this.yaw);
  const V=(x,z)=>[(x-cx)*ca-(z-cz)*sa,(x-cx)*sa+(z-cz)*ca],P=(x,y,z)=>{const v=V(x,z);return[ox+v[0]*s,oy+v[1]*s*sp-y*s*cp]};
  const poly=(q,f,st)=>{c.beginPath();q.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();if(f){c.fillStyle=f;c.fill()}if(st){c.strokeStyle=st;c.stroke()}};
  const N=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>({a,b,x:a*ca-b*sa,z:a*sa+b*ca}));
  const night=dark||mode==0,sh=(col,n)=>mix(col,n.x<0?'#ffffff':'#0c1540',n.x<0?.05-.02*n.x:.12+.2*n.x);
  const side=(n,x,y,z,w,h,d)=>n.a?[[n.a>0?x+w:x,y,z],[n.a>0?x+w:x,y,z+d],[n.a>0?x+w:x,y+h,z+d],[n.a>0?x+w:x,y+h,z]]:[[x,y,n.b>0?z+d:z],[x+w,y,n.b>0?z+d:z],[x+w,y+h,n.b>0?z+d:z],[x,y+h,n.b>0?z+d:z]];
  const box=(x,y,z,w,h,d,col,skip,win)=>{c.lineWidth=Math.max(.5,s*.035);for(const n of N){if(n.z<=.001||skip&&skip(n))continue;const f=sh(col,n),q=side(n,x,y,z,w,h,d).map(p=>P(...p));poly(q,f,mix(f,'#0c1540',.16));
    if(win&&h>.6){const L=(u,v)=>[0,1].map(i=>{const a=q[0][i]+(q[1][i]-q[0][i])*u,b=q[3][i]+(q[2][i]-q[3][i])*u;return a+(b-a)*v});poly([L(.28,.25),L(.72,.25),L(.72,.76),L(.28,.76)],win===2?'#ffe08a':mix(f,night?'#0c1540':'#ffffff',night?.42:.5))}}
   if(!skip||!skip({t:1})){const t=mix(col,'#ffffff',.24);poly([[x,z],[x+w,z],[x+w,z+d],[x,z+d]].map(p=>P(p[0],y+h,p[1])),t,mix(t,'#0c1540',.12))}};
  for(const p of plots.slice().sort((a,b)=>V(a.x+a.size/2,a.z+a.size/2)[1]-V(b.x+b.size/2,b.z+b.size/2)[1])){
   const g=dark?'#2b4a4c':mode==0?'#7d9c8a':'#9fcf8b',S=p.size;box(p.x,-.7,p.z,S,.7,S,g);
   const tp=[[p.x,p.z],[p.x+S,p.z],[p.x+S,p.z+S],[p.x,p.z+S]].map(q=>P(q[0],0,q[1]));c.save();poly(tp);c.clip();
   const rd=dark?'#3c4668':'#e9edf5';if(p.grid>1)for(let i=1;i<p.grid;i++){const k=S/p.grid*i;for(const q of[[p.x+k-.55,p.z,1.1,S],[p.x,p.z+k-.55,S,1.1]])poly([[q[0],q[1]],[q[0]+q[2],q[1]],[q[0]+q[2],q[1]+q[3]],[q[0],q[1]+q[3]]].map(t=>P(t[0],0,t[1])),rd)}
   for(const b of p.builds){const n=b.w*b.d*b.h*b.pct/100*this.gr(b),ht=Math.ceil(n/(b.w*b.d));const sl=1-(1-Math.min(1,this.bt/.22))**3,sx=b.x+b.w/2,sz=b.z+b.d/2,sw=(b.w/2+.4)*sl,sd=(b.d/2+.4)*sl;poly([[sx-sw,sz-sd],[sx+sw,sz-sd],[sx+sw,sz+sd],[sx-sw,sz+sd]].map(t=>P(t[0],0,t[1])),dark?'#4a5578':'#d5dbe8');
    if(ht){const k=[[b.x,b.z],[b.x+b.w,b.z],[b.x+b.w,b.z+b.d],[b.x,b.z+b.d]].map(t=>P(t[0],0,t[1]));poly(hull(k.concat(k.map(q=>[q[0]+ht*s*.55,q[1]-ht*s*.1]))),'rgba(12,21,64,.2)')}}
   c.restore();
   const it=[];for(const b of p.builds)it.push({z:V(b.x+b.w/2,b.z+b.d/2)[1],b});for(const t of p.trees||[])it.push({z:V(t[0],t[1])[1],t});it.sort((a,b)=>a.z-b.z);
   for(const e of it){if(e.t){const[x,z,k]=e.t;box(x-.12,0,z-.12,.24,.5,.24,'#7a5a45');box(x-.45,.5,z-.45,.9,.9*k,.9,dark?'#2f7a62':mode==2?'#d98a2b':'#3f9a62');continue}this.build(c,e.b,{P,V,N,box,s,poly,night,ox})}}
 }
 build(c,b,{P,V,N,box,s,poly,night}){const{w,d,h}=b,A=w*d,n=A*h*b.pct/100*this.gr(b),full=Math.floor(n+1e-6),fr=n-full,old=b.add?A*h*b.add/100:0;
  // ghost of the finished building
  if(b.pct<100){c.save();c.setLineDash([4,4]);c.lineWidth=1.2;const up=Math.max(0,Math.min(1,(this.bt-.3)/.4)),gh=(this.o.ghost?h:Math.min(h,b.pct>0?h:1.2))*(1-(1-up)**2);c.strokeStyle=night?'rgba(255,255,255,.5)':'rgba(16,32,63,.42)';const C=[[b.x,b.z],[b.x+w,b.z],[b.x+w,b.z+d],[b.x,b.z+d]];if((b.pct>0||this.o.ghost)&&gh>.02){poly(C.map(q=>P(q[0],gh,q[1])),0,c.strokeStyle);c.beginPath();for(const q of C){const a=P(q[0],0,q[1]),e=P(q[0],gh,q[1]);c.moveTo(...a);c.lineTo(...e)}c.stroke()}c.restore()}
  const has=(i,j,k)=>i>=0&&j>=0&&i<w&&j<d&&k>=0&&k*A+j*w+i<full;const cells=[];for(let j=0;j<d;j++)for(let i=0;i<w;i++)cells.push([i,j,V(b.x+i+.5,b.z+j+.5)[1]]);cells.sort((a,e)=>a[2]-e[2]);
  const cnt=Math.max(1,Math.ceil(n)-Math.floor(old)),bounce=t=>t<.55?1-(t/.55)**2:t<.8?.09*(1-((t-.675)/.125)**2):0;
  const L=Math.ceil(n/A);for(let k=0;k<L;k++)for(const[i,j]of cells){const id=k*A+j*w+i;if(id>full||id==full&&fr<.02)continue;const part=id==full,isNew=id>=Math.floor(old)&&b.add!=null,q=(id-Math.floor(old))/cnt*.5,tl=isNew?Math.max(0,Math.min(1,(this.drop-q)/.5)):1,y=isNew?bounce(tl)*7:0;if(isNew&&tl<=0)continue;const lit=b.ok&&(k+.5)/L<=this.lit*1.25?2:1;if(!part&&!isNew&&has(i+1,j,k)&&has(i-1,j,k)&&has(i,j+1,k)&&has(i,j-1,k)&&has(i,j,k+1))continue;
    const base=isNew?'#ffd24a':mix(b.color,(id*7+i*3)%5==0?'#ffffff':'#0c1540',((id*13)%7)*.018);
    const sk=part||y||isNew?null:q=>q.t?has(i,j,k+1)&&!(b.add!=null&&(k+1)*A+j*w+i>=old):has(i+q.a,j+q.b,k)&&!(b.add!=null&&id+q.a+q.b*w>=old);
    if(isNew&&tl>.5&&tl<.98){const e=(tl-.5)/.48,o=P(b.x+i+.5,k,b.z+j+.5);c.save();c.globalAlpha=(1-e)*.55;c.strokeStyle=night?'#fff':'#8a93ad';c.lineWidth=2;c.beginPath();c.ellipse(o[0],o[1],s*(.7+e*1.5),s*(.35+e*.75),0,0,7);c.stroke();c.restore()}
    box(b.x+i,k+y,b.z+j,1,part?Math.max(fr,.12):1,1,base,sk,isNew?0:lit)}
  const tp=P(b.x+w/2,Math.max(n/A,this.o.ghost?h:1),b.z+d/2),bs=P(b.x+w/2,0,b.z+d/2),r=(w+d)/2*s*.7;this.hits.push({id:b.id,x0:bs[0]-r,x1:bs[0]+r,y0:tp[1],y1:bs[1]+r*.5});
  if(this.bt<1)this.crane(c,b,P,box,s,night);
  const fl=Math.max(0,Math.min(1,(this.lit-.78)/.22));if(b.ok&&this.grow==1&&fl>0){const a=P(b.x+w/2,h,b.z+d/2),e=P(b.x+w/2,h+2.4*fl,b.z+d/2);c.strokeStyle=night?'#fff':'#16213d';c.lineWidth=Math.max(1.5,s*.1);c.beginPath();c.moveTo(...a);c.lineTo(...e);c.stroke();poly([e,[e[0]+s*1.5,e[1]+s*.45],[e[0],e[1]+s*.9]],'#ff5a3c')}}
 // a new project: a crane rises, brings the first stone and leaves
 crane(c,b,P,box,s,night){const t=this.bt,ez=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)},r=ez(t/.24)*(1-ez((t-.86)/.14)),X=b.x+b.w+1,Z=b.z-.6,u=P(X,0,Z)[1]-P(X,1,Z)[1],H=Math.min(b.h+2.5,(P(X,0,Z)[1]-(this.o.top||0)*.86)/u-.8)*r;if(r<=.01)return;
  const cx=b.x+b.w/2-X,cz=b.z+b.d/2-Z,len=Math.hypot(cx,cz),to=Math.atan2(cz,cx),a=to+(1-ez((t-.22)/.3))*2.2,tip=[X+Math.cos(a)*len,H,Z+Math.sin(a)*len],tail=[X-Math.cos(a)*1.5,H,Z-Math.sin(a)*1.5],down=ez((t-.52)/.26),y=Math.max(0,(H-1.6)*(1-down)),line=(p,q,w,col)=>{c.strokeStyle=col;c.lineWidth=Math.max(1,s*w);c.lineCap='round';c.beginPath();c.moveTo(...P(...p));c.lineTo(...P(...q));c.stroke()},ink=night?'#ffd24a':'#d98a00';
  if(t<.96){const z=1-ez((t-.8)/.16);if(t>.1&&z>.02)box((t<.8?tip[0]:b.x+b.w/2)-.5,y,(t<.8?tip[2]:b.z+b.d/2)-.5,1,Math.min(1,r*1.2)*(t<.8?1:z),1,'#ffd24a');if(t<.8)line(tip,[tip[0],y+1,tip[2]],.05,night?'#fff':'#55607d')}
  line([X,0,Z],[X,H+.8*r,Z],.26,ink);line(tail,tip,.2,ink);line([X,H+.8*r,Z],tip,.06,ink);line([X,H+.8*r,Z],tail,.06,ink)}
 backdrop(c,W,H,dark,mode){const t=this.o.top||0;c.globalAlpha=1;if(dark){for(let i=0;i<26;i++){c.fillStyle=`rgba(255,255,255,${.25+(i%4)*.15})`;c.fillRect((i*97)%W,(i*53)%(H*.6),1.6,1.6)}}
  const sx=W*.8,sy=t*.72+34;c.fillStyle=dark||mode==0?'#f6e9d2':mode==2?'#fff3c4':'#fff7d6';c.beginPath();c.arc(sx,sy,mode==2?30:21,0,7);c.fill();
  c.fillStyle=dark?'rgba(255,255,255,.07)':mode==0?'rgba(255,255,255,.22)':'rgba(255,255,255,.62)';const cl=(x,y,k)=>{c.beginPath();c.roundRect(x,y,70*k,15*k,8*k);c.roundRect(x+16*k,y-11*k,34*k,24*k,12*k);c.fill()};cl(W*.06,t+34,1);cl(W*.7,t+66,.8);cl(W*.36,t+6,.6)}
}
