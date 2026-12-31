"use strict";
/* 보기. 화면을 보는 동안은 <video> 하나가 화면과 소리를 함께 재생한다. 둘의 시간을 iPhone이 직접 맞추므로 어긋나지 않는다 (VLC와 같음).
   소리 없는 <audio>가 뒤에서 같은 곳을 따라가다가, 화면이 꺼지는 순간 소리를 넘겨받고(away) 다시 켜지면 돌려준다(home → join).
   m = 지금 소리와 시간을 맡은 쪽. 화면이 꺼진 동안과 돌아온 직후에만 au다.
   소리를 Web Audio 회로에 통과시키지 말 것: 2.0~2.1에서 음량·이퀄라이저를 그렇게 했다가 iPhone에서 소리가 자주 사라져 모두 뺐다. 음량은 폰 버튼으로 */
const vd=$("#vd"),au=$("#au"),P=$("#p"),C=$("#c");try{if(navigator.audioSession)navigator.audioSession.type="playback"}catch(e){}
// iPhone은 홈 화면 앱에서 작은 창을 막아 둔다 (WebKit 303885). 이 물음에 '된다'고 답하는 날 버튼이 저절로 나온다
const canPip=()=>vd.webkitSupportsPresentationMode?vd.webkitSupportsPresentationMode("picture-in-picture"):!!document.pictureInPictureEnabled,pipBtn=()=>{C.querySelector("[data-c=i]").hidden=!canPip()};
const pip=()=>vd.webkitPresentationMode==="picture-in-picture"||document.pictureInPictureElement===vd;
const Play={v:null,url:null,m:vd,want:false,rate:S.rate,drag:false,ct:0,saved:0,load:0,at:0,list:[],a:null,b:null,auOk:true,byUser:false,joinAt:0,auFix:0,sleep:0,sleepEnd:false,locked:false,fix:0,jump:0,lead:.06,off:0,re:0,
 bless(){for(const e of[au,vd])if(!e.src)e.load()},
 nx:null,hid:null,
 async open(id,{list,at,file}={}){const v=V.get(id);if(!v)return;this.bless();
  if(at===undefined&&S.resume==="ask"&&going(v)&&!list_auto){const d=sheet(`<h3>${esc(v.name)}</h3><button class="btn p" data-x="1">${fmt(v.pos)}부터 이어 보기</button><button class="btn" data-x="0">처음부터</button>`);d.onclick=e=>{const b=e.target.closest(".btn");if(b){shut();this.open(id,{list,at:b.dataset.x==="1"?v.pos:0})}};return}
  if(list)this.list=list;this.keep();const n=++this.load;this.stop();this.v=v;this.a=this.b=null;if(!S.rateKeep)this.rate=1;P.hidden=false;document.body.style.overflow="hidden";$("#pt").textContent=v.name;this.paint();this.ctl();Sub.load(id);this.nx=null;let f=file;if(!f)try{f=await fileOf(v)}catch(e){toast("영상을 열지 못했습니다. 다시 눌러 주세요");return this.close()}if(n!==this.load)return;
  this.url=URL.createObjectURL(f);this.at=at!==undefined?at:S.resume!=="start"&&going(v)&&(!v.dur||v.pos<v.dur-5)?v.pos:0;v.done=false;v.last=Date.now();save(v);this.re=Date.now();this.use();this.play();this.session()},
 use(){this.auOk=true;this.joinAt=0;const back=document.hidden&&S.bg&&!pip();this.m=back?au:vd;vd.src=this.url;au.src=this.url;this.hush();vd.load();au.load();this.hush()},
 play(){this.want=true;this.byUser=false;const m=this.m,n=this.load;this.hush();m.playbackRate=this.rate;const p=m.play();if(p)p.catch(e=>{if(n===this.load&&e.name==="NotAllowedError"){this.want=false;this.ctl();toast("▶ 를 한 번 눌러 주세요")}});if(m===au&&!document.hidden)vd.play().catch(()=>{});this.paint()},
 pause(){this.want=false;this.byUser=true;vd.pause();au.pause();this.keep();this.paint()},toggle(){this.m.ended?(this.seek(0),this.play()):this.m.paused?this.play():this.pause()},
 seek(t){const m=this.m,d=m.duration;if(!d)return;m.currentTime=clamp(0,t,d-.3);const o=m===au?vd:au;if(o.readyState>0)o.currentTime=m.currentTime;this.paint()},
 setRate(r){this.rate=r;vd.playbackRate=au.playbackRate=r;if(S.rateKeep&&S.rate!==r){S.rate=r;keepS()}this.paint()},
 keep(){const v=this.v,m=this.m;if(!v||!m.duration||!isFinite(m.duration)||this.at)return;v.dur=m.duration;if(!v.done)v.pos=m.currentTime;save(v);this.saved=Date.now()},
 stop(){this.want=false;for(const e of[au,vd]){e.pause();e.removeAttribute("src")}if(this.url)URL.revokeObjectURL(this.url);this.url=null;this.v=null;Zoom.reset()},
 close(){this.keep();if(pip()&&vd.webkitSetPresentationMode)vd.webkitSetPresentationMode("inline");else if(document.pictureInPictureElement)document.exitPictureInPicture().catch(()=>{});this.load++;this.stop();for(const e of[au,vd])e.load();P.hidden=true;turn(false);this.sleep=0;this.sleepEnd=false;this.setLock(false);document.body.style.overflow="";if("mediaSession"in navigator){navigator.mediaSession.metadata=null;navigator.mediaSession.playbackState="none"}const y=scrollY;render();scrollTo(0,y);thumbs()},
 nextOf(){const l=this.list.filter(i=>V.has(i)&&!V.get(i).bad),i=l.indexOf(this.v&&this.v.id);if(S.shuffle&&l.length>1){let k;do k=Math.floor(Math.random()*l.length);while(k===i);return V.get(l[k])}return V.get(l[i+1]||(S.repeat==="all"?l[0]:""))},
 ended(){const v=this.v;if(!v)return;if(S.repeat==="one"&&!this.sleepEnd){this.seek(0);return this.play()}v.done=true;v.pos=0;save(v);if(this.sleepEnd){this.sleepEnd=false;this.want=false;this.ctl();return this.paint()}const x=this.nx,n=(S.next||S.repeat==="all")&&(x&&x.f&&V.has(x.id)?V.get(x.id):this.nextOf());if(n){list_auto=true;this.open(n.id,x&&x.f&&x.id===n.id?{file:x.f}:{});list_auto=false}else{this.want=false;this.ctl();this.paint()}},
 // 다음 영상 파일을 미리 꺼내 둔다: 화면이 꺼진 동안에는 끝나자마자 바로 이어 틀어야 iPhone이 앱을 재우지 않는다
 async ahead(){if(this.nx||!(S.next||S.repeat==="all")||S.repeat==="one"||this.sleepEnd)return;const n=this.nextOf(),x=this.nx={id:n&&n.id,f:null};if(n)try{x.f=await fileOf(n)}catch(e){}},
 // 화면을 끈 동안 실제로 재생됐는지 재어 설정 → 앱 정보에 적는다
 away(){const on=this.v&&this.want;this.hid=on?{at:Date.now(),t:this.m.currentTime,id:this.v.id}:null;if(!on)return;this.keep();if(!S.bg||pip()||!this.auOk||this.m===au)return;
  const t=vd.currentTime;this.m=au;this.joinAt=0;if(au.readyState<1)this.at=t;else if(Math.abs(au.currentTime-t)>.4)au.currentTime=t;this.hush();au.playbackRate=this.rate;if(au.paused)au.play().catch(()=>{})},
 home(){const h=this.hid;this.hid=null;if(this.v&&this.m===au){this.joinAt=Date.now();if(vd.readyState>0)vd.currentTime=au.currentTime+(au.paused?0:this.lead)}if(!h)return;const s=(Date.now()-h.at)/1000;if(s<8)return;const moved=!this.v?0:this.v.id!==h.id?s:(this.m.currentTime-h.t)/this.rate;kv.set("bgtest",{when:Date.now(),s:Math.round(s),ok:!!this.v&&(this.v.id!==h.id||moved>s*.8),got:Math.max(0,Math.round(moved)),mode:S.bg?"":"off"})},
 // 소리는 언제나 m에서만 난다. WebKit은 파일을 새로 열 때 음소거를 풀어 버리는 일이 있어 계속 확인한다
 hush(){const a=this.m===au;if(vd.muted!==a)vd.muted=a;if(au.muted===a)au.muted=!a},
 sync(){this.hush();if(!this.v||document.hidden&&!pip())return;const now=Date.now();
  if(this.m===vd){
   // 뒤따르는 소리(음소거): 조금 어긋나는 것은 상관없다. 크게 벌어질 때만 옮긴다
   if(!S.bg||!this.auOk){if(!au.paused)au.pause();return}if(au.readyState<1)return;if(Math.abs(au.playbackRate-this.rate)>.001)au.playbackRate=this.rate;if(this.want&&!vd.paused&&au.paused&&vd.readyState>2)au.play().catch(()=>{});if(!this.want&&!au.paused)au.pause();
   if(Math.abs(au.currentTime-vd.currentTime)>.35&&!au.seeking&&!vd.seeking&&now-this.auFix>2500){this.auFix=now;au.currentTime=vd.currentTime+(vd.paused?0:.1)}return}
  // m이 au: 화면이 소리를 따라간다. 돌아온 직후라면 맞는 순간 영상 쪽으로 돌려준다
  if(vd.readyState<1){if(now-this.re>5000){this.re=now;vd.load();if(this.want)vd.play().catch(()=>{})}return}
  const d=vd.currentTime-au.currentTime,x=Math.abs(d);if(!this.joinAt)this.joinAt=now;
  if(au.paused){if(x>.05&&!vd.seeking)vd.currentTime=au.currentTime;this.fix=0;if(!vd.paused)vd.pause();if(!vd.seeking){this.m=vd;this.hush()}return}
  if(!vd.seeking&&!vd.paused&&vd.readyState>2&&(x<.07||now-this.joinAt>2500)){this.m=vd;this.joinAt=0;this.fix=0;vd.playbackRate=this.rate;this.hush();this.paint();return}
  if(!vd.seeking&&!vd.paused){if(this.jump&&now-this.jump>900){this.jump=0;if(x<.6)this.lead=clamp(0,this.lead-d,.6)} // 옮기는 데 걸리는 시간은 기기마다 달라, 맞춘 뒤 남은 차이로 배운다
   this.off=x>.08?this.off+1:0;if(!this.jump&&(x>.3||this.off>8)){this.off=0;this.fix=0;this.jump=now;vd.currentTime=au.currentTime+this.lead*this.rate}else if(!this.jump)this.fix=x<.02||this.fix*d>0?0:this.fix||(x>.045?(d>0?-.05:.05):0)}
  const r=this.rate*(1+(this.fix||0));if(Math.abs(vd.playbackRate-r)>.001)vd.playbackRate=r;if(vd.paused&&!vd.ended)vd.play().catch(()=>{})},
 dur(){const d=this.m.duration;return isFinite(d)&&d?d:this.v&&this.v.dur||0},
 paint(t){const m=this.m,d=this.dur();if(t===undefined)t=this.drag?+$("#sk").value/1000*d:m.currentTime||0;const b=C.querySelector("[data-c=p]"),k=m.paused?"play":"pause";if(b.dataset.i!==k){b.dataset.i=k;b.innerHTML=I[k]}$("#t1").textContent=fmt(t);$("#t2").textContent="−"+fmt(d-t);if(!this.drag)$("#sk").value=d?t/d*1000:0;const s=$("#sk").style;s.setProperty("--p",(d?t/d*100:0)+"%");$("#sp").textContent=this.rate+"x";const ab=$("#ab");ab.hidden=this.a===null;if(this.a!==null&&d){ab.style.left=this.a/d*100+"%";ab.style.width=Math.max(.6,((this.b===null?t:this.b)-this.a)/d*100)+"%"}},
 ctl(on=true){if(this.locked){$("#ul").hidden=!on;clearTimeout(this.ct);this.ct=setTimeout(()=>$("#ul").hidden=true,2500);return}C.classList.toggle("on",on);P.classList.toggle("ui",on);clearTimeout(this.ct);if(on)this.ct=setTimeout(()=>{if(this.want&&!this.drag&&$("#sh").hidden){C.classList.remove("on");P.classList.remove("ui")}},3500)},
 setLock(on){this.locked=on;C.classList.remove("on");P.classList.remove("ui");$("#ul").hidden=!on;if(on){this.ctl();hint("화면을 잠갔습니다",1200)}},
 session(){if(!("mediaSession"in navigator))return;const s=navigator.mediaSession,a=art.get(this.v.id),h=(n,f)=>{try{s.setActionHandler(n,f)}catch(e){}};try{s.metadata=new MediaMetadata({title:this.v.name,artist:"X Player",artwork:a?[{src:a,sizes:"480x270",type:"image/jpeg"}]:[]})}catch(e){}h("play",()=>this.play());h("pause",()=>this.pause());h("seekbackward",()=>this.seek(this.m.currentTime-S.skip));h("seekforward",()=>this.seek(this.m.currentTime+S.skip));h("seekto",e=>this.seek(e.seekTime))},
 step(n){this.pause();this.seek(this.m.currentTime+n/30)},
 async shot(){const c=document.createElement("canvas");c.width=vd.videoWidth;c.height=vd.videoHeight;if(!c.width)return toast("화면이 아직 없습니다");c.getContext("2d").drawImage(vd,0,0);const b=await new Promise(r=>c.toBlob(r,"image/jpeg",.93)),f=new File([b],`${safe(this.v.name)} ${fmt(this.m.currentTime).replace(/:/g,"-")}.jpg`,{type:"image/jpeg"});if(navigator.canShare&&navigator.canShare({files:[f]}))navigator.share({files:[f]}).catch(()=>{});else{const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=f.name;a.click()}}};
