/* Posisi relatif terhadap area game. Kontrol gerak selalu mendapat prioritas. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const read=key=>{try{return JSON.parse(localStorage.getItem('kb6-'+key))}catch{return null}};
const save=(key,value)=>{try{localStorage.setItem('kb6-'+key,JSON.stringify(value))}catch{}};
const valid=s=>typeof s==='string'&&/^[A-Z0-9_-]{1,16}$/.test(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function safeBox(width,height,obstacles,w,h,x,y){
 const margin=6;
 let spaces=[[margin,margin,width-margin,height-margin]];
 for(const o of obstacles){
   const next=[];
   for(const [l,t,r,b] of spaces){
     if(o.l>=r||o.r<=l||o.t>=b||o.b<=t){next.push([l,t,r,b]);continue}
     next.push([l,t,Math.min(r,o.l),b],[Math.max(l,o.r),t,r,b],[l,t,r,Math.min(b,o.t)],[l,Math.max(t,o.b),r,b]);
   }
   spaces=next.filter(([l,t,r,b])=>r>l&&b>t);
 }
 let best=null;
 for(const [l,t,r,b] of spaces){
   const W=Math.min(w,r-l),H=Math.min(h,b-t),left=clamp(x,l,r-W),top=clamp(y,t,b-H);
   const cost=(1-W*H/(w*h))*1e6+Math.hypot(x-left,y-top);
   if(!best||best.cost>cost)best={left,top,w:W,h:H,cost};
 }
 return best;
}
window.setupBlockRoom=({root,openOnline,closeOnline,closeChatPanel,connect,roomFromUrl,quietControls})=>{
 const dock=$('kb-dock'),panel=$('kb-chat-panel'),toggle=$('kb-chat-toggle'),room=$('kb-online-room'),back=$('kb-return');
 const retry=$('kb-room-retry');
 retry.onclick=()=>{quietControls();openOnline()};
 const old=read('last'),urlCode=String(roomFromUrl||'').trim().toUpperCase();
 let current='',timeout;
 function setupReturn(data){
   if(!valid(data?.code))return;
   $('kb-online-open').title='Masuk kembali ke '+data.code;
   back.hidden=false;back.textContent='↪ Masuk kembali · '+data.code;
   back.onclick=()=>{room.value=data.code;connect(data.code)};
 }
 setupReturn(old);
 if(valid(old?.code)){
   room.value=old.code;
   if(typeof old.name==='string')$('kb-online-name').value=old.name.slice(0,24);
 }
 if(valid(urlCode)){room.value=urlCode;openOnline()}
 const note=document.createElement('div');note.id='kb-room-note';note.hidden=true;note.setAttribute('role','status');root.append(note);
 async function copy(){
   const code=current;if(!code)return;
   let ok=false;
   try{await navigator.clipboard.writeText(code);ok=true}catch{
     const input=document.createElement('textarea');input.value=code;input.style.cssText='position:absolute;opacity:0';
     root.append(input);input.select();try{ok=document.execCommand('copy')}catch{}input.remove();
   }
   note.textContent=(ok?'Kode tersalin • ':'Kode ruang • ')+code;
   note.hidden=false;clearTimeout(timeout);timeout=setTimeout(()=>note.hidden=true,2600);
 }
 for(const id of ['kb-copy-code','kb-dock-room','kb-chat-room-label'])$(id).onclick=copy;
 $('kb-room-tools').onclick=()=>{closeChatPanel();quietControls();openOnline()};
 const header=panel.querySelector('header');
 function layout(node,point){
   if(node.hidden)return;
   const bounds=root.getBoundingClientRect(),W=root.clientWidth,H=root.clientHeight;
   if(!W||!H)return;
   const sx=W/bounds.width,sy=H/bounds.height;
   const blocks=['kb-action-pad','joystick-zone'].map($).map(el=>el.getBoundingClientRect()).filter(b=>b.width&&b.height)
     .map(b=>({l:(b.left-bounds.left)*sx-10,t:(b.top-bounds.top)*sy-10,r:(b.right-bounds.left)*sx+10,b:(b.bottom-bounds.top)*sy+10}));
   const small=node!==panel,w=Math.min(W-12,small?190:Math.min(352,Math.max(272,W*.84))),h=Math.min(H-12,small?48:Math.min(520,Math.max(245,H*(W>H?.80:.65))));
   const saved=read(node.id+(W>H?'-wide':'-tall'));
   const pos=point||(Number.isFinite(saved?.x)&&Number.isFinite(saved?.y)?{x:saved.x*W,y:saved.y*H}:{x:12,y:small?H*.36:(H-h)/2});
   const box=safeBox(W,H,blocks,w,h,pos.x,pos.y);
   if(!box)return;
   Object.assign(node.style,{left:box.left+'px',top:box.top+'px',width:box.w+'px',height:box.h+'px'});
   node.classList.toggle('short-chat',box.h<425);
 }
 function refresh(){
   dock.hidden=toggle.hidden||!current;
   layout(dock);layout(panel);layout(retry);
 }
 function enableDrag(node,handle){
   let drag=null,skip=false;
   handle.addEventListener('pointerdown',e=>{
     if(e.button!==0||!e.isPrimary||(node===panel&&e.target.closest('button')))return;
     skip=false;
     drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:node.offsetLeft,top:node.offsetTop};
     handle.setPointerCapture(e.pointerId);
   });
   handle.addEventListener('pointermove',e=>{
     if(!drag||drag.id!==e.pointerId)return;
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
     if(!skip&&Math.hypot(dx,dy)<6)return;
     skip=true;
     const b=root.getBoundingClientRect();
     layout(node,{x:drag.left+dx*root.clientWidth/b.width,y:drag.top+dy*root.clientHeight/b.height});
   });
   function release(e){
     if(drag?.id!==e.pointerId)return;
     drag=null;
     if(skip){
       save(node.id+(root.clientWidth>root.clientHeight?'-wide':'-tall'),{x:node.offsetLeft/root.clientWidth,y:node.offsetTop/root.clientHeight});
       setTimeout(()=>skip=false,350);
     }
   }
   handle.addEventListener('pointerup',release);handle.addEventListener('pointercancel',release);
   handle.addEventListener('click',e=>{if(skip&&e.detail){e.preventDefault();e.stopImmediatePropagation();skip=false}},true);
 }
 enableDrag(dock,toggle);enableDrag(panel,header);
 const obs=new MutationObserver(refresh);
 for(const el of [panel,toggle])obs.observe(el,{attributes:true,attributeFilter:['hidden']});
 obs.observe(root,{attributes:true,attributeFilter:['class']});
 if(window.ResizeObserver){
   const sizing=new ResizeObserver(refresh);
   [root,$('kb-action-pad'),$('joystick-zone')].forEach(el=>sizing.observe(el));
 }
 window.addEventListener('resize',refresh);
 document.addEventListener('fullscreenchange',refresh);
 window.addEventListener('kb:stage2-room-disconnected',()=>{current='';back.hidden=false;retry.hidden=true;refresh()});
 refresh();
 return {
 lost(){
   closeChatPanel();retry.hidden=false;back.hidden=false;
   retry.textContent='↪ '+current+' • Lobi';refresh();
 },
 recovered(){retry.hidden=true;back.hidden=true;refresh()},
 remember(code,name){
   retry.hidden=true;
   try{
     const url=new URL(location.href);
     if(url.searchParams.has('room')){url.searchParams.set('room',code);history.replaceState(history.state,'',url)}
   }catch{}
   current=code;save('last',{code,name});setupReturn({code});back.hidden=true;
   $('kb-code').textContent=code;$('kb-chat-room-label').textContent='⧉ '+code;
   refresh();
 }};
};
})();
