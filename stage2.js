// Arena di atas kota. Semua koordinat pemain memakai scene utama.
(() => {
'use strict';
const E=window.CityEngine,T=window.THREE,$=id=>document.getElementById(id);
const root=$('kb-app-root'), now=()=>E.roomNow(), Y=19, TAU=2*Math.PI;
const modes={
 car:['🏎️','Balap Mobil','Satu putaran • 12 gerbang','Gas W, rem S, belok A/D. Lompat untuk turbo.',110],
 parkour:['🏃','Parkour Atap','8 lompatan • checkpoint','Lari ke depan dan lompat dari tepi pijakan.',100],
 soccer:['⚽','Sepak Bola','Tim biru vs merah • 90 detik','Dekati bola lalu tekan Lompat untuk menendang.',90],
 penalty:['🥅','Adu Penalti','5 tendangan • kiper bergerak','Geser bidikan kiri atau kanan, lalu tekan Lompat.',70],
 'festival-tap':['⭐','Buru Bintang','12 bintang • 45 detik','Berlari melewati bintang emas.',45],
 'festival-quiz':['🔢','Kuis Gerbang','5 soal hitung','Masuki gerbang jawaban yang benar.',75],
 'festival-memory':['🎨','Ingat Urutan','4 warna','Ingat urutannya lalu injak ubin sesuai urutan.',70]
};
const hues=['#38bdf8','#fb7185','#facc15','#a78bfa'];
const tags=['Biru','Merah','Kuning','Ungu'];
const panel=document.createElement('section'),hud=document.createElement('div');
panel.className='kb-s2-modal';panel.hidden=true;
panel.innerHTML='<div class="kb-s2-card"><header class="kb-s2-header"><div><div class="kb-s2-eyebrow">KOTA BLOK • ARENA 3D</div><h2>Aktivitas</h2><p id="city-info"></p></div><button class="kb-s2-close" aria-label="Tutup">✕</button></header><div id="city-grid"></div><div id="city-emotes"></div><div id="city-results" class="kb-s2-status"></div></div>';
hud.id='city-hud';hud.hidden=true;
hud.innerHTML='<b id="city-title"></b><span id="city-tip"></span><small id="city-score"></small><button>Keluar</button>';
root.append(panel,hud);
let bridge=null,offs=[],run=null,board={},latest='',lastEmote=0;
const uid=()=>bridge?.playerId||'solo', name=()=>bridge?.playerName||'Saya';
const send=(key,data)=>bridge?.connected?bridge.publishFeature('city-'+key,data):Promise.resolve(!bridge);
const clamp=(v,m)=>Math.min(m,Math.max(-m,v));
const clean=t=>String(t||'Pemain').slice(0,16);
function button(id,label,fn){
 const b=document.createElement('button'); b.textContent=label;b.onclick=fn;$(id).appendChild(b);return b;
}
for(const [key,[icon,title,desc]] of Object.entries(modes)){
 const b=button('city-grid',icon+' '+title,()=>start(key));
 const sub=document.createElement('small');sub.textContent=desc;b.appendChild(sub);
}
for(const emoji of ['👋','😀','👏','💃','🙌','❤️','👍','😮'])button('city-emotes',emoji,()=>{
 panel.hidden=true;E.showToast(emoji+' '+name());send('emote',{emoji,name:name()});
});
function open(){
 E.quietControls?.();
 panel.hidden=false;
 $('city-info').textContent=bridge?.connected?'Pemain slot 1 memulai untuk semua teman yang sudah masuk kota.':'Latihan solo • Masuk ruang online untuk bermain bersama.';
 showScores();
}
$('kb-stage2-open').onclick=open;
panel.querySelector('button').onclick=()=>panel.hidden=true;
hud.querySelector('button').onclick=()=>leave(false);
function showScores(){
 const list=Object.values(board).map(p=>p.data).filter(d=>d?.id===latest);
 list.sort((a,b)=>b.score-a.score||a.time-b.time);
 const text=list.map(d=>clean(d.name)+' '+d.score+(d.done?' ✓ '+Number(d.time).toFixed(1)+' dtk':'')).join('  •  ');
 $('city-score').textContent=list.length>4?list.slice(0,3).map(d=>clean(d.name)+' '+d.score).join(' • '):text;
 $('city-results').textContent=text||'Pilih arena untuk mulai. Gunakan joystick atau tombol arah.';
}
function start(mode){
 if(!E.ready||run){$('city-info').textContent='Keluar dari Studio atau balap cincin dahulu.';return}
 if(bridge && (!bridge.connected||bridge.slot!=='slot1')){
   $('city-info').textContent='Tunggu pemain slot 1 memulai aktivitas.';return;
 }
 const roster=bridge?[uid(),...Object.keys(E.client.lastPlayers).filter(k=>k!==uid()).sort()].slice(0,bridge.maxPlayers||4):[uid()];
 const data={mode,roster,id:now().toString(36)+'-'+Math.random().toString(36).slice(2,8),at:now()+4500};
 enter(data);
 if(bridge)send('session',data).then(ok=>{if(!ok&&run?.id===data.id){leave(false);E.showToast('Gagal memulai. Periksa Rules features.')}});
}
function detach(){
 if(run)leave(false);
 offs.forEach(fn=>fn());offs=[];bridge=null;board={};latest='';
}
window.addEventListener('kb:stage2-room-disconnected',detach);
window.addEventListener('kb:stage2-room-connected',ev=>{
 detach();bridge=ev.detail.bridge;
 const watch=(key,fn)=>offs.push(bridge.watchFeature('city-'+key,fn));
 watch('session',records=>{
   for(const [id,packet] of Object.entries(records)){
     const d=packet?.data;
     if(!d||typeof d.id!=="string"||d.id.length<6||!Object.hasOwn(modes,d.mode)||!Array.isArray(d.roster)||d.roster.length>(bridge.maxPlayers||4)||!d.roster.includes(uid())||d.roster[0]!==id||id===uid()||latest===d.id||!Number.isFinite(d.at)||Math.abs(now()-d.at)>6000)continue;
     if(E.ready&&!run)enter(d);
   }
 });
 watch('scores',records=>{board=records;showScores()});
 watch('emote',records=>{
   for(const [id,p] of Object.entries(records))if(id!==uid()&&p.updatedAt>lastEmote&&now()-p.updatedAt<3500){
     lastEmote=p.updatedAt;E.showToast(clean(p.data.name)+' '+String(p.data.emoji).slice(0,5));
   }
 });
 watch('stop',records=>{
   if(run?.mode==='soccer'&&run.index&&records[run.roster[0]]?.data?.id===run.id){
     leave(false);E.showToast('Pertandingan dihentikan pemain 1.');
   }
 });
 watch('ball',records=>{
   if(run?.mode!=='soccer'||!run.index)return;
   const d=records[run.roster[0]]?.data;
   if(d?.id===run.id&&[d.x,d.z,d.blue,d.red].every(Number.isFinite)){
     run.ball.position.set(clamp(d.x,12),Y+.5,clamp(d.z,17));run.goals=[d.blue,d.red];
   }
 });
 watch('kick',records=>{
   if(run?.mode!=='soccer'||run.index)return;
   for(const [id,p] of Object.entries(records)){
     const d=p.data,i=run.roster.indexOf(id);
     if(i<1||d?.id!==run.id||now()-p.updatedAt>1000||run.kicks[id]===d.n)continue;
     run.kicks[id]=d.n;strike(E.remotePlayers.get(id)?.target,i);
   }
 });
});
function mesh(geometry,color,x,y,z){
 const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.67}));
 m.position.set(x,Y+y,z);run.group.add(m);return m;
}
function box(x,y,z,w,h,d,c){return mesh(new T.BoxGeometry(w,h,d),c,x,y,z)}
function label(text,x,y,z){
 const c=document.createElement('canvas');c.width=256;c.height=100;
 const ctx=c.getContext('2d');ctx.fillStyle='#102342';ctx.fillRect(0,0,256,100);
 ctx.fillStyle='white';ctx.font='bold 66px sans-serif';ctx.textAlign='center';ctx.fillText(text,128,74);
 const obj=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c)}));
 obj.position.set(x,Y+y,z);obj.scale.set(3.8,1.5,1);run.group.add(obj);return obj;
}
function dispose(group){
 group.parent?.remove(group);group.traverse(m=>{
   if(m.isInstancedMesh)m.dispose?.();
   if(!m.isSprite)m.geometry?.dispose();
   if(m.isSprite)m.material.map.dispose();
   m.material?.dispose();
 });
}
// One batch of moving blocks for the stands, spectators, flags and sparks.
function makeArenaFX(r){
 const batch=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.68,emissive:0x101622}),1200);
 batch.frustumCulled=false;
 batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
 const dummy=new T.Object3D(),color=new T.Color();
 const fans=[],pennants=[],spark=[],balloons=[];
 let n=0,previousScore=0,previousProgress=0;
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const car=r.mode==='car',roof=r.mode==='parkour';
 const put=(x,y,z,w,h,d,c,rot=0,tilt=0)=>{
   dummy.position.set(x,Y+y,z);dummy.rotation.set(0,rot,tilt);dummy.scale.set(w,h,d);dummy.updateMatrix();
   batch.setMatrixAt(n,dummy.matrix);batch.setColorAt(n++,color.set(c).convertSRGBToLinear());
 };
 r.group.add(batch);
 const teams=['#20d6c7','#ffbd2e','#ff5983','#628dff','#9b7bff','#effaff'];
 const skins=['#ffcf9f','#b97449','#e59e62','#f3bc91'];
 const count=car?12:roof?10:6;
 for(let i=0;i<count;i++){
   const a=car?TAU*(i+.5)/count:(i%2?1:-1)*Math.PI/2;
   const radius=car?30.5:roof?7.4:14.5;
   const x=radius*Math.sin(a),z=car?radius*Math.cos(a):(i>>1)*11-(roof?22:11);
   const c=Math.cos(a),s=Math.sin(a);
   put(x,-.48,z,8.8,1,2.9,'#183759',a);
   put(x-s*1.46,-.23,z-c*1.46,8.8,.25,.1,teams[i%6],a);
   put(x+s*.74,.28,z+c*.74,8.8,.56,1.34,'#346192',a);
   for(let j=0;j<8;j++){
     const offset=(j%4-1.5)*1.86,depth=j<4?-.6:.78;
     fans.push([x+offset*c+depth*s,j<4?.06:.62,z-offset*s+depth*c,a,i*8+j]);
   }
   const px=x-4*c,pz=z+4*s;
   put(px,1.85,pz,.08,3.7,.08,'#e3edff',a);
   pennants.push([px,pz,a,i]);
 }
 if(roof){
   for(const m of r.tiles){
     const {x,z,h}=m.userData;
     put(x,h-.86,z,4.45,.12,3.6,'#16355b');
     for(const side of [-1,1])put(x+side*1.82,h-.98,z,.42,.4,2.9,'#78fcff');
   }
 }else if(car){
   for(let i=-4;i<4;i++)for(let j=0;j<2;j++)put(23+i+.5,.017,.3-j*.6,1,.04,.6,(i+j)%2?'white':'#111e34');
   for(const item of r.cars){
     // Rear spoiler, back lights, racing stripe and exhaust.
     const part=(x,y,z,w,h,d,c)=>{
       const m=box(x,y,z,w,h,d,c);item.group.add(m);m.position.set(x,y,z);return m;
     };
     part(0,1.26,-1.4,1.94,.11,.45,'#17243b');
     part(0,1.77,-.15,.28,.05,1.65,'#fff5dd');
     item.jets=[];
     for(const side of [-1,1]){
       part(side*.58,1.05,-1.4,.1,.36,.1,'#17243b');
       const light=part(side*.56,.72,-1.57,.47,.17,.08,'#f93553');light.material.emissive.set('#fb0e30');
       const jet=part(side*.5,.43,-1.78,.18,.17,.58,'#6bfbff');jet.material.emissive.set('#24c8ff');item.jets.push(jet);
     }
   }
 }else{
   for(let side of [-1,1])for(let end of [-1,1]){
     put(side*11.75,1.44,end*16.7,.07,2.9,.07,'#ffffff');
     pennants.push([side*11.75,end*16.7,side>0?Math.PI:0,end+2,2.45]);
   }
   if(r.mode==='soccer'||r.mode==='penalty'){
     const ends=r.mode==='soccer'?[-1,1]:[-1];
     for(const side of ends){
       for(const x of [-6,6])put(x,.046,side*13.5,.09,.025,5,'#ecffff');
       put(0,.046,side*11,12,.025,.09,'#ecffff');
       for(let j=1;j<7;j++)put(0,j*.46,side*(r.mode==='soccer'?18:17),8,.035,.035,'#f2ffff');
     }
   }else{
     for(let i=0;i<8;i++){
       const bal=mesh(new T.IcosahedronGeometry(.65,1),teams[i%6],i%2?10.8:-10.8,3.5,Math.floor(i/2)*8-12);
       bal.scale.y=1.25;balloons.push(bal);
     }
   }
 }
 const staticCount=n;
 const lastBall=r.ball?.position.clone();
 const shadow= r.ball?mesh(new T.CircleGeometry(.49,16),'#184838',0,.055,0):null;
 if(shadow){shadow.rotation.x=-Math.PI/2;shadow.material.transparent=true;shadow.material.opacity=.46}
 const pulse=(v)=>{
   if(reduced)return;
   for(let i=0;i<22;i++){
     const a=TAU*i/22;
     spark.push({x:v.x,y:v.y-Y+.4,z:v.z,vx:Math.cos(a)*3.1,vz:Math.sin(a)*3.1,vy:3.5+i%5,life:.84,c:teams[i%6]});
   }
   if(spark.length>68)spark.splice(0,spark.length-68);
 };
 let cheers=0,acc=1;
 return function animateFX(t,dt,p){
   if(r.ball){
     const b=r.ball.position;
     r.ball.rotation.z-=(b.x-lastBall.x)*2;r.ball.rotation.x+=(b.z-lastBall.z)*2;lastBall.copy(b);
     shadow.position.set(b.x,Y+.055,b.z);shadow.scale.setScalar(Math.max(.42,1.2-(b.y-Y)*.4));
   }
   if(r.mode==='festival-tap')r.tiles.forEach((m,i)=>m.position.y=Y+1+.21*Math.sin(t*3+i));
   if(r.mode==='festival-memory')r.tiles.forEach((m,i)=>{
     m.material.emissive.set(t>=0&&t<4&&i===r.sequence[Math.floor(t)]?'#fff095':'#000000');
   });
   if(roof||car)r.tiles.forEach((m,i)=>{
     m.material.emissive.set(i===r.progress+(roof?1:0)?'#14cdd4':'#000000');
     m.material.emissiveIntensity=.44+.2*Math.cos(5*t);
   });
   if(car)r.cars.forEach((item,i)=>{
     const turbo=i===r.index?r.boost>3:item.speed>15;
     item.jets.forEach(j=>{j.visible=turbo;j.scale.z=1.55+.44*Math.sin(28*t)});
   });
   const score=r.mode==='soccer'?r.goals[0]+r.goals[1]:r.score;
   if(score>previousScore||roof&&r.progress>previousProgress){
     cheers=1.25;
     pulse(r.mode==='soccer'?r.ball.position:p);
   }
   previousScore=score;previousProgress=r.progress;
   acc+=dt;
   if(acc<1/30&&t>0)return;
   const step=Math.min(.09,acc);acc=0;
   cheers=Math.max(0,cheers-step);
   n=staticCount;
   for(const [x,y,z,a,i] of fans){
     const wave=Math.sin(t*4+i*.46);
     const bob=reduced?0:Math.max(0,wave)*(.11+cheers*.29);
     const lift=wave*.24+.34+cheers*.41;
     const shirt=teams[(i*7+Math.floor(i/8))%6],skin=skins[(i*3)%4];
     put(x,y+.42+bob,z,.56,.78,.45,shirt,a);
     put(x,y+1.08+bob,z,.54,.52,.52,skin,a);
     put(x,y+1.36+bob,z,.59,.15,.58,i%3?'#332741':shirt,a);
     for(let side of [-1,1]){
       const out=side*(.37+.26*Math.sin(lift));
       put(x+out*Math.cos(a),y+.55+bob+.35*lift,z-out*Math.sin(a),.18,.57,.18,shirt,a,-side*lift);
     }
   }
   for(const [x,z,a,i,y=3.32] of pennants){
     for(let j=0;j<4;j++){
       const f=(j+.5)*.29,v=.16*Math.sin(t*5-j*.86+i);
       put(x+Math.cos(a)*f+Math.sin(a)*v,y-.05*j,z-Math.sin(a)*f+Math.cos(a)*v,.32,.62-j*.08,.09,teams[i%6],a);
     }
   }
   balloons.forEach((b,i)=>{
     b.position.y=Y+3.7+.42*Math.sin(t*1.8+i);
     b.position.x=(i%2?10.8:-10.8)+.22*Math.sin(t+i);
     put(b.position.x,b.position.y-Y-1.5,b.position.z,.027,1.5,.027,'#ffffff');
   });
   for(let i=spark.length-1;i>=0;i--){
     const s=spark[i];s.life-=step;
     if(s.life<=0){spark.splice(i,1);continue}
     s.x+=s.vx*step;s.z+=s.vz*step;s.y+=s.vy*step;s.vy-=15*step;
     put(s.x,s.y,s.z,.15,.08,.23,s.c,t*7,i+t*9);
   }
   batch.count=n;batch.instanceMatrix.needsUpdate=true;batch.instanceColor.needsUpdate=true;
 };
}

