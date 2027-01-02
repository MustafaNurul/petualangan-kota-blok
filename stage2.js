// Arena di atas kota. Semua koordinat pemain memakai scene utama.
(() => {
'use strict';
const E=window.CityEngine,T=window.THREE,$=id=>document.getElementById(id);
const root=$('kb-app-root'), now=()=>E.roomNow(), Y=19, TAU=2*Math.PI;
const modes={
 car:['🏎️','Balap Mobil','Satu putaran • 12 gerbang','Gas W, rem S, belok A/D. Lompat untuk turbo.',110],
 parkour:['🏃','Parkour Atap','8 lompatan • checkpoint','Lari ke depan dan lompat dari tepi pijakan.',100],
 soccer:['⚽','Sepak Bola','1–4 pemain • 90 detik','Dekati bola lalu tekan Lompat untuk menendang.',90],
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
 $('city-score').textContent=text;
 $('city-results').textContent=text||'Pilih arena untuk mulai. Gunakan joystick atau tombol arah.';
}
function start(mode){
 if(!E.ready||run){$('city-info').textContent='Keluar dari Studio atau balap cincin dahulu.';return}
 if(bridge && (!bridge.connected||bridge.slot!=='slot1')){
   $('city-info').textContent='Tunggu pemain slot 1 memulai aktivitas.';return;
 }
 const roster=bridge?[uid(),...Object.keys(E.client.lastPlayers).filter(k=>k!==uid()).sort()].slice(0,4):[uid()];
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
     if(!d||typeof d.id!=="string"||d.id.length<6||!Object.hasOwn(modes,d.mode)||!Array.isArray(d.roster)||d.roster.length>4||!d.roster.includes(uid())||d.roster[0]!==id||id===uid()||latest===d.id||!Number.isFinite(d.at)||Math.abs(now()-d.at)>6000)continue;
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
   if(!m.isSprite)m.geometry?.dispose();
   if(m.isSprite)m.material.map.dispose();
   m.material?.dispose();
 });
}
function enter(data){
 const p=E.hero.group;
 E.quietControls?.();
 if($('kb-stage3-modal'))$('kb-stage3-modal').hidden=true;
 latest=data.id;panel.hidden=true;hud.hidden=false;root.classList.add('city-playing');
 const r=run={...data,index:data.roster.indexOf(uid()),before:p.position.clone(),yaw:E.yaw,rot:p.rotation.y,
   group:new T.Group(),progress:0,score:0,time:0,vel:0,boost:0,vy:0,ground:true,lock:0,last:0,cars:[],tiles:[],goals:[0,0],kicks:{}};
 E.scene.add(r.group);E.restore();E.yaw=0;
 const lane=(r.index-(r.roster.length-1)/2)*1.6;
 p.position.set(lane,Y,8);p.rotation.y=Math.PI;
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
   p.position.set(23+lane,Y,0);r.angle=Math.PI;r.arc=0;r.speed=0;
   r.cars=r.roster.map((id,i)=>{const car=E.createToyCar(hues[i],0,0);r.group.add(car.group);return car});
 }else if(r.mode==='parkour'){
   for(let i=0;i<=8;i++){
     const x=[0,0,1.8,-.5,-2,0,2,0,0][i],z=23-i*5.7,h=(i%3)*.34;
     const tile=box(x,h-.42,z,i===0?9:4.6,.84,3.8,i===8?'#16b881':hues[i%4]);
     tile.userData={x,z,h};r.tiles.push(tile);if(i)label(String(i),x+1.65,h+1.45,z);
   }
   p.position.z=23;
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
     p.position.set((Math.floor(r.index/2)*6-3),Y,r.index%2?-8:8);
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
     avatar.visible=false;car.group.position.copy(avatar.position);car.group.rotation.y=avatar.rotation.y;
     car.wheels.forEach(w=>w.rotation.x+=dt*r.speed/.38);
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
 $('city-title').textContent=spec[1]+' • '+(t<0?'Mulai '+Math.ceil(-t):Math.max(0,Math.ceil(limit-t))+' dtk');
 $('city-tip').textContent=hint;
 if(finish||t>=limit)leave(true);
 else if(now()-r.last>600)report(false);
}
window.CityPlay={get menuOpen(){return !panel.hidden},closeMenu(){panel.hidden=true},get active(){return !!run},tick,action,leave};
})();
