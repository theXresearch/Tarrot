"use strict";
/* ---------- 재생 ----------
 iOS는 잠금 상태에서 곡이 "끝나면" 오디오 세션을 닫고 다음 play()를 막는다.
 그래서 loop=true로 끝남을 없애고, 0초로 되돌아가는 순간(seeking)에 미리 준비한 다음 곡으로 바꾼다. */
const au=$("#au");au.loop=true;try{if(navigator.audioSession)navigator.audioSession.type="playback"}catch(e){}
const P={q:[],i:-1,shuffle:kv.get("shuffle",false),repeat:kv.get("repeat","all"),rate:kv.get("rate",1),sleep:0,sleepEnd:false};
let last=0,from=0,own=null,counted=false,fails=0,want=false,tok=0,curId=null;
// 파일형 Blob의 주소는 메모리를 쓰지 않는다. 저장소가 끊기면(epoch 증가) 모든 주소가 죽으므로 새로 만든다
const urls=new Map(),types=new Map(),loading=new Map();let epoch=0;function url(id){if(Live.has(id)){const u=Live.get(id).url;urls.set(id,u);return Promise.resolve(u)}if(urls.has(id))return Promise.resolve(urls.get(id));if(loading.has(id))return loading.get(id);
 const ep=epoch,p=Files.blob(id).then(b=>ep===epoch?b:Files.blob(id)).then(b=>{const u=URL.createObjectURL(b);urls.set(id,u);types.set(id,b.type);return u}).finally(()=>loading.delete(id));loading.set(id,p);return p}
