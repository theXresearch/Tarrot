"use strict";
/* 재생 엔진. 소리와 화면을 실제로 내는 일만 한다. 버튼·목록·설정 화면은 모르고, 바뀐 일은 on.*으로 알린다 (Video.js 10과 같은 나눔: 매체 / 상태 / 화면).

   지켜야 할 iPhone 규칙. WebKit 소스(2026-12-31 main)에서 확인:
   1. 소리 있는 <video>는 화면이 꺼지면 페이지 코드가 돌기도 전에 멈춘다 (MediaSessionManagerIOS: VideoAudio = SuspendedUnderLock). <audio>에는 그 제한이 없다.
   2. 숨은 페이지에서 '새로 시작'하는 소리는 거부될 수 있지만, 이미 돌고 있는 것의 음소거를 푸는 것은 된다 (startingAudiblePlaybackWhileHiddenRequiresUserGesture).
      → 그래서 au는 보는 동안에도 소리 없이 늘 돌고 있어야 한다.
   3. 소리 있는 <video>가 시작될 때 WebKit이 다른 재생기를 멈춘다. 음소거된 au도 멈춘다 (enforceConcurrentPlaybackRestriction). → 곧바로 다시 돌린다: shadow()
   4. 화면이 켜지면 WebKit이 <video>를 스스로 다시 튼다 (mayResumePlayback). 잠금 화면에서 멈춘 영상이 저절로 살아나지 않게 막는다.
   5. 소리를 Web Audio에 통과시키면 iPhone에서 자주 사라진다. 쓰지 않는다. 음량은 폰 버튼으로.

   상태 st: idle 없음 → load 여는 중 → play ⇄ pause, play → fix 다시 잇는 중 → play, end 끝, fail 못 엶
   m: 지금 소리와 시간을 맡은 쪽. 보는 동안은 vd 하나가 화면과 소리를 함께 내므로 어긋날 수 없다. 화면이 꺼진 동안만 au */
const vd=$("#vd"),au=$("#au");try{if(navigator.audioSession)navigator.audioSession.type="playback"}catch(e){}
const pip=()=>vd.webkitPresentationMode==="picture-in-picture"||document.pictureInPictureElement===vd;

/* 재생 기록: 폰에서 무슨 일이 있었는지 남긴다. 기능 점검 화면에 나온다 */
const Log={l:kv.get("log",[]),add(k,x=""){this.l.push([Date.now(),k,String(x).slice(0,60)]);this.l=this.l.slice(-60);kv.set("log",this.l)},
 last(n){return this.l.slice(-n).reverse().map(([t,k,x])=>`${new Date(t).toLocaleTimeString("ko-KR",{hour:"numeric",minute:"2-digit",second:"2-digit"})} ${k}${x?" · "+x:""}`)}};