let list_auto=false;
for(const m of[au,vd]){const mine=f=>e=>{if(Play.m===m&&Play.v)f(e)};
 m.addEventListener("loadedmetadata",()=>{if(!Play.v)return;m.playbackRate=Play.rate;if(Play.at)m.currentTime=Play.at;if(m===Play.m){Play.v.dur=m.duration;Play.v.bad=false}Play.paint();if(m===vd){pipBtn();if(S.autoTurn&&vd.videoWidth>vd.videoHeight)turn(true);if(!vd.videoWidth)setTimeout(()=>{if(Play.v&&vd.readyState>0&&!vd.videoWidth)toast("이 영상의 화면 형식은 iPhone이 지원하지 않습니다. 소리만 나옵니다")},1500)}});
 m.addEventListener("timeupdate",mine(()=>{const t=m.currentTime;if(t>0&&Math.abs(t-Play.at)<30)Play.at=0;if(Play.b!==null&&(t>=Play.b||t<Play.a-1))Play.seek(Play.a);if(!Play.pre&&!document.hidden)Play.paint();if(m.duration-t<40)Play.ahead();if(Date.now()-Play.saved>5000)Play.keep();if(Play.sleep&&Date.now()>Play.sleep){Play.sleep=0;Play.pause();hint("취침 타이머: 멈췄습니다",2500)}const s=navigator.mediaSession;if(s&&s.setPositionState&&isFinite(m.duration)&&m.duration)try{s.setPositionState({duration:m.duration,position:Math.min(t,m.duration),playbackRate:Play.rate})}catch(e){}}));
 m.addEventListener("play",mine(()=>{Play.want=true;Play.ctl();Play.sync();Play.paint()}));m.addEventListener("ended",mine(()=>Play.ended()));
 // 화면이 꺼질 때 iPhone이 먼저 멈추고 나중에 '꺼짐'을 알리기도 한다. 직접 누른 멈춤이 아니면 잠깐 기다렸다가 판단한다
 m.addEventListener("pause",mine(()=>{Play.paint();if(m.ended)return;const stop=()=>{if(Play.m!==m||!m.paused||m.ended)return;Play.want=false;(m===au?vd:au).pause();Play.keep();Play.ctl();Play.paint()};if(Play.byUser||!Play.want)return stop();const n=Play.load;
  if(m===au&&Play.hid&&!Play.hid.again&&Date.now()-Play.hid.at<2500){Play.hid.again=true;return void m.play().catch(stop)}setTimeout(()=>{if(n===Play.load&&!Play.byUser)stop()},400)}));
 m.addEventListener("error",()=>{if(!Play.v||!m.src||!m.error)return;if(m===au){Play.auOk=false;if(Play.m===au){Play.at=Play.at||au.currentTime||0;Play.m=vd;Play.hush();if(vd.readyState>0)vd.currentTime=Play.at;Play.play()}return}
  if(document.hidden)return;const v=Play.v;v.bad=true;save(v);Play.close();toast("iPhone이 재생하지 못하는 영상입니다. ⋮ → 다른 앱으로 보내기를 써 보세요")})}
