const T=THREE, R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
document.body.prepend(R.domElement);
R.outputEncoding=T.sRGBEncoding; R.toneMapping=T.ACESFilmicToneMapping;
R.shadowMap.enabled=true; R.shadowMap.type=T.PCFSoftShadowMap;
const S=new T.Scene(); S.background=new T.Color(0x07080d); S.fog=new T.Fog(0x07080d,12,32);
const C=new T.PerspectiveCamera(42,1,.1,100);
let hd=true;
function size(){R.setPixelRatio(hd?Math.min(devicePixelRatio,2.5):1);R.setSize(innerWidth,innerHeight);C.aspect=innerWidth/innerHeight;C.updateProjectionMatrix()}
addEventListener('resize',size);size();
document.getElementById('q').onclick=e=>{hd=!hd;e.target.textContent=hd?'HD':'MOYEN';size()};
S.add(new T.HemisphereLight(0x8899bb,0x221814,.55));
const L=new T.DirectionalLight(0xffe2bd,1.6);L.position.set(4,9,6);L.castShadow=true;
L.shadow.mapSize.set(2048,2048);Object.assign(L.shadow.camera,{left:-8,right:8,top:8,bottom:-8});S.add(L);
const rim=new T.PointLight(0xff3b20,1.5,25);rim.position.set(0,4,-7);S.add(rim);
function M(g,c,r=.6,m=.05){const o=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:r,metalness:m}));o.castShadow=o.receiveShadow=true;return o}
const fl=M(new T.CylinderGeometry(7,7,.3,96),0x3a3d45,.35,.4);fl.position.y=-.15;S.add(fl);
for(let i=0;i<12;i++){const p=M(new T.BoxGeometry(.6,5,.6),0x1c1e26),a=i/12*Math.PI*2;p.position.set(Math.cos(a)*9,2.5,Math.sin(a)*9);S.add(p)}
function limb(r,l,c){const o=M(new T.CapsuleGeometry(r,l,6,16),c);o.position.y=-l/2;return o}
function joint(p,x,y,z=0){const g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
function build(skin,cloth){
  const root=new T.Group(),body=joint(root,0,1);
  const t=M(new T.CapsuleGeometry(.2,.42,8,20),skin);t.position.y=.38;t.scale.z=.7;body.add(t);
  const hip=M(new T.CapsuleGeometry(.19,.1,6,16),cloth);hip.position.y=.02;body.add(hip);
  const h=M(new T.SphereGeometry(.145,32,24),skin);h.position.y=.92;h.scale.y=1.15;body.add(h);
  const hair=M(new T.SphereGeometry(.152,32,16,0,7,0,1.25),0x0b0909,.9);hair.position.y=.95;body.add(hair);
  function arm(s){const a=joint(body,0,.62,s*.29);a.add(limb(.075,.3,skin));
    const e=joint(a,0,-.33);e.add(limb(.065,.28,skin));
    const g=M(new T.SphereGeometry(.105,20,16),cloth,.3);g.position.y=-.36;e.add(g);return[a,e]}
  function leg(s){const a=joint(body,0,0,s*.13);a.add(limb(.1,.4,cloth));
    const e=joint(a,0,-.46);e.add(limb(.08,.38,skin));
    const f=M(new T.BoxGeometry(.25,.09,.12),0x111111);f.position.set(.07,-.47,0);e.add(f);return[a,e]}
  S.add(root);return{root,body,la:arm(-1),ra:arm(1),ll:leg(-1),rl:leg(1)}
}
const MOV={lp:{d:6,t:.32,r:1.25,h:'haut'},rp:{d:10,t:.42,r:1.3,h:'haut'},lk:{d:9,t:.5,r:1.5,h:'bas'},rk:{d:15,t:.62,r:1.55,h:'moyen'}};
const F=[build(0x8d5524,0xc1121f),build(0xc68642,0x1d4ed8)];
const K={},sparks=[];
document.querySelectorAll('[data-k]').forEach(b=>{
  const k=b.dataset.k,off=()=>{K[k]=false;b.classList.remove('on')};
  b.addEventListener('pointerdown',e=>{b.setPointerCapture(e.pointerId);K[k]=true;b.classList.add('on');if(MOV[k])attack(F[0],k)});
  b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off)});
let time,over,wins=[0,0],ang=0,dist=2.6,cx=0,cz=0,think=0,ai=0;
const msg=document.getElementById('msg');
function say(s,ms){msg.textContent=s;clearTimeout(say.i);if(ms)say.i=setTimeout(()=>msg.textContent='',ms)}
function reset(){time=60;over=false;dist=2.6;cx=cz=0;
  F.forEach(f=>Object.assign(f,{hp:100,a:null,p:0,stun:0,guard:false,combo:0}));say('COMBAT !',1200)}
function attack(f,k){if(over||f.stun>0||f.guard)return;
  if(f.a){if(f.p>.55&&f.combo<2)f.next=k;return}
  f.a=k;f.p=0;f.hit=false;f.next=null}