const drop=id=>{if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id)}};
// 다음 곡이 준비될 때까지 무음을 돌려 iOS가 앱을 재우지 않게 한다
const quiet=(()=>{const n=16000,b=new Uint8Array(44+n),d=new DataView(b.buffer),w=(o,t)=>[...t].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));b.fill(128,44);w(0,"RIFF");d.setUint32(4,36+n,true);w(8,"WAVEfmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,8000,true);d.setUint16(32,1,true);d.setUint16(34,8,true);w(36,"data");d.setUint32(40,n,true);let s="";for(const x of b)s+=String.fromCharCode(x);return"data:audio/wav;base64,"+btoa(s)})();
Files.onLost(()=>{epoch++;urls.clear();loading.clear();gen++;setTimeout(()=>{if(curId&&!lazy&&!holding)prepare()},1500)});
let holding=false,broken=false;function hold(){if(holding)return Promise.resolve();holding=true;au.pause();au.src=quiet;au.loop=true;const p=au.play();return Promise.race([p.catch(e=>{if(e.name!=="AbortError"){broken=true;log("Silence hold failed "+e.name)}}),nap(1500)])}
const cur=()=>trk(curId);
// Radio plays outside the song queue, so the queue and position of the last song stay saved
const onRadio=()=>!!(cur()&&cur().live),saveQ=()=>{if(!onRadio())kv.set("q",{q:P.q,i:P.i})},savePos=c=>{if(!onRadio())kv.set("pos",c)};
function savedSong(){const s=kv.get("q",null),id=s&&s.q&&s.q[s.i];return id&&T.has(id)&&!T.get(id).aside?T.get(id):null}
function backToSongs(){const t=savedSong();if(!t)return;const at=kv.get("pos",0);P.q=kv.get("q").q.filter(i=>T.has(i));base=[...P.q];jump(P.q.indexOf(t.id),true,at)}
function peek(d,i=P.i){const n=P.q.length;if(!n)return-1;let j=i;for(let k=0;k<n;k++){j+=d;if(j>=n){if(P.repeat==="off")return-1;j=0}if(j<0){if(P.repeat==="off")return 0;j=n-1}const t=trk(P.q[j]);if(!t||!t.bad)return j}return-1}
let gen=0;async function prepare(){if(!curId)return;const g=++gen,keep=[curId];for(const d of[1,2,-1]){const n=peek(1),j=d===2?(n<0?-1:peek(1,n)):peek(d),id=P.q[j];if(j<0||!id||keep.includes(id))continue;if(d!==1&&Files.isOld(id))continue;keep.push(id)}
 for(const id of[...urls.keys()])if(!keep.includes(id))drop(id);
 for(const id of keep){if(g!==gen)return;try{await url(id);const t=T.get(id);if(id!==curId&&t&&!t.chk&&!Files.isOld(id)){const ok=await Media.verify(t);if(g!==gen)return;if(ok===false)return prepare();if(ok&&t.mt!==types.get(id)&&id!==curId){drop(id);await url(id)}}}catch(e){log("Preload failed "+(trk(id)?.title||"")+" "+e.name)}}}
const why=()=>au.error?` (${au.error.code} ${au.error.message||""})`:"";
function start(id,u,play,at,again){const auto=play==="auto",my=tok;holding=false;lazy=false;curId=id;counted=false;last=0;own=null;from=at||0;P.ab=null;want=!!play;au.pause();au.src=u;au.loop=true;au.defaultPlaybackRate=au.playbackRate=P.rate;au.preservesPitch=P.pitch!==false;
 if(at)au.addEventListener("loadedmetadata",()=>{if(curId!==id||holding)return;own=at;au.currentTime=at},{once:true});
 if(play){const p=au.play();if(p)p.then(()=>{fails=0;broken=false;if(auto)log("Auto-advanced: "+trk(id)?.title)}).catch(async e=>{if(e.name==="AbortError"||my!==tok)return;log("Play failed: "+trk(id)?.title+" "+e.name+why());
  if(e.name!=="NotSupportedError"){broken=document.hidden;want=broken;paint();return}
  await hold();if(my!==tok)return;drop(id);if(!again){try{const n=await url(id);if(my===tok)start(id,n,play,at,true)}catch(x){if(my===tok)skip()}return}skip()})}
 meta();paint();saveQ();prepare()}
function skip(){if(++fails<Math.min(5,P.q.length)){toast(L("Skipping a file that can't play"));go(1,true)}else{holding=false;want=false;au.pause();paint()}}
async function jump(j,play=true,at=0){if(j<0||j>=P.q.length)return;const id=P.q[j],my=++tok,lt=trk(id);if(lt&&lt.live)at=0;if(!at&&lt&&kv.get("resume",true)&&lt.dur>(lt.kind==="v"?600:LONG)&&lt.at>30&&lt.at<lt.dur-60&&id!==curId){at=lt.at;toast(L("Resumed at {t}",{t:fmt(at)}))}P.i=j;if(urls.has(id))return start(id,urls.get(id),play,at);
 if(play&&(play==="auto"||document.hidden)){log("Not ready, holding with silence: "+trk(id)?.title);hold()}
 for(let n=0;n<6;n++){try{const u=await url(id);if(my===tok)start(id,u,play,at);return}catch(e){if(my!==tok)return;log("File read failed "+(n+1)+": "+(e.message||e.name));if(!document.hidden&&n>0)break;await nap(1500);if(my!==tok)return}}
 toast(L("Couldn't open the file"));if(play)skip()}
function go(d,auto){const ct=cur();if(!auto&&ct&&ct.ch&&ct.ch.length>1){const c=lazy?resume:au.currentTime,i=chapAt(ct,c),n=d>0?i+1:i>=0&&c-ct.ch[i][0]>3?i:i-1;if(n>=0&&n<ct.ch.length)return seek(ct.ch[n][0])}if(d<0&&!auto&&au.currentTime>3&&!cur()?.live){seek(0);return}const j=peek(d);if(j<0){stopEnd();return}if(P.q.length===1&&!auto){if(cur()?.live)return jump(0,true);seek(0);if(want)au.play();return}jump(j,auto?"auto":true)}
function stopEnd(){want=false;au.pause();seek(0);paint()}
let chNow=-1;function ended(){const t=cur();if(t&&t.at){t.at=0;save(t)}if(P.sleepEnd){P.sleepEnd=false;log("Sleep timer ended");return stopEnd()}if(P.repeat==="one"||P.q.length===1&&P.repeat==="all"){counted=false;last=0;if(au.paused)au.play();return}go(1,true)}
function seek(s){if(lazy){resume=s;return tick()}own=s;last=s;au.currentTime=s;pos()}
// 곡의 끝 = 우리가 옮기지 않았는데 처음으로 돌아간 순간. 길이(duration)는 mp3에서 추정값일 수 있어 판단에 쓰지 않는다
au.addEventListener("seeking",()=>{if(holding)return;const to=au.currentTime,mine=own!==null&&Math.abs(to-own)<1;own=null;if(mine||!(last>3&&to<1.5&&last-to>2)){last=to;return}last=to;ended()});
// 멈춤 처리는 이 한 곳에서만 한다. 오류가 났거나 재생 중인데 9초 동안 진행이 없으면: 첫 번째는 그 자리에서 다시 열고, 같은 곡에서 또 그러면 다음 곡
let badId=null,badAt=0,seenAt=-1,still=0;function trouble(msg){if(holding||lazy||!curId||!want)return;const again=badId===curId&&Date.now()-badAt<9e4;badId=curId;badAt=Date.now();still=0;log(msg+(again?", skipping: ":", reopening: ")+cur()?.title+why());if(again){++tok;const t=T.get(curId);if(t&&isV(t)||P.q.length===1&&t){want=false;holding=false;au.pause();paint();return Insp.explain(t).then(()=>{if(P.q.length>1&&peek(1)>=0&&(document.hidden||$("#sh").hidden))go(1,true)})}return skip()}drop(curId);jump(P.i,"auto",last>1?last:from)}
au.addEventListener("error",()=>{if(last>0&&au.getAttribute("src"))trouble("Playback error")});
setInterval(()=>{if(holding||lazy||!want||au.paused||!curId){still=0;return}const c=au.currentTime;still=c===seenAt?still+1:0;seenAt=c;if(still>=3)trouble("Playback stalled")},3000);
au.addEventListener("ended",()=>{if(!holding)ended()});
au.addEventListener("timeupdate",()=>{if(au.seeking||holding)return;const c=au.currentTime;last=c;
 if(P.sleep&&Date.now()>P.sleep){P.sleep=0;want=false;au.pause();log("Sleep timer ended")}
 const t=cur();if(t&&!counted&&c>Math.min(30,(au.duration||60)/2)){counted=true;t.plays++;t.last=Date.now();save(t)}
 if(!document.hidden)tick();if((c|0)%5===0)savePos(c);const lt=cur();if(lt&&lt.dur>(lt.kind==="v"?600:LONG)){if(Math.abs(c-(lt.at||0))>15){lt.at=Math.floor(c);save(lt)}const ci=chapAt(lt,c);if(ci!==chNow){chNow=ci;meta();if(!document.hidden)paint()}}});
au.addEventListener("loadedmetadata",()=>{const t=cur();if(holding)return;if(t&&isFinite(au.duration)&&!t.dur){t.dur=au.duration;save(t)}pos();tick()});
au.addEventListener("playing",()=>{hands();pos();paint()});
au.addEventListener("play",()=>paint());au.addEventListener("pause",()=>{if(holding)return;if(!au.seeking)pos();paint();savePos(au.currentTime)});
let resume=0,lazy=false;function wake(){lazy=false;jump(P.i,true,resume)}
function toggle(){if(!curId)return;if(lazy)return wake();if(au.paused&&cur()?.live)return jump(P.i,true);if(au.paused){want=true;au.play().catch(e=>{log("Resume failed "+e.name);jump(P.i,true,last)})}else{want=false;au.pause()}}
const MS=navigator.mediaSession;
function hands(){if(!MS)return;const H={play:()=>{want=true;au.play().catch(e=>log("Lock screen play failed "+e.name))},pause:()=>{want=false;au.pause()},nexttrack:()=>{log("Next button");go(1)},previoustrack:()=>{log("Previous button");go(-1)},seekto:d=>seek(d.seekTime),seekbackward:null,seekforward:null};for(const k in H)try{MS.setActionHandler(k,H[k])}catch(e){}}
function pos(){if(!MS||holding)return;try{if(isFinite(au.duration)&&au.duration>0)MS.setPositionState({duration:au.duration,position:Math.min(au.currentTime,au.duration),playbackRate:P.rate})}catch(e){}try{MS.playbackState=au.paused?"paused":"playing"}catch(e){}}
const chapName=t=>{const i=chapAt(t,lazy?resume:au.currentTime);return i>=0?t.ch[i][1]:""};
async function meta(){const t=cur();if(!t||!MS||!self.MediaMetadata)return;const m=a=>{MS.metadata=new MediaMetadata({title:chapName(t)||t.title,artist:chapName(t)?t.title:t.artist||UNK(),album:t.album,artwork:a?[{src:a,sizes:"512x512",type:"image/jpeg"}]:[{src:"muxic-512.png",sizes:"512x512",type:"image/png"}]})};m(artC.get(t.art)||"");if(t.art&&!artC.get(t.art)){const a=await art(t.art);if(curId===t.id&&a)m(a)}}
const mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
let base=[];function playIds(ids,id,sh){if(!ids.length)return;const bt=T.get(id||(ids.length===1?ids[0]:""));if(bt&&/^vi:/.test(bt.bad||""))return Insp.show(bt);base=[...ids];if(sh!==undefined){P.shuffle=sh;kv.set("shuffle",sh)}
 if(P.shuffle){const f=id||ids[Math.random()*ids.length|0];P.q=[f,...mix(ids.filter(x=>x!==f))];jump(0)}else{P.q=[...ids];jump(id?ids.indexOf(id):0)}}
function setShuffle(){P.shuffle=!P.shuffle;kv.set("shuffle",P.shuffle);if(!base.length)base=[...P.q];if(P.shuffle)P.q=[curId,...mix(P.q.filter(x=>x!==curId))];else{const s=new Set(P.q);P.q=base.filter(x=>s.has(x));for(const x of s)if(!P.q.includes(x))P.q.push(x)}P.i=Math.max(0,P.q.indexOf(curId));saveQ();prepare();paint()}