vd.addEventListener("webkitpresentationmodechanged",()=>Play.sync());for(const e of[vd,au])for(const n of["volumechange","loadstart","loadedmetadata","play","playing"])e.addEventListener(n,()=>Play.hush());
setInterval(()=>Play.sync(),250);
document.addEventListener("visibilitychange",()=>{if(document.hidden){Play.away();if(sT){clearTimeout(sT);keepS()}Pin.leave()}else{Play.home();Pin.back();Play.re=Date.now()-4000;Play.sync();Play.paint();thumbs()}});addEventListener("pagehide",()=>Play.keep());

/* 화면 비율과 돌리기 */
const FIT={contain:"전체 보이기",cover:"화면 채우기",fill:"늘이기","16/9":"16:9","4/3":"4:3"};
/* 크기는 전부 CSS가 정한다 (index.html의 .r와 .turn). 전에는 여기서 픽셀로 계산했는데, iPhone은 화면이 다 돌아가기 전에 resize를 알려
   세로·가로 값이 섞였고, 그 결과 가로에서 위쪽이 검게 남고 세로에서 옆이 잘렸다. 다시 px 계산을 넣지 말 것 */
function fitV(){const r=S.fit.includes("/"),s=vd.style;vd.classList.toggle("r",r);s.objectFit=r?"":S.fit;s.setProperty("--r",r?S.fit:"1")}
const tall=matchMedia("(orientation:portrait)");let turned=false;function turn(on){turned=on;const w=on&&tall.matches;P.classList.toggle("turn",w);(w?$("#pb"):document.body).append($("#sh"),$("#toast"))}tall.addEventListener("change",()=>turn(turned));
let hT;function hint(s,ms=700,p){const h=$("#hint");h.innerHTML=esc(s)+(p===undefined?"":`<div><i style="width:${p*100}%"></i></div>`);h.hidden=false;clearTimeout(hT);if(ms)hT=setTimeout(()=>h.hidden=true,ms)}
for(const[k,h]of Object.entries({x:I.down,p:I.play,l:I.lock,m:I.set,z:I.fit+"비율",r:I.turn+"돌리기",i:I.pip+"작은 창",n:I.next+"다음"}))C.querySelector(`[data-c=${k}]`).innerHTML=h;$("#ul").innerHTML=I.lock+"잠금 풀기";$("#ul").onclick=()=>{Play.setLock(false);Play.ctl()};
C.addEventListener("click",e=>{const b=e.target.closest("[data-c]");if(!b||Date.now()-(Zoom.at||0)<350)return;const k=b.dataset.c;Play.ctl();if(k==="x")Play.close();if(k==="p")Play.toggle();if(k==="b")Play.seek(Play.m.currentTime-S.skip);if(k==="f")Play.seek(Play.m.currentTime+S.skip);if(k==="l")Play.setLock(true);if(k==="m")Menu.open();if(k==="z"){Zoom.reset();const f=Object.keys(FIT);put("fit",f[(f.indexOf(S.fit)+1)%f.length]);hint(FIT[S.fit])}if(k==="r")turn(!turned);if(k==="n"){const n=Play.nextOf();n?Play.open(n.id):toast("다음 영상이 없습니다")}
 if(k==="i"){if(vd.webkitSupportsPresentationMode&&vd.webkitSupportsPresentationMode("picture-in-picture"))vd.webkitSetPresentationMode(pip()?"inline":"picture-in-picture");else if(vd.requestPictureInPicture)(pip()?document.exitPictureInPicture():vd.requestPictureInPicture()).catch(()=>toast("작은 창을 열지 못했습니다"))}
 if(k==="s")speedSheet()});