function end(w){over=true;if(w>=0)wins[w]++;
  const fin=w>=0&&wins[w]>=2;
  say(w<0?'ÉGALITÉ':fin?(w?'DÉFAITE':'VICTOIRE !'):'K.O.');
  setTimeout(()=>{if(fin)wins=[0,0];reset()},3200)}
function spark(p){for(let i=0;i<14;i++){const s=new T.Mesh(new T.SphereGeometry(.035,6,4),new T.MeshBasicMaterial({color:0xffb020}));
  s.position.copy(p);s.v=new T.Vector3(Math.random()-.5,Math.random(),Math.random()-.5).multiplyScalar(5);s.l=.4;S.add(s);sparks.push(s)}}
function step(f,i,dt){
  const o=F[1-i];f.stun=Math.max(0,f.stun-dt);
  if(f.a){const m=MOV[f.a];f.p+=dt/m.t;
    if(!f.hit&&f.p>=.5){f.hit=true;
      if(dist<m.r&&!over){const blocked=o.guard&&m.h!='bas';
        o.hp=Math.max(0,o.hp-(blocked?m.d*.15:m.d));
        if(!blocked){o.stun=.28;o.a=null}
        dist+=.18;spark(o.body.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,m.h=='bas'?-.5:.7,0)));
        if(navigator.vibrate)navigator.vibrate(blocked?15:40)}}
    if(f.p>=1){const n=f.next;f.a=null;f.combo=n?f.combo+1:0;if(n){attack(f,n)}}
  }
  const b=f.body,s=f.a?Math.sin(Math.min(f.p,1)*Math.PI):0;
  const P={la:[.75,1.9],ra:[.55,2.1],ll:[.35,-.55],rl:[-.3,-.45]};
  if(f.guard){P.la=[1.15,2.2];P.ra=[1.1,2.25]}
  const mix=(k,u,v)=>{P[k]=[P[k][0]+(u-P[k][0])*s,P[k][1]+(v-P[k][1])*s]};
  if(f.a=='lp')mix('la',1.6,.05);if(f.a=='rp')mix('ra',1.6,.05);
  if(f.a=='lk')mix('ll',.95,-.05);if(f.a=='rk')mix('rl',1.75,-.05);
  for(const k in P){f[k][0].rotation.z=P[k][0];f[k][1].rotation.z=P[k][1]}
  b.rotation.z=(f.stun>0?.3:0)+(f.a=='rk'?s*.45:0);
  b.position.y=.93+Math.sin(performance.now()/350+i*2)*.015;
  if(over&&f.hp<=0){b.rotation.z=1.45;b.position.y=.3}
}
function bot(dt){const f=F[1];ai=0;think-=dt;
  if(think<=0){think=.35+Math.random()*.5;f.plan=Math.random();
    if(dist<1.5&&f.plan<.65)attack(f,Object.keys(MOV)[Math.random()*4|0])}
  f.guard=!f.a&&f.plan>.82&&dist<1.8;
  if(!f.a&&f.stun<=0&&dist>1.3)ai=-1.5*dt}
let last=performance.now();
function loop(now){requestAnimationFrame(loop);
  const dt=Math.min((now-last)/1000,.05);last=now;
  if(!over){
    const me=F[0];me.guard=!!K.guard&&!me.a;
    if(me.stun<=0&&!me.a&&!me.guard){
      if(K.right)dist-=2.2*dt;if(K.left)dist+=2.2*dt;
      if(K.up)ang+=1.3*dt;if(K.down)ang-=1.3*dt}
    bot(dt);dist=Math.min(5.5,Math.max(.85,dist+ai));
    time-=dt;
    if(F[0].hp<=0||F[1].hp<=0)end(F[0].hp<=0?(F[1].hp<=0?-1:1):0);
    else if(time<=0)end(F[0].hp==F[1].hp?-1:F[0].hp>F[1].hp?0:1)}
  F.forEach((f,i)=>step(f,i,dt));
  const dx=Math.cos(ang),dz=-Math.sin(ang);
  F[0].root.position.set(cx-dx*dist/2,0,cz-dz*dist/2);F[0].root.rotation.y=ang;
  F[1].root.position.set(cx+dx*dist/2,0,cz+dz*dist/2);F[1].root.rotation.y=ang+Math.PI;
  const d=3.6+dist*.75;C.position.set(cx+Math.sin(ang)*d,1.75,cz+Math.cos(ang)*d);C.lookAt(cx,1.1,cz);
  for(let i=sparks.length;i--;){const p=sparks[i];p.l-=dt;p.v.y-=12*dt;p.position.addScaledVector(p.v,dt);
    if(p.l<=0){S.remove(p);p.geometry.dispose();p.material.dispose();sparks.splice(i,1)}}
  F.forEach((f,i)=>document.querySelector('#b'+i+' i').style.width=f.hp+'%');
  document.getElementById('time').textContent=Math.max(0,Math.ceil(time));
  document.getElementById('score').textContent='TOI '+wins[0]+' - '+wins[1]+' ORDI';
  R.render(S,C)}
reset();requestAnimationFrame(loop);