const Eng={st:"idle",m:vd,url:null,get:null,gen:0,want:false,rate:1,at:0,t:0,known:false,tries:0,busy:false,
 auOk:true,vdBad:false,byUser:false,denied:false,cutAt:0,hidAt:0,again:false,homeAt:0,shAt:0,
 wt:-1,moveAt:0,tickAt:0,fixAt:0,joinAt:0,auFix:0,lead:.06,off:0,jump:0,fix:0,
 on:{state(){},meta(){},time(){},paint(){},play(){},stop(){},end(){},fail(){},blocked(){}},
 set(s){if(this.st!==s){this.st=s;this.on.state(s)}},
 back:()=>document.hidden&&S.bg&&!pip(),
 pos(){return this.at||this.m.currentTime||this.t},

 /* 열고 닫기 */
 bless(){for(const e of[au,vd])if(!e.src)e.load()}, // 손가락으로 누른 순간에 불러야 뒤에 저절로 트는 것이 허락된다
 open({file,get,at=0,rate=1,known=false}){this.unload();this.get=get;this.rate=rate;this.at=this.t=at;this.known=known;this.set("load");this.attach(file)},
 attach(file){this.gen++;if(this.url)URL.revokeObjectURL(this.url);this.url=URL.createObjectURL(file);this.auOk=true;this.vdBad=this.denied=false;this.joinAt=this.fix=0;this.m=this.back()?au:vd;vd.src=this.url;if(S.bg)au.src=this.url;this.hush();vd.load();if(S.bg)au.load();this.hush();this.wt=-1;this.moveAt=Date.now()},
 unload(){this.gen++;this.want=this.busy=this.denied=false;this.tries=this.cutAt=0;for(const e of[au,vd]){e.pause();e.removeAttribute("src")}if(this.url)URL.revokeObjectURL(this.url);this.url=null;this.get=null;this.set("idle")},

 /* 조작 */
 play(){if(!this.url)return;this.want=true;this.byUser=this.denied=false;this.cutAt=0;if(this.back()&&this.m===vd&&this.auOk&&au.readyState>0)this.toAu();
  const m=this.m,n=this.gen;this.hush();m.playbackRate=this.rate;this.moveAt=Date.now();const p=m.play();if(p)p.catch(e=>{if(n!==this.gen||m!==this.m||e.name!=="NotAllowedError")return;Log.add("iPhone이 재생을 막음");if(document.hidden){this.denied=true;return}this.want=false;this.set("pause");this.on.blocked()});
  if(m===au&&!document.hidden)vd.play().catch(()=>{});this.on.paint()},
 pause(){this.want=false;this.byUser=true;vd.pause();au.pause();if(this.url)this.set("pause");this.on.stop();this.on.paint()},
 seek(t){const m=this.m,d=m.duration;if(!d)return;this.t=m.currentTime=clamp(0,t,d-.3);this.moveAt=Date.now();const o=m===au?vd:au;if(o.readyState>0)o.currentTime=m.currentTime;this.on.paint()},
 setRate(r){this.rate=r;vd.playbackRate=au.playbackRate=r},

 /* 소리는 언제나 m에서만 난다. WebKit은 파일을 새로 열 때 음소거를 풀어 버리는 일이 있어 계속 확인한다 */
 hush(){const a=this.m===au;if(vd.muted!==a)vd.muted=a;if(au.muted===a)au.muted=!a},
 shadow(){const n=Date.now();if(this.m!==vd||!S.bg||!this.auOk||!this.want||vd.paused||vd.readyState<3||!au.paused||au.readyState<1||n-this.shAt<90)return;this.shAt=n;au.play().catch(()=>{})},

 /* 화면이 꺼짐 → 켜짐 */
 toAu(){const t=this.at||vd.currentTime;this.m=au;this.joinAt=0;if(au.readyState<1)this.at=t;else if(Math.abs(au.currentTime-t)>.4)au.currentTime=t;this.hush();au.playbackRate=this.rate},
 away(){const on=!!this.url&&(this.want||!this.byUser&&Date.now()-this.cutAt<3000);if(!on)return false;this.hidAt=Date.now();this.again=false;if(!S.bg||pip()||!this.auOk||this.m===au)return true;
  const run=!au.paused;this.want=true;this.toAu();if(!run)au.play().catch(()=>{this.denied=true});Log.add("화면 꺼짐",run?"소리 이어받음":"소리를 새로 켬");return true},
 home(){this.homeAt=this.moveAt=Date.now();this.hidAt=0;if(!this.url)return;if(this.vdBad)return void this.rescue("화면 쪽 오류",true);if(this.m===au){this.joinAt=Date.now();if(vd.readyState>0)vd.currentTime=au.currentTime+(au.paused?0:this.lead)}if(this.denied)this.play()},

 /* 250ms마다: 음소거 확인 → 멎었는지 감시 → 두 재생기 맞추기 */
 tick(){this.hush();const now=Date.now();if(!this.url){this.tickAt=now;return}this.watch(now);if(this.busy||document.hidden&&!pip())return;this.m===vd?this.follow(now):this.join(now)},
 follow(now){ // 뒤따르는 au(음소거)는 조금 어긋나도 상관없다. 크게 벌어질 때만 옮긴다
  if(!S.bg||!this.auOk){if(!au.paused)au.pause();return}if(!au.getAttribute("src")){au.src=this.url;this.hush();au.load();this.hush();return}if(au.readyState<1)return;if(Math.abs(au.playbackRate-this.rate)>.001)au.playbackRate=this.rate;this.shadow();if(!this.want&&!au.paused)au.pause();
  if(Math.abs(au.currentTime-vd.currentTime)>.35&&!au.seeking&&!vd.seeking&&now-this.auFix>2500){this.auFix=now;au.currentTime=vd.currentTime+(vd.paused?0:.1)}},
 join(now){ // 돌아온 직후: 화면이 소리를 따라잡아 맞는 순간 vd 하나로 돌려준다
  if(!this.joinAt)this.joinAt=now;if(vd.readyState<1){if(now-this.joinAt>6000)this.rescue("화면이 안 열림",true);return}const d=vd.currentTime-au.currentTime,x=Math.abs(d);const done=()=>{this.m=vd;this.joinAt=this.fix=0;vd.playbackRate=this.rate;this.hush();this.on.paint()};
  if(au.paused){if(x>.05&&!vd.seeking)vd.currentTime=au.currentTime;if(!vd.paused)vd.pause();if(!vd.seeking)done();return}
  if(!vd.seeking&&!vd.paused&&vd.readyState>2&&(x<.07||now-this.joinAt>2500))return done();
  if(!vd.seeking&&!vd.paused){if(this.jump&&now-this.jump>900){this.jump=0;if(x<.6)this.lead=clamp(0,this.lead-d,.6)} // 옮기는 데 걸리는 시간은 기기마다 달라, 맞춘 뒤 남은 차이로 배운다
   this.off=x>.08?this.off+1:0;if(!this.jump&&(x>.3||this.off>8)){this.off=0;this.fix=0;this.jump=now;vd.currentTime=au.currentTime+this.lead*this.rate}else if(!this.jump)this.fix=x<.02||this.fix*d>0?0:this.fix||(x>.045?(d>0?-.05:.05):0)}
  const r=this.rate*(1+(this.fix||0));if(Math.abs(vd.playbackRate-r)>.001)vd.playbackRate=r;if(vd.paused&&!vd.ended)vd.play().catch(()=>{})},

 /* 재생 중이어야 하는데 시간이 가지 않으면 고친다. 앱이 잠들었다 깬 직후(tick 사이가 벌어짐)는 세지 않는다 */
 watch(now){const m=this.m,t=m.currentTime,slept=now-this.tickAt>2000;this.tickAt=now;
  if(t!==this.wt||!this.want||slept||this.busy||m.ended||this.denied){if(t!==this.wt&&this.wt>=0&&this.want&&!m.paused&&!m.seeking&&!this.at){this.t=t;this.known=true;if(!this.busy)this.set("play");if(this.tries&&now-this.fixAt>1e4)this.tries=0}this.wt=t;this.moveAt=now;return}
  if(now-this.moveAt>(m.readyState<1?8000:4000))this.rescue("끊김")},
 /* 고치는 순서: 그 자리에서 다시 틀기 → 저장소에서 파일을 새로 꺼내 이어 틀기 → 그래도 안 되면 알림. 한 번이라도 나온 영상은 '못 여는 영상'으로 보지 않는다 */
 async rescue(why,hard){if(this.busy||!this.url||this.st==="fail")return;const t=this.pos(),m=this.m;this.tries++;this.fixAt=this.moveAt=Date.now();if(this.tries>(this.known?4:1)){Log.add("못 고침",why);this.want=false;this.set("fail");return this.on.fail(this.known)}
  Log.add("다시 이음",`${why} ${fmt(t)} (${this.tries}번째)`);if(!hard&&this.tries===1){this.set("fix");m.currentTime=t+.05;m.play().catch(()=>{});return}
  this.busy=true;this.set("fix");const n=this.gen;let f=null;try{f=await this.get()}catch(e){}if(n!==this.gen)return;this.busy=false;if(!f){this.want=false;this.set("fail");return this.on.fail(this.known)}
  this.at=this.t=t;this.attach(f);if(this.want)this.play()}};