function enter(data){
 const p=E.hero.group;
 E.quietControls?.();
 if($('kb-stage3-modal'))$('kb-stage3-modal').hidden=true;
 latest=data.id;panel.hidden=true;hud.hidden=false;root.classList.add('city-playing');
 const r=run={...data,index:data.roster.indexOf(uid()),before:p.position.clone(),yaw:E.yaw,rot:p.rotation.y,
   group:new T.Group(),progress:0,score:0,time:0,vel:0,boost:0,vy:0,ground:true,lock:0,last:0,cars:[],tiles:[],goals:[0,0],kicks:{}};
 E.scene.add(r.group);E.restore();E.yaw=0;
 const columns=Math.min(5,r.roster.length),row=Math.floor(r.index/columns);
 const lane=(r.index%columns-(columns-1)/2)*1.55;
 p.position.set(lane,Y,8+row*1.35);p.rotation.y=Math.PI;
 if(r.mode==='car'){
   const road=mesh(new T.RingGeometry(18,28,96), '#344458',0,-.02,0);road.rotation.x=-Math.PI/2;
   for(let i=0;i<48;i++){
     const a=i*TAU/48;
     for(const radius of [18,28,23]){
       if(radius===23&&i%2)continue;
       const edge=radius!==23;
       const b=box(radius*Math.cos(a),edge?.21:0,radius*Math.sin(a),edge?.35:.13,edge?.46:.025,edge?radius*.134:1.5,edge&&i%2?'#f04d45':'#ffffff');b.rotation.y=-a;
     }
   }
   for(let i=1;i<=12;i++){
     const a=i*TAU/12;
     for(const radius of [18.5,27.5])box(radius*Math.cos(a),2,radius*Math.sin(a),.36,4,.36,'#cde6f8');
     const beam=box(23*Math.cos(a),4,23*Math.sin(a),10,.45,.4,'#60a5fa');beam.rotation.y=-a;r.tiles.push(beam);
     label(String(i),23*Math.cos(a),4.9,23*Math.sin(a));
   }
   const offset=-row*.14;
   p.position.set((23+lane)*Math.cos(offset),Y,-(23+lane)*Math.sin(offset));r.angle=Math.PI+offset;r.arc=0;r.speed=0;
   r.cars=r.roster.map((id,i)=>{const car=E.createToyCar(hues[i%4],0,0);r.group.add(car.group);return car});
 }else if(r.mode==='parkour'){
   for(let i=0;i<=8;i++){
     const x=[0,0,1.8,-.5,-2,0,2,0,0][i],z=23-i*5.7,h=(i%3)*.34;
     const tile=box(x,h-.42,z,i===0?9:4.6,.84,3.8,i===8?'#16b881':hues[i%4]);
     tile.userData={x,z,h};r.tiles.push(tile);if(i)label(String(i),x+1.65,h+1.45,z);
   }
   p.position.z=23+row*.48-Math.floor((r.roster.length-1)/columns)*.24;
 }else{
   for(let i=0;i<12;i++)box(0,-.22,-16.5+3*i,24,.44,3,i%2?'#209870':'#25aa79');
   for(const side of [-1,1]){
     box(12*side,.16,0,.18,.35,36,'#defffb');box(0,.025,side*17,24,.04,.1,'#ffffff');
   }
   if(r.mode==='penalty'){
     p.position.set(0,Y,-3);r.aim=0;r.flying=false;r.resetAt=0;
     for(const side of [-1,1])box(side*4,1.6,-16,.24,3.2,.24,'white');
     box(0,3.2,-16,8.2,.24,.24,'white');
     for(let i=-8;i<=8;i++)box(i/2,1.55,-17,.045,3.1,.045,'#e1ffff');
     r.marker=box(0,.08,-15.6,1,.14,.7,'#ffe316');
     r.ball=mesh(new T.IcosahedronGeometry(.48,1),'white',0,.5,-4.3);
     r.keeper=box(0,1,-15,1,1.6,.72,'#facc15');
     const head=box(0,0,0,.78,.8,.8,'#cc8645');
     const arms=box(0,0,0,2.6,.36,.4,'#ef4444');
     r.keeper.add(head,arms);head.position.set(0,1.1,0);arms.position.set(0,.45,0);
   }else if(r.mode==='soccer'){
     const mate=Math.floor(r.index/2),width=Math.min(5,Math.ceil(r.roster.length/2));
     p.position.set((mate%width-(width-1)/2)*4,Y,(r.index%2?-1:1)*(6+Math.floor(mate/width)*3.5));
     box(0,.025,0,24,.04,.1,'#ffffff');
     const circle=mesh(new T.RingGeometry(3.9,4,40),'white',0,.05,0);circle.rotation.x=-Math.PI/2;
     for(const side of [-1,1]){
       for(const x of [-4,4])box(x,1.6,17*side,.21,3.2,.21,'white');
       box(0,3.2,17*side,8.2,.25,.25,side>0?hues[0]:hues[1]);
       for(let i=-8;i<=8;i++)box(i/2,1.5,18*side,.04,3,.04,'white');
     }
     r.ball=mesh(new T.IcosahedronGeometry(.5,1),'#fff5db',0,.5,0);
     r.ball.add(new T.LineSegments(new T.EdgesGeometry(r.ball.geometry),new T.LineBasicMaterial({color:'#102544'})));
     r.vx=r.vz=0;r.lastBall=0;
   }else if(r.mode==='festival-tap'){
     for(let i=0;i<12;i++){
       const shape=new T.Shape();
       for(let j=0;j<10;j++){
         const a=j*Math.PI/5,rad=j%2?.4:.89;
         shape[j?'lineTo':'moveTo'](rad*Math.sin(a),rad*Math.cos(a));
       }
       shape.closePath();
       const m=mesh(new T.ExtrudeGeometry(shape,{depth:.17,bevelThickness:.04,bevelSize:.04,bevelSegments:1}),'#ffca21',((i*7)%19)-9,1,((i*13)%29)-14);
       m.material.emissive.set('#ce7900');r.tiles.push(m);
     }
   }else{
     const memory=r.mode==='festival-memory';
     r.sequence=Array.from({length:4},(_,i)=>(r.id.charCodeAt(i+2)+i)%4);
     for(let i=0;i<(memory?4:3);i++){
       const x=memory?i*5-7.5:i*7-7;
       r.tiles.push(box(x,.06,-5,4,.14,4,hues[i]));
       if(memory)label(tags[i],x,1.9,-5);
     }
     if(!memory)quiz();
   }
 }
 r.fx=makeArenaFX(r);r.fx(-4,0,p.position);
 $('city-tip').textContent=modes[r.mode][3];showScores();report(false);
}
function quiz(){
 const r=run,a=3+(r.at+r.progress*3)%14,b=r.progress+4;r.answer=(a+b+r.progress)%3;r.question=a+' + '+b+' = ?';
 r.tiles.forEach((tile,i)=>{
   if(tile.badge)dispose(tile.badge);
   tile.badge=label(String(a+b+i-r.answer),tile.position.x,2,-5);
 });
}
function report(done){
 const r=run;r.last=now();
 if(!done&&bridge?.maxPlayers===30&&r.prevScore===r.score)return;
 r.prevScore=r.score;
 const data={id:r.id,name:name(),score:r.score,progress:r.progress,time:r.time,done};
 board[uid()]={data};showScores();send('scores',data);
}
function leave(done){
 if(!run)return;
 const r=run;const p=E.hero.group;
 if(!done&&r.index===0&&r.mode==='soccer')send('stop',{id:r.id});
 if(done){
   report(true);
   window.dispatchEvent(new CustomEvent('kb:stage2-activity-finished',{detail:{sessionId:r.id,mode:r.mode,score:r.score,progress:r.progress}}));
   E.celebrate();
 }
 p.visible=true;p.position.copy(r.before);p.rotation.y=r.rot;E.yaw=r.yaw;
 for(const remote of E.remotePlayers.values())remote.avatar.group.visible=true;
 dispose(r.group);run=null;hud.hidden=true;root.classList.remove('city-playing');E.restore();
 if(done){open();$('city-info').textContent=modes[r.mode][1]+' • '+r.score+' poin • '+r.time.toFixed(1)+' detik'}
}
function strike(pos,i){
 const r=run,b=r.ball.position;
 if(!pos||pos.distanceTo(b)>3.8)return;
 const dx=b.x-pos.x,dz=b.z-pos.z;
 const len=Math.max(.4,Math.hypot(dx,dz));
 r.vx=dx/len*15;r.vz=dz/len*15+(i%2?4:-4);
}
function action(){
 const r=run;if(!r||now()<r.at||r.lock>now())return;
 r.lock=now()+240;
 if(r.mode==='penalty'){
   if(!r.flying&&!r.resetAt){r.flying=true;r.shot=now();r.target=r.aim}
 }else if(r.mode==='car'){if(r.boost<=0){r.boost=4;r.speed=19}}
 else if(r.mode==='soccer'){
   if(!r.index)strike(E.hero.group.position,0);else send('kick',{id:r.id,n:now()});
 }else if(r.ground){r.vy=9;r.ground=false}
}
function ballTick(dt,p){
 const r=run,b=r.ball.position;
 if(!r.index){
   for(let i=0;i<r.roster.length;i++){
     const pos=i?E.remotePlayers.get(r.roster[i])?.target:p;
     if(!pos||pos.distanceTo(b)>1.55)continue;
     const a=Math.atan2(b.x-pos.x,b.z-pos.z);
     b.x=pos.x+1.53*Math.sin(a);b.z=pos.z+1.53*Math.cos(a);
     r.vx=6*Math.sin(a);r.vz=6*Math.cos(a);
   }
   b.x+=r.vx*dt;b.z+=r.vz*dt;
   r.vx*=Math.exp(-dt*.83);r.vz*=Math.exp(-dt*.83);
   if(Math.abs(b.x)>11.5){b.x=clamp(b.x,11.5);r.vx*=-.78}
   if(Math.abs(b.z)>17){
     if(Math.abs(b.x)<3.85){r.goals[b.z<0?0:1]++;b.set(0,Y+.5,0);r.vx=r.vz=0}
     else{b.z=clamp(b.z,17);r.vz*=-.78}
   }
   if(now()-r.lastBall>85){
     r.lastBall=now();send('ball',{id:r.id,x:b.x,z:b.z,blue:r.goals[0],red:r.goals[1]});
   }
 }else if(E.client?.connected&&!E.client.lastPlayers[r.roster[0]]){leave(false);E.showToast('Pemimpin pertandingan keluar.');return}
 r.progress=Math.floor(r.time);r.score=r.goals[r.index%2];
 return 'Biru '+r.goals[0]+' – '+r.goals[1]+' Merah • Bidik '+(r.index%2?'biru ↑':'merah ↑')+' • Lompat = tendang';
}
function tick(dt){
 const r=run,h=E.hero.group,p=h.position,k=E.keys,j=E.joystickInput;
 const x=clamp(j.x+Number(!!(k.KeyD||k.ArrowRight))-Number(!!(k.KeyA||k.ArrowLeft)),1);
 const z=clamp(j.y+Number(!!(k.KeyS||k.ArrowDown))-Number(!!(k.KeyW||k.ArrowUp)),1);
 const t=(now()-r.at)/1000;r.time=Math.max(0,t);
 const spec=modes[r.mode],limit=spec[4];let hint=spec[3],finish=false;
 if(t<0)dt=0;
 if(t>0&&r.mode==='soccer'&&r.index&&E.client?.connected&&!E.client.lastPlayers[r.roster[0]]){leave(false);return}
 if(r.mode==='car'){
   r.boost-=dt;
   r.speed= Math.max(-6,Math.min(r.boost>3?19:13,r.speed-z*dt*11));
   if(Math.abs(z)<.1)r.speed*=Math.exp(-dt*.95);
   // Light steering assistance follows the bend when the stick is centred.
   if(Math.abs(x)<.08&&r.speed>0){
     const direction=Math.PI+Math.atan2(-p.z,p.x)+clamp((Math.hypot(p.x,p.z)-23)*.13,.4);
     r.angle+=Math.sin(direction-r.angle)*dt*3;
   }
   r.angle-=x*dt*2.15*(r.speed<0?-1:1);
   const old=Math.atan2(-p.z,p.x);
   p.x+=Math.sin(r.angle)*r.speed*dt;p.z+=Math.cos(r.angle)*r.speed*dt;
   const radius=Math.hypot(p.x,p.z);
   if(radius<19||radius>27){const f=(radius<19?19:27)/radius;p.x*=f;p.z*=f;r.speed*=.8}
   const delta=Math.atan2(-p.z,p.x)-old;r.arc+=Math.atan2(Math.sin(delta),Math.cos(delta));
   if(r.arc>=(r.progress+1)*TAU/12){r.tiles[r.progress++].material.color.set('#22ef96');r.score=r.progress;finish=r.progress===12}
   h.rotation.y=r.angle;
   r.cars.forEach((car,i)=>{
     const avatar=i===r.index?h:E.remotePlayers.get(r.roster[i])?.avatar.group;
     car.group.visible=!!avatar&&avatar.position.y>Y-2;
     if(!car.group.visible){if(avatar)avatar.visible=true;return;}
     const dist=car.group.position.distanceTo(avatar.position);
     car.speed=i===r.index?r.speed:Math.min(19,dist/Math.max(dt,.016));
     avatar.visible=false;car.group.position.copy(avatar.position);car.group.rotation.y=avatar.rotation.y;
     car.group.rotation.z=i===r.index?-.045*x*Math.min(1,Math.abs(r.speed)/9):0;
     car.group.position.y+=.015*Math.sin(t*24)*Math.min(1,Math.abs(car.speed)/10);
     car.wheels.forEach(w=>w.rotation.x+=dt*car.speed/.38);
   });
   const sx=Math.sin(r.angle),sz=Math.cos(r.angle);
   E.camera.position.set(p.x-6*sx,Y+4.4,p.z-6*sz);E.camera.lookAt(p.x+4*sx,Y+1,p.z+4*sz);
   if(t>0)hint=Math.round(r.speed*3.6)+' km/j • '+r.progress+'/12 • '+(r.boost>0?'Turbo '+Math.ceil(r.boost):'Lompat = turbo')+' • Belok kiri';
 }else if(r.mode==='penalty'){
   r.keeper.position.x=3*Math.sin(Math.max(0,t)*2.2);
   if(!r.flying&&!r.resetAt)r.aim=clamp(r.aim+x*dt*6,4.8);
   r.marker.position.x=r.aim;
   if(r.flying){
     const a=Math.min(1,(now()-r.shot)/650);
     r.ball.position.set(a*r.target,Y+.5+Math.sin(a*Math.PI)*1.4,-4.3-a*11.7);
     if(a>=1){
       const goal=Math.abs(r.target)<3.85&&Math.abs(r.keeper.position.x-r.target)>1.45;
       if(goal)r.score++;
       r.progress++;r.flying=false;r.resetAt=now()+850;r.result=goal?'GOL!':'Belum masuk';
     }
   }
   if(r.resetAt&&now()>=r.resetAt){
     finish=r.progress===5;r.ball.position.set(0,Y+.5,-4.3);r.aim=0;r.resetAt=0;
   }
   hint=(r.resetAt?r.result:'← Bidik → • Lompat = tembak')+' • '+r.progress+'/5';
   E.camera.position.set(0,Y+5,3);E.camera.lookAt(0,Y+1,-12);
 }else{
   const len=Math.hypot(x,z),speed=8*dt/Math.max(len,1);
   const flip=r.mode==='soccer'&&r.index%2?-1:1;
   p.x+=x*speed*flip;p.z+=z*speed*flip;
   if(len>.1)h.rotation.y=Math.atan2(x*flip,z*flip);
   const swing=Math.sin(t*13)*len*.65;
   E.hero.parts.leftLegPivot.rotation.x=swing;E.hero.parts.rightLegPivot.rotation.x=-swing;
   E.hero.parts.leftArmPivot.rotation.x=-swing;E.hero.parts.rightArmPivot.rotation.x=swing;
   const old=p.y;r.vy-=22*dt;p.y+=r.vy*dt;
   if(r.mode==='parkour'){
     r.ground=false;
     r.tiles.forEach(({userData:u},i)=>{
       const y=Y+u.h;
       if(Math.abs(p.x-u.x)<(i?2.38:4.6)&&Math.abs(p.z-u.z)<2&&old>=y-.015&&p.y<=y&&r.vy<=0){
         r.ground=true;p.y=y;r.vy=0;
         if(i===r.progress+1){r.progress=i;r.score=i;finish=i===8}
       }
     });
     if(p.y<Y-4){const u=r.tiles[r.progress].userData;p.set(u.x,Y+u.h,u.z);r.vy=0;r.ground=true}
     hint=r.progress+'/8 • Lompat dari tepi menuju nomor '+Math.min(8,r.progress+1);
   }else{
     p.x=clamp(p.x,11.5);p.z=clamp(p.z,16.7);
     if(p.y<=Y){p.y=Y;r.vy=0;r.ground=true}
     if(r.mode==='soccer'){hint=ballTick(dt,p);if(!run)return}
     else if(r.mode==='festival-tap'){
       for(const m of r.tiles){m.rotation.y+=dt*2;if(t>=0&&m.visible&&m.position.distanceTo(p)<1.85){m.visible=false;r.score+=10;r.progress++}}
       hint='Bintang '+r.progress+'/12';finish=r.progress===12;
     }else{
       const mem=r.mode==='festival-memory';
       hint=mem?(t<5?'Ingat '+r.sequence.map(i=>tags[i]).join(' → '):'Injak warna ke-'+(r.progress+1)+'/4'):r.question+' • Soal '+(r.progress+1)+'/5';
       const i=r.tiles.findIndex(m=>Math.abs(p.x-m.position.x)<2&&Math.abs(p.z+5)<2);
       if(t>=(mem?5:0)&&i>=0){
         const ok=i===(mem?r.sequence[r.progress]:r.answer);
         if(ok)r.score+=25;else E.showToast('Coba lagi!');
         if(ok||!mem)r.progress++;
         finish=r.progress===(mem?4:5);
         if(!finish&&!mem)quiz();
         p.set(0,Y,6);
       }
     }
   }
   const view=r.mode==='parkour'?8:12;
   E.camera.position.set(p.x,Y+view+(p.y-Y)*.55,p.z+view*.8*flip);
   E.camera.lookAt(p.x,Y,p.z-3*flip);
 }
 if(r.mode!=='car'){
   const parts=E.hero.parts;
   const step=Math.min(1,Math.hypot(x,z))*Math.abs(Math.sin(t*13));
   if(parts.headGroup?.position)parts.headGroup.position.y=1.79+.088*step;
   if(!r.ground){
     parts.leftLegPivot.rotation.x=-.89;parts.rightLegPivot.rotation.x=.55;
     parts.leftArmPivot.rotation.x=-1.68;parts.rightArmPivot.rotation.x=.75;
   }
   if(r.mode==='penalty'||r.mode==='soccer'){
     const kick=Math.max(0,Math.min(1,(r.lock-now())/240));
     parts.rightLegPivot.rotation.x+=1.2*Math.sin(kick*Math.PI);
     if(r.mode==='penalty')parts.rightLegPivot.rotation.x=1.2*Math.sin(kick*Math.PI);
   }
 }
 r.fx(t,dt,p);
 $('city-title').textContent=spec[1]+' • '+(t<0?'Mulai '+Math.ceil(-t):Math.max(0,Math.ceil(limit-t))+' dtk');
 $('city-tip').textContent=hint;
 if(finish||t>=limit)leave(true);
 else if(now()-r.last>(bridge?.maxPlayers===30?1400:600))report(false);
}
window.CityPlay={get mode(){return run?.mode},get menuOpen(){return !panel.hidden},closeMenu(){panel.hidden=true},get active(){return !!run},tick,action,leave};
})();