function speedSheet(){const d=sheet(`<h3>속도 <b id="rv">${Play.rate}x</b></h3><input type="range" class="rg" min="0.25" max="4" step="0.05" value="${Play.rate}" aria-label="속도"><div class="chips">${[.5,.75,1,1.25,1.5,1.75,2,2.5,3].map(r=>`<button class="chip ${r===Play.rate?"on":""}" data-r="${r}">${r}x</button>`).join("")}</div>`,true),g=d.querySelector("input");d.oninput=()=>{Play.setRate(+(+g.value).toFixed(2));$("#rv").textContent=Play.rate+"x"};d.onclick=e=>{const r=e.target.closest("[data-r]");if(r){Play.setRate(+r.dataset.r);shut();Play.ctl()}}}
const sk=$("#sk");sk.oninput=()=>{Play.drag=true;Play.paint()};sk.onchange=()=>{const d=Play.dur();Play.drag=false;if(d)Play.seek(sk.value/1000*d);Play.ctl()};

/* 손짓: 왼쪽 위아래 = 대비(또는 밝기), 좌우 = 위치, 두 번 톡 = 건너뛰기, 길게 = 빨리, 가운데 아래로 = 닫기 */
const GN={con:"대비",bri:"밝기"},GR={con:[50,200],bri:[30,200]};
/* 두 손가락 확대: 손가락 사이의 그 지점이 제자리에 있도록 키운다. 확대된 동안 한 손가락은 화면을 옮긴다 */
const Zoom={z:1,x:0,y:0,p:new Map(),s:null,reset(){this.z=1;this.x=this.y=0;this.draw()},draw(){const r=$("#pb"),w=r.clientWidth,h=r.clientHeight,k=this.z-1;this.x=clamp(-w*k/2,this.x,w*k/2);this.y=clamp(-h*k/2,this.y,h*k/2);vd.style.transform=this.z===1?"":`translate(${this.x/w*100}%,${this.y/h*100}%) scale(${this.z})`},
 mid(){const[a,b]=[...this.p.values()];return{x:(a.x+b.x)/2-a.w/2,y:(a.y+b.y)/2-a.h/2,d:Math.max(20,Math.hypot(a.x-b.x,a.y-b.y))}},
 start(){const m=this.mid();this.s={...m,z:this.z,tx:this.x,ty:this.y}},
 move(){const m=this.mid(),s=this.s;this.at=Date.now();let z=clamp(1,s.z*m.d/s.d,6);if(z<1.05)z=1;this.z=z;this.x=m.x-(s.x-s.tx)*z/s.z;this.y=m.y-(s.y-s.ty)*z/s.z;this.draw();hint(z===1?"원래 크기":`확대 ${Math.round(z*100)}%`,700)},
 pan(dx,dy){this.x+=dx;this.y+=dy;this.draw()}};for(const n of["gesturestart","gesturechange"])P.addEventListener(n,e=>e.preventDefault());