for(const m of[au,vd]){const mine=f=>e=>{if(Eng.m===m&&Eng.url)f(e)};
 m.addEventListener("loadedmetadata",()=>{if(!Eng.url)return;m.playbackRate=Eng.rate;if(Eng.at)m.currentTime=Eng.at;Eng.on.meta(m,m===Eng.m)});
 m.addEventListener("timeupdate",mine(()=>{const t=m.currentTime;if(t>0&&Math.abs(t-Eng.at)<30)Eng.at=0;Eng.on.time(t)}));
 m.addEventListener("play",mine(()=>{if(m.paused)return;if(Eng.byUser&&Date.now()-Eng.homeAt<2500){m.pause();return}Eng.want=true;Eng.byUser=false;Eng.on.play()}));
 m.addEventListener("playing",mine(()=>Eng.shadow()));
 m.addEventListener("ended",mine(()=>{Eng.set("end");Eng.on.end()}));
 // 화면이 꺼질 때 iPhone이 먼저 멈추고 나중에 '꺼짐'을 알린다. 직접 누른 멈춤이 아니면 잠깐 기다리고, 그 뒤 3초 안에 꺼짐이 오면 away()가 이어받는다
 m.addEventListener("pause",e=>{if(!Eng.url)return;if(m!==Eng.m){if(m===au)setTimeout(()=>Eng.shadow(),0);return}Eng.on.paint();if(m.ended||m.error)return;const n=Eng.gen,stop=()=>{if(n!==Eng.gen||Eng.m!==m||!m.paused||m.ended||Eng.busy)return;Eng.want=false;(m===au?vd:au).pause();Eng.set("pause");Eng.on.stop()};
  if(Eng.byUser||!Eng.want)return stop();Eng.cutAt=Date.now();if(m===au&&Eng.hidAt&&!Eng.again&&Date.now()-Eng.hidAt<2500){Eng.again=true;return void m.play().catch(stop)}setTimeout(()=>{if(!Eng.byUser)stop()},400)});
 m.addEventListener("error",()=>{if(!Eng.url||!m.getAttribute("src")||!m.error)return;Log.add(m===au?"소리 쪽 오류":"화면 쪽 오류","코드 "+m.error.code);if(m===Eng.m)Eng.rescue("오류 "+m.error.code,true);else if(m===au)Eng.auOk=false;else if(document.hidden)Eng.vdBad=true;else Eng.rescue("화면 쪽 오류",true)});
 for(const n of["volumechange","loadstart","loadedmetadata","play","playing"])m.addEventListener(n,()=>Eng.hush())}
vd.addEventListener("webkitpresentationmodechanged",()=>Eng.tick());setInterval(()=>Eng.tick(),250);