let g=null,tapT=null,tapX=0;const loc=e=>{const r=P.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;return P.classList.contains("turn")?{x:y,y:r.width-x,w:r.height,h:r.width}:{x,y,w:r.width,h:r.height}};
P.addEventListener("pointerdown",e=>{if(e.target.closest("input,#sh"))return;const p=loc(e);if(e.isPrimary)Zoom.p.clear();if(S.gZoom&&!Play.locked&&Zoom.p.size<2){Zoom.p.set(e.pointerId,p);if(Zoom.p.size===2){Zoom.start();Zoom.at=Date.now()}}if(!g&&e.target.closest("button"))return;if(g){clearTimeout(g.t);if(g.mode==="fast")Play.setRate(g.r);if(g.mode==="seek"){Play.pre=null}g.mode="none";g.multi=true;return}g={...p,id:e.pointerId,mode:"",t:setTimeout(()=>{if(g&&!g.mode&&Play.want&&S.gHold&&!Play.locked){g.mode="fast";g.r=Play.rate;const r=Math.max(S.fast,Play.rate);Play.m.playbackRate=r;Play.rate=r;hint(r+"배속",0)}},500)};try{P.setPointerCapture(e.pointerId)}catch(x){}});
P.addEventListener("pointermove",e=>{if(Zoom.p.has(e.pointerId)){Zoom.p.set(e.pointerId,loc(e));if(Zoom.p.size===2)return Zoom.move()}if(!g||e.pointerId!==g.id||g.multi||g.mode==="fast")return;const p=loc(e),dx=p.x-g.x,dy=p.y-g.y;
 if(!g.mode){if(Math.hypot(dx,dy)<14)return;clearTimeout(g.t);const z=g.x/g.w,side=z<.36?S.gL:"";g.mode=Play.locked||g.y<24?"none":Zoom.z>1?"pan":Math.abs(dx)>Math.abs(dy)?(S.gH&&Play.dur()?"seek":"none"):side&&side!=="off"?side:"down";g.x0=p.x;g.y0=p.y;if(GN[g.mode])g.v=S[g.mode];if(g.mode==="seek")g.v=Play.m.currentTime}
 if(GN[g.mode]){const[a,b]=GR[g.mode];let v=Math.round(clamp(a,g.v-(p.y-g.y0)/(g.h*.75)*(b-a),b));if(Math.abs(v-100)<3)v=100;if(v!==S[g.mode])put(g.mode,v);hint(`${GN[g.mode]} ${v}%`,0,(v-a)/(b-a))}
 else if(g.mode==="pan"){Zoom.pan(p.x-g.x0,p.y-g.y0);g.x0=p.x;g.y0=p.y}
 else if(g.mode==="seek"){const d=Play.dur(),t=clamp(0,g.v+(p.x-g.x0)/g.w*Math.min(d,Math.max(90,d*.15)),d);Play.pre=t;Play.paint(t);const s=Math.round(t-g.v);hint(`${s<0?"−":"+"}${fmt(Math.abs(s))}  (${fmt(t)})`,0)}});
const up=e=>{Zoom.p.delete(e.pointerId);if(!g||e.pointerId!==g.id)return;const o=g;g=null;clearTimeout(o.t);const p=loc(e),off=e.type==="pointercancel";
 if(o.mode==="fast"){Play.rate=o.r;Play.setRate(o.r);$("#hint").hidden=true;return}if(o.mode==="seek"){const t=Play.pre;Play.pre=null;if(!off&&!o.multi)Play.seek(t);return hint($("#hint").textContent,300)}if(GN[o.mode]){hT=setTimeout(()=>$("#hint").hidden=true,600);return}
 if(off||o.multi||o.mode==="none"||o.mode==="pan")return;if(o.mode==="down"){if(S.gDown&&p.y-o.y>90)Play.close();return}
 if(Play.locked)return Play.ctl();const X=p.x/p.w;if(S.gDbl&&tapT&&Math.abs(X-tapX)<.25&&(X<.4||X>.6)){clearTimeout(tapT);tapT=null;const s=X<.5?-S.skip:S.skip;Play.seek(Play.m.currentTime+s);hint(`${s>0?"+":"−"}${S.skip}초`);return}if(tapT)clearTimeout(tapT);tapX=X;tapT=setTimeout(()=>{tapT=null;Play.ctl(!C.classList.contains("on"))},S.gDbl?260:0)};P.addEventListener("pointerup",up);P.addEventListener("pointercancel",up);
addEventListener("keydown",e=>{if(P.hidden||!$("#sh").hidden)return;const k=e.key;if(k===" "){e.preventDefault();Play.toggle()}if(k==="ArrowLeft")Play.seek(Play.m.currentTime-S.skip);if(k==="ArrowRight")Play.seek(Play.m.currentTime+S.skip);if(k==="Escape")Play.close()});
