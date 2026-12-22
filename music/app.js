"use strict";
const VER="1.0";
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const I={note:'<svg viewBox="0 0 24 24"><path d="M9 4v10.6A3.5 3.5 0 1 0 11 18V8h7V4z"/></svg>',play:'<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg>',next:'<svg viewBox="0 0 24 24"><path d="M4 5v14l10-7zm11 0h3v14h-3z"/></svg>',prev:'<svg viewBox="0 0 24 24"><path d="M20 5v14l-10-7zM6 5h3v14H6z"/></svg>',
shuffle:'<svg viewBox="0 0 24 24"><path d="M16 3l5 4-5 4V8h-2.5l-7 10H3v-2h2.500l7-10H16zM3 6h3.500l2.200 3.100-1.200 1.800L5.500 8H3zm9.500 8.900 1.100 1.100H16v-3l5 4-5 4v-3h-3.400l-1.500-1.500z"/></svg>',rep:'<svg viewBox="0 0 24 24"><path d="M7 7h9v3l5-4-5-4v3H5v7h2zm10 10H8v-3l-5 4 5 4v-3h11v-7h-2z"/></svg>',rep1:'<svg viewBox="0 0 24 24"><path d="M7 7h9v3l5-4-5-4v3H5v7h2zm10 10H8v-3l-5 4 5 4v-3h11v-7h-2zM11 9h2v6h-1.600v-4.300H10V9.500z"/></svg>',
heart:'<svg viewBox="0 0 24 24"><path d="M12 21 3.600 12.600a5.300 5.300 0 0 1 7.500-7.500l.9.9.9-.9a5.300 5.300 0 0 1 7.500 7.500zm0-2.800 7-7a3.300 3.300 0 0 0-4.700-4.700L12 8.800 9.700 6.500A3.300 3.300 0 0 0 5 11.200z"/></svg>',heartOn:'<svg viewBox="0 0 24 24"><path d="M12 21 3.600 12.600a5.300 5.300 0 0 1 7.500-7.500l.9.9.9-.9a5.300 5.300 0 0 1 7.500 7.500z"/></svg>',more:'<svg viewBox="0 0 24 24"><path d="M5 10h4v4H5zm5 0h4v4h-4zm5 0h4v4h-4z"/></svg>',
disc:'<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>',man:'<svg viewBox="0 0 24 24"><path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 20c0-4 4-6 8-6s8 2 8 6z"/></svg>',dir:'<svg viewBox="0 0 24 24"><path d="M3 5h7l2 2h9v12H3z"/></svg>',list:'<svg viewBox="0 0 24 24"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z"/></svg>'};
/* ---------- 저장소 ---------- */
let db;const openDB=()=>new Promise((ok,no)=>{const r=indexedDB.open("xmusic",1);r.onupgradeneeded=()=>{for(const n of["tracks","files","art","lists"])r.result.createObjectStore(n)};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const rq=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const get=(s,k)=>rq(db.transaction(s).objectStore(s).get(k)),all=s=>rq(db.transaction(s).objectStore(s).getAll());
const tx=(ss,fn)=>new Promise((ok,no)=>{const t=db.transaction(ss,"readwrite");t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error||new Error("저장 실패"));fn(n=>t.objectStore(n))});
const save=t=>tx(["tracks"],s=>s("tracks").put(t,t.id)).catch(()=>{});
const kv={get(k,d){try{const v=localStorage.getItem("xm."+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem("xm."+k,JSON.stringify(v))}catch(e){}}};
let T=new Map(),lists=[];
/* ---------- 공통 ---------- */
const fmt=s=>{s=Math.max(0,Math.floor(s||0));const h=s/3600|0,m=(s%3600)/60|0;return(h?h+":"+String(m).padStart(2,"0"):m)+":"+String(s%60).padStart(2,"0")};
const mb=n=>n>1e9?(n/1e9).toFixed(1)+" GB":Math.round(n/1e6)+" MB";
const cmp=new Intl.Collator("ko",{numeric:true,sensitivity:"base"}).compare;
let tt;function toast(s){const e=$("#toast");e.textContent=s;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,3000)}
function sheet(html){$("#sh>div").innerHTML=html;$("#sh>div").scrollTop=0;$("#sh").hidden=false;return $("#sh>div")}
const shut=()=>{$("#sh").hidden=true};$("#sh").onclick=e=>{if(e.target.id==="sh")shut()};
function ask(title,val,cb){const d=sheet(`<h3>${esc(title)}</h3><input type="text" value="${esc(val)}"><button class="btn p">저장</button><button class="btn">취소</button>`);const i=$("input",d);i.focus();const b=$$(".btn",d);b[0].onclick=()=>{const v=i.value.trim();if(v){shut();cb(v)}};b[1].onclick=shut}
function sure(title,msg,yes,cb){const d=sheet(`<h3>${esc(title)}</h3><p>${esc(msg)}</p><button class="btn d">${esc(yes)}</button><button class="btn">취소</button>`);const b=$$(".btn",d);b[0].onclick=()=>{shut();cb()};b[1].onclick=shut}
const artC=new Map();async function art(k){if(!k)return"";if(artC.has(k))return artC.get(k);const v=await get("art",k).catch(()=>"")||"";if(artC.size>300)artC.delete(artC.keys().next().value);artC.set(k,v);return v}
const artIO=new IntersectionObserver(es=>es.forEach(async e=>{if(!e.isIntersecting)return;artIO.unobserve(e.target);paintArt(e.target,e.target.dataset.k)}),{rootMargin:"300px"});
async function paintArt(el,k,ic=I.note){el.dataset.k=k||"";const v=await art(k);if(el.dataset.k!==(k||""))return;el.style.backgroundImage=v?`url("${v}")`:"";if(v)el.innerHTML="";else if(!el.firstElementChild)el.innerHTML=ic}
/* ---------- 가져오기 ---------- */
const EXT=/\.(mp3|m4a|aac|flac|wav|aiff?|caf|ogg|opus)$/i;let importing=false;
async function thumb(pic){const u=URL.createObjectURL(pic);try{const im=new Image();im.src=u;await im.decode();const n=Math.min(512,Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=c.height=n;const s=Math.min(im.width,im.height);c.getContext("2d").drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,n,n);return c.toDataURL("image/jpeg",.82)}finally{URL.revokeObjectURL(u)}}
async function hash(b){let h=2166136261;for(const x of new Uint8Array(await b.slice(0,20000).arrayBuffer()))h=Math.imul(h^x,16777619);return(h>>>0).toString(36)+b.size}
async function importFiles(fl){if(importing)return toast("이미 가져오는 중입니다");const files=[...fl],au=files.filter(f=>EXT.test(f.name)&&!f.name.startsWith("._")),lrc=files.filter(f=>/\.lrc$/i.test(f.name));
 if(!au.length&&!lrc.length)return toast("음악 파일을 찾지 못했습니다");
 importing=true;const box=$("#imp"),lab=$("span",box),pr=$("progress",box);box.hidden=false;
 try{navigator.storage&&navigator.storage.persist&&await navigator.storage.persist()}catch(e){}
 const have=new Set([...T.values()].map(t=>t.file+"|"+t.size));let ok=0,dup=0,bad=0,full=false;const arts=new Set();
 for(let i=0;i<au.length;i++){const f=au[i];lab.textContent=`가져오는 중 ${i+1} / ${au.length}  ${f.name}`;pr.value=i/au.length;const name=f.name.normalize("NFC");
  if(have.has(name+"|"+f.size)){dup++;continue}
  try{const g=await readTags(f),path=(f.webkitRelativePath||"").normalize("NFC").split("/").slice(0,-1).join("/"),base=name.replace(EXT,"");
   let ti=g.title,ar=g.artist;if(!ti){const m=/^(?:\d{1,3}[.\s_-]+)?(.+?)\s+-\s+(.+)$/.exec(base);if(m){ar=ar||m[1];ti=m[2]}else ti=base.replace(/^\d{1,3}[.\s_-]+(?=\D)/,"")||base}
   let k="",a=null;if(g.pic){try{k=await hash(g.pic);if(!arts.has(k)&&!(await get("art",k)))a=await thumb(g.pic);arts.add(k)}catch(e){k=""}}
   const t={id:crypto.randomUUID(),file:name,size:f.size,type:f.type,path,title:ti,artist:ar||"",albumArtist:g.albumArtist||"",album:g.album||"",genre:g.genre||"",year:g.year||"",no:g.no||0,dur:g.dur||0,art:k,lyrics:g.lyrics||"",added:Date.now()+i/1e4,plays:0,last:0,like:false};
   await tx(["tracks","files","art"],s=>{s("files").put(f,t.id);s("tracks").put(t,t.id);if(a)s("art").put(a,k)});
   T.set(t.id,t);have.add(name+"|"+f.size);ok++}
  catch(e){if(e&&e.name==="QuotaExceededError"){full=true;break}bad++;log("가져오기 실패: "+f.name+" "+(e&&e.message||e))}
  if(ok%25===24)render()}
 let ly=0;if(lrc.length){const by=new Map();for(const t of T.values()){const k=t.file.replace(EXT,"").toLowerCase();(by.get(k)||by.set(k,[]).get(k)).push(t)}
  for(const f of lrc){const m=by.get(f.name.normalize("NFC").replace(/\.lrc$/i,"").toLowerCase());if(m){try{const s=decodeText(await f.arrayBuffer());for(const t of m){t.lyrics=s;await save(t)}ly++}catch(e){}}}}
 box.hidden=true;importing=false;render();
 toast(full?`저장 공간이 부족해 ${ok}곡에서 멈췄습니다`:`${ok}곡 추가`+(dup?`, 중복 ${dup}곡 제외`:"")+(bad?`, 실패 ${bad}곡`:"")+(ly?`, 가사 ${ly}개`:""))}
for(const id of["fdir","ffile"])$("#"+id).onchange=e=>{const f=[...e.target.files];e.target.value="";if(f.length)importFiles(f)};
function addSheet(){const d=sheet(`<h3>음악 가져오기</h3><button class="btn p">폴더 통째로</button><button class="btn">파일 고르기</button><p>Google Drive, OneDrive, Dropbox도 됩니다. 그 앱이 설치되어 있으면 파일 선택 화면의 Browse에 나타납니다.</p><p>음악은 이 iPhone 안에만 저장되고 인터넷으로 올라가지 않습니다.</p>`);const b=$$(".btn",d);b[0].onclick=()=>{$("#fdir").click();shut()};b[1].onclick=()=>{$("#ffile").click();shut()}}
/* ---------- 재생 ----------
 iOS는 잠금 상태에서 곡이 "끝나면" 오디오 세션을 닫고 다음 play()를 막는다.
 그래서 loop=true로 끝남을 없애고, 0초로 되돌아가는 순간(seeking)에 미리 준비한 다음 곡으로 바꾼다. */
const au=$("#au");au.loop=true;try{if(navigator.audioSession)navigator.audioSession.type="playback"}catch(e){}
const P={q:[],i:-1,shuffle:kv.get("shuffle",false),repeat:kv.get("repeat","all"),rate:kv.get("rate",1),sleep:0,sleepEnd:false};
let last=0,manual=0,counted=false,fails=0,want=false,tok=0,curId=null;
const urls=new Map();async function url(id){if(urls.has(id))return urls.get(id);const b=await get("files",id);if(!b)throw new Error("파일 없음");if(urls.has(id))return urls.get(id);const u=URL.createObjectURL(b);urls.set(id,u);return u}
const cur=()=>T.get(curId);
function peek(d){const n=P.q.length;if(!n)return-1;let j=P.i+d;if(j>=n)return P.repeat==="off"?-1:0;if(j<0)return P.repeat==="off"?0:n-1;return j}
async function prepare(){const keep=new Set([curId]);for(const d of[1,-1]){const j=peek(d);if(j>=0)keep.add(P.q[j])}
 for(const id of keep)try{await url(id)}catch(e){}
 for(const[id,u]of urls)if(!keep.has(id)&&id!==curId){URL.revokeObjectURL(u);urls.delete(id)}}
const logs=kv.get("log",[]);function log(s){logs.push(new Date().toLocaleString("ko-KR",{month:"numeric",day:"numeric",hour:"numeric",minute:"2-digit",second:"2-digit"})+(document.hidden?" [잠금/백그라운드] ":" ")+s);if(logs.length>80)logs.splice(0,logs.length-80);kv.set("log",logs)}
function start(id,u,play,at){const auto=play==="auto";curId=id;counted=false;last=0;want=!!play;au.pause();au.src=u;au.loop=true;au.defaultPlaybackRate=au.playbackRate=P.rate;
 if(at)au.addEventListener("loadedmetadata",()=>{manual=Date.now();au.currentTime=at},{once:true});
 if(play){const p=au.play();if(p)p.then(()=>{fails=0;if(auto)log("다음 곡 자동 재생 성공")}).catch(e=>{if(e.name==="AbortError"||curId!==id)return;log("재생 실패 "+e.name);if(e.name==="NotSupportedError"&&++fails<5){toast("재생할 수 없는 파일이라 건너뜁니다");go(1,true)}else{want=false;paint()}})}
 meta();paint();kv.set("q",{q:P.q,i:P.i});prepare()}
function jump(j,play=true,at=0){if(j<0||j>=P.q.length)return;const id=P.q[j],my=++tok;P.i=j;if(urls.has(id))return start(id,urls.get(id),play,at);
 url(id).then(u=>{if(my===tok)start(id,u,play,at)}).catch(()=>{toast("파일을 열 수 없습니다");log("파일 열기 실패")})}
function go(d,auto){if(d<0&&!auto&&au.currentTime>3){seek(0);return}const j=peek(d);if(j<0){stopEnd();return}if(P.q.length===1&&!auto){seek(0);if(want)au.play();return}jump(j,auto?"auto":true)}
function stopEnd(){want=false;au.pause();seek(0);paint()}
function ended(){const t=cur();if(P.sleepEnd){P.sleepEnd=false;log("타이머 종료");return stopEnd()}if(P.repeat==="one"||P.q.length===1&&P.repeat==="all"){counted=false;last=0;if(au.paused)au.play();return}go(1,true)}
function seek(s){manual=Date.now();last=s;au.currentTime=s;pos()}
au.addEventListener("seeking",()=>{const to=au.currentTime;if(Date.now()-manual>700&&last>3&&to<1.5&&last-to>2&&au.duration-last<3){last=to;ended()}else last=to});
au.addEventListener("ended",ended);
au.addEventListener("timeupdate",()=>{if(au.seeking)return;const c=au.currentTime;last=c;
 if(P.sleep&&Date.now()>P.sleep){P.sleep=0;want=false;au.pause();log("타이머 종료")}
 const t=cur();if(t&&!counted&&c>Math.min(30,(au.duration||60)/2)){counted=true;t.plays++;t.last=Date.now();save(t)}
 if(!document.hidden)tick();if((c|0)%5===0)kv.set("pos",c)});
au.addEventListener("loadedmetadata",()=>{const t=cur();if(t&&isFinite(au.duration)&&Math.abs((t.dur||0)-au.duration)>1){t.dur=au.duration;save(t)}pos();tick()});
au.addEventListener("playing",()=>{hands();pos();paint()});
au.addEventListener("play",paint);au.addEventListener("pause",()=>{if(!au.seeking)pos();paint();kv.set("pos",au.currentTime)});
function toggle(){if(!curId)return;if(au.paused){want=true;au.play().catch(e=>{log("다시 재생 실패 "+e.name);jump(P.i,true,last)})}else{want=false;au.pause()}}
const MS=navigator.mediaSession;
function hands(){if(!MS)return;const H={play:()=>{want=true;au.play().catch(e=>log("잠금 화면 재생 실패 "+e.name))},pause:()=>{want=false;au.pause()},nexttrack:()=>{log("다음 버튼");go(1)},previoustrack:()=>{log("이전 버튼");go(-1)},seekto:d=>seek(d.seekTime),seekbackward:null,seekforward:null};for(const k in H)try{MS.setActionHandler(k,H[k])}catch(e){}}
function pos(){if(!MS)return;try{if(isFinite(au.duration)&&au.duration>0)MS.setPositionState({duration:au.duration,position:Math.min(au.currentTime,au.duration),playbackRate:P.rate})}catch(e){}try{MS.playbackState=au.paused?"paused":"playing"}catch(e){}}
async function meta(){const t=cur();if(!t||!MS||!self.MediaMetadata)return;const m=a=>{MS.metadata=new MediaMetadata({title:t.title,artist:t.artist||"알 수 없는 가수",album:t.album,artwork:a?[{src:a,sizes:"512x512",type:"image/jpeg"}]:[{src:"icon-512.png",sizes:"512x512",type:"image/png"}]})};m(artC.get(t.art)||"");if(t.art&&!artC.get(t.art)){const a=await art(t.art);if(curId===t.id&&a)m(a)}}
const mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
let base=[];function playIds(ids,id,sh){if(!ids.length)return;base=[...ids];if(sh!==undefined){P.shuffle=sh;kv.set("shuffle",sh)}
 if(P.shuffle){const f=id||ids[Math.random()*ids.length|0];P.q=[f,...mix(ids.filter(x=>x!==f))];jump(0)}else{P.q=[...ids];jump(id?ids.indexOf(id):0)}}
function setShuffle(){P.shuffle=!P.shuffle;kv.set("shuffle",P.shuffle);if(!base.length)base=[...P.q];if(P.shuffle)P.q=[curId,...mix(P.q.filter(x=>x!==curId))];else{const s=new Set(P.q);P.q=base.filter(x=>s.has(x));for(const x of s)if(!P.q.includes(x))P.q.push(x)}P.i=Math.max(0,P.q.indexOf(curId));kv.set("q",{q:P.q,i:P.i});prepare();paint()}
/* ---------- 화면 ---------- */
const TABS=[["songs","곡",I.note],["albums","앨범",I.disc],["artists","가수",I.man],["folders","폴더",I.dir],["lists","목록",I.list]];
let tab="songs",sub=null,io2,sort=kv.get("sort","title");
const SORT={title:["제목순",(a,b)=>cmp(a.title,b.title)],artist:["가수순",(a,b)=>cmp(a.artist||"힣",b.artist||"힣")||cmp(a.album,b.album)||a.no-b.no],added:["최근 추가순",(a,b)=>b.added-a.added],plays:["많이 들은 순",(a,b)=>b.plays-a.plays||cmp(a.title,b.title)]};
$("#nav").innerHTML=TABS.map(t=>`<button data-t="${t[0]}">${t[2]}${t[1]}</button>`).join("");
$("#nav").onclick=e=>{const b=e.target.closest("button");if(!b)return;tab=b.dataset.t;sub=null;$("#q").value="";render();$("#m").scrollTop=0};
const albumArtist=t=>t.albumArtist||t.artist;
function groups(kind){const m=new Map();for(const t of T.values()){let k,n,s;if(kind==="albums"){if(!t.album)continue;k=t.album+"\0"+(t.albumArtist||t.path||t.artist);n=t.album;s=albumArtist(t)||"알 수 없는 가수"}else if(kind==="artists"){k=n=t.artist||"알 수 없는 가수"}else if(kind==="folders"){k=t.path;n=t.path?t.path.split("/").pop():"폴더 없이 추가한 곡";s=t.path.includes("/")?t.path.split("/").slice(0,-1).join(" / "):""}else{if(!t.genre)continue;k=n=t.genre}
 let g=m.get(k);if(!g)m.set(k,g={k,n,s,ts:[],art:""});g.ts.push(t);if(!g.art)g.art=t.art}
 return[...m.values()].sort((a,b)=>cmp(a.n,b.n))}
const byNo=(a,b)=>(a.no||999)-(b.no||999)||cmp(a.file,b.file);
function dups(){const m=new Map();for(const t of T.values()){const k=(t.title+"|"+t.artist).toLowerCase().replace(/\s/g,"");(m.get(k)||m.set(k,[]).get(k)).push(t)}return[...m.values()].filter(a=>a.length>1&&Math.max(...a.map(t=>t.dur))-Math.min(...a.map(t=>t.dur))<4).flat()}
const smart=()=>{const a=[...T.values()];return[["like","좋아요",a.filter(t=>t.like).sort((x,y)=>cmp(x.title,y.title))],["most","많이 들은 곡",a.filter(t=>t.plays).sort((x,y)=>y.plays-x.plays).slice(0,100)],["recent","최근 들은 곡",a.filter(t=>t.last).sort((x,y)=>y.last-x.last).slice(0,100)],["new","최근 추가한 곡",a.sort((x,y)=>y.added-x.added).slice(0,100)],["never","아직 안 들은 곡",[...T.values()].filter(t=>!t.plays).sort((x,y)=>cmp(x.title,y.title))],["dup","중복 의심 곡",dups()]]};
function match(q){const s=q.toLowerCase().normalize("NFC").trim(),w=s.split(/\s+/),c=/^[ㄱ-ㅎ\s]+$/.test(s);return[...T.values()].filter(t=>{const h=(t.title+" "+t.artist+" "+t.album+" "+t.path+" "+t.file).toLowerCase();return c?chosung(h).replace(/\s/g,"").includes(s.replace(/\s/g,"")):w.every(x=>h.includes(x))})}
let shown=[];
function songRow(t){return`<div class="row${t.id===curId?" on":""}" data-id="${t.id}" role="button" tabindex="0"><div class="art" data-k="${esc(t.art)}">${I.note}</div><div class="t"><b>${esc(t.title)}</b><small>${esc(t.artist||"알 수 없는 가수")}${t.dur?"  "+fmt(t.dur):""}</small></div><button class="ib" data-more="${t.id}" aria-label="메뉴">${I.more}</button></div>`}
function chunk(box,arr,fn){let i=0;const s=document.createElement("div");box.append(s);if(io2)io2.disconnect();const add=()=>{const h=arr.slice(i,i+80).map(fn).join("");i+=80;s.insertAdjacentHTML("beforebegin",h);$$(".art[data-k]",box).forEach(e=>{if(e.dataset.k&&!e.dataset.o){e.dataset.o=1;artIO.observe(e)}});if(i>=arr.length){io2.disconnect();s.remove()}};
 io2=new IntersectionObserver(e=>{if(e[0].isIntersecting)add()},{root:$("#m"),rootMargin:"900px"});add();if(i<arr.length)io2.observe(s)}
function songs(ts,opt={}){shown=ts.map(t=>t.id);const m=$("#m");m.innerHTML=ts.length?`<div class="bar"><button class="btn p" data-p="0">${I.play}재생</button><button class="btn" data-p="1">${I.shuffle}셔플</button></div><div class="meta"><span>${ts.length}곡, ${Math.round(ts.reduce((a,t)=>a+(t.dur||0),0)/60)}분</span>${opt.sort?`<button id="so">${SORT[sort][0]}</button>`:opt.list?`<button id="le">목록 편집</button>`:""}</div>`:`<div class="empty">${opt.empty||"곡이 없습니다"}</div>`;
 if(ts.length)chunk(m,ts,songRow);if($("#so"))$("#so").onclick=()=>{const d=sheet("<h3>정렬</h3>"+Object.entries(SORT).map(([k,v])=>`<button class="li" data-s="${k}">${v[0]}${k===sort?"<small>선택됨</small>":""}</button>`).join(""));$$(".li",d).forEach(b=>b.onclick=()=>{sort=b.dataset.s;kv.set("sort",sort);shut();render()})};
 const le=$("#le");if(le)le.onclick=()=>editList(opt.list);else if(opt.list&&!ts.length)m.insertAdjacentHTML("beforeend",`<div class="bar"><button class="btn" id="le">목록 편집</button></div>`),$("#le").onclick=()=>editList(opt.list)}
function gRow(g,ic){return`<button class="row" data-g="${esc(g.k)}"><div class="art">${ic}</div><div class="t"><b>${esc(g.n)}</b><small>${esc((g.s?g.s+"  ":"")+g.ts.length+"곡")}</small></div></button>`}
function render(){const m=$("#m"),q=$("#q").value,name=TABS.find(t=>t[0]===tab)[1];$$("#nav button").forEach(b=>b.setAttribute("aria-current",b.dataset.t===tab));$("#back").hidden=!sub;$("#h").textContent=sub?sub.n:name;$("#q").hidden=!!sub;
 if(!T.size&&tab!=="lists"){if(io2)io2.disconnect();m.innerHTML=`<div class="empty"><b>음악을 가져오세요</b>뮤직 폴더를 고르면 곡, 가수, 앨범, 폴더별로 자동 정리됩니다.<button class="btn p">폴더 가져오기</button><button class="btn">파일 고르기</button></div>`;const b=$$(".btn",m);b[0].onclick=()=>$("#fdir").click();b[1].onclick=()=>$("#ffile").click();return}
 if(q&&!sub)return songs(match(q).sort(SORT[sort][1]),{empty:"검색 결과가 없습니다"});
 if(sub){if(sub.kind==="smart")return songs(smart().find(s=>s[0]===sub.k)[2]);if(sub.kind==="list"){const l=lists.find(l=>l.id===sub.k);if(!l){sub=null;return render()}$("#h").textContent=l.name;return songs(l.ids.map(i=>T.get(i)).filter(Boolean),{list:l,empty:"곡 메뉴에서 이 목록에 추가하세요"})}
  const g=groups(sub.kind).find(g=>g.k===sub.k);if(!g){sub=null;return render()}return songs([...g.ts].sort(sub.kind==="artists"?(a,b)=>cmp(a.album,b.album)||byNo(a,b):sub.kind==="genres"?SORT.title[1]:sub.kind==="folders"?(a,b)=>cmp(a.file,b.file):byNo))}
 if(tab==="songs")return songs([...T.values()].sort(SORT[sort][1]),{sort:true});
 if(tab==="lists"){m.innerHTML=`<div class="bar"><button class="btn" id="nl">새 재생 목록</button></div>`+lists.map(l=>`<button class="row" data-l="${l.id}"><div class="art">${I.list}</div><div class="t"><b>${esc(l.name)}</b><small>${l.ids.filter(i=>T.has(i)).length}곡</small></div></button>`).join("")+"<h2>자동 목록</h2>"+smart().map(s=>`<button class="row" data-sm="${s[0]}" data-n="${s[1]}"><div class="art">${s[0]==="like"?I.heartOn:I.list}</div><div class="t"><b>${s[1]}</b><small>${s[2].length}곡</small></div></button>`).join("");const g=groups("genres");if(g.length)m.insertAdjacentHTML("beforeend","<h2>장르</h2>"+g.map(x=>gRow(x,I.note)).join(""));$("#nl").onclick=()=>ask("새 재생 목록","",n=>{newList(n,[]);render()});return}
 const g=groups(tab);if(tab==="albums"){m.innerHTML=g.length?`<div class="grid"></div>`:`<div class="empty">앨범 정보가 있는 곡이 없습니다. 폴더 탭을 이용하세요.</div>`;if(g.length)chunk($(".grid"),g,x=>`<button data-g="${esc(x.k)}"><div class="art" data-k="${esc(x.art)}">${I.disc}</div><b>${esc(x.n)}</b><small>${esc(x.s)}</small></button>`);return}
 m.innerHTML="";chunk(m,g,x=>gRow(x,tab==="artists"?I.man:I.dir))}
$("#m").onclick=e=>{const mo=e.target.closest("[data-more]");if(mo)return menu(T.get(mo.dataset.more));const p=e.target.closest("[data-p]");if(p)return playIds(shown,null,p.dataset.p==="1");
 const r=e.target.closest("[data-id]");if(r){if(r.dataset.id===curId){if(au.paused)toggle();return openNP()}return playIds(shown,r.dataset.id)}
 const o=e.target.closest("[data-g],[data-sm],[data-l]");if(!o)return;const n=(o.querySelector("b")||o).textContent;sub=o.dataset.g!==undefined?{kind:tab==="lists"?"genres":tab,k:o.dataset.g,n}:o.dataset.sm?{kind:"smart",k:o.dataset.sm,n}:{kind:"list",k:o.dataset.l,n};sub.y=$("#m").scrollTop;render();$("#m").scrollTop=0};
$("#back").onclick=()=>{sub=null;render()};let qt;$("#q").oninput=()=>{clearTimeout(qt);qt=setTimeout(render,150)};$("#add").onclick=addSheet;
function newList(name,ids){const l={id:crypto.randomUUID(),name,ids,at:Date.now()};lists.push(l);saveList(l);return l}const saveList=l=>tx(["lists"],s=>s("lists").put(l,l.id)).catch(()=>toast("저장하지 못했습니다"));
function editList(l){const d=sheet(`<h3>${esc(l.name)}</h3><button class="li" data-x="n">이름 바꾸기</button>`+l.ids.filter(i=>T.has(i)).map(i=>`<div class="li"><span>${esc(T.get(i).title)}</span><button class="ib" data-rm="${i}" aria-label="빼기" style="color:var(--bad);width:56px">빼기</button></div>`).join("")+`<button class="btn d" data-x="d">목록 삭제</button><button class="btn" data-x="c">닫기</button>`);d.onclick=e=>{const r=e.target.closest("[data-rm]"),x=e.target.closest("[data-x]");if(r){l.ids=l.ids.filter(i=>i!==r.dataset.rm);saveList(l);r.parentNode.remove();render()}else if(x){d.onclick=null;const k=x.dataset.x;if(k==="n")ask("목록 이름",l.name,n=>{l.name=n;saveList(l);render()});else if(k==="d")sure("목록 삭제","곡은 지워지지 않습니다.","삭제",()=>{lists=lists.filter(y=>y!==l);tx(["lists"],s=>s("lists").delete(l.id));sub=null;render()});else shut()}}}
function menu(t){if(!t)return;const d=sheet(`<h3>${esc(t.title)}</h3><p>${esc([t.artist,t.album].filter(Boolean).join(", ")||t.file)}</p>`+[["n","바로 다음에 재생"],["l",t.like?"좋아요 취소":"좋아요"],["p","재생 목록에 추가"],["e","곡 정보 수정"],["s","파일 내보내기"]].map(x=>`<button class="li" data-x="${x[0]}">${x[1]}</button>`).join("")+`<p style="margin-top:12px">${esc((t.path?t.path+"/":"")+t.file)}<br>${mb(t.size)}, ${t.plays}번 재생</p><button class="btn d" data-x="d">앱에서 삭제</button><button class="btn" data-x="c">닫기</button>`);
 d.onclick=async e=>{const x=e.target.closest("[data-x]");if(!x)return;d.onclick=null;shut();const k=x.dataset.x;
  if(k==="n"){if(!curId)return playIds([t.id]);if(t.id===curId)return;P.q=P.q.filter(i=>i!==t.id);P.i=P.q.indexOf(curId);P.q.splice(P.i+1,0,t.id);prepare();toast("다음에 재생합니다")}
  if(k==="l")like(t);if(k==="p")pick([t.id]);if(k==="e")edit(t);
  if(k==="s"){const b=await get("files",t.id),f=new File([b],t.file,{type:b.type||"audio/mpeg"});if(navigator.canShare&&navigator.canShare({files:[f]}))navigator.share({files:[f]}).catch(()=>{});else{const a=document.createElement("a");a.href=URL.createObjectURL(f);a.download=t.file;a.click()}}
  if(k==="d")sure("앱에서 삭제",`"${t.title}"을(를) 이 앱에서 지웁니다. 원본 폴더의 파일은 그대로입니다.`,"삭제",async()=>{const was=t.id===curId,pl=!au.paused;await tx(["tracks","files"],s=>{s("tracks").delete(t.id);s("files").delete(t.id)});T.delete(t.id);const at=P.q.indexOf(t.id);P.q=P.q.filter(i=>i!==t.id);base=base.filter(i=>i!==t.id);if(was){if(P.q.length)jump(Math.min(at,P.q.length-1),pl);else{au.pause();au.removeAttribute("src");curId=null;closeNP()}}else P.i=P.q.indexOf(curId);render();paint();toast("삭제했습니다")})}}
function like(t){t.like=!t.like;save(t);paint();toast(t.like?"좋아요에 추가했습니다":"좋아요를 취소했습니다")}
function pick(ids){const d=sheet("<h3>재생 목록에 추가</h3>"+lists.map(l=>`<button class="li" data-l="${l.id}">${esc(l.name)}<small>${l.ids.length}곡</small></button>`).join("")+`<button class="btn p">새 재생 목록</button>`);$$(".li",d).forEach(b=>b.onclick=()=>{const l=lists.find(l=>l.id===b.dataset.l);for(const i of ids)if(!l.ids.includes(i))l.ids.push(i);saveList(l);shut();toast(`${l.name}에 추가했습니다`)});$(".btn",d).onclick=()=>ask("새 재생 목록","",n=>{newList(n,ids);toast("추가했습니다");render()})}
function edit(t){const F=[["title","제목"],["artist","가수"],["album","앨범"],["genre","장르"]];const d=sheet("<h3>곡 정보 수정</h3>"+F.map(f=>`<label>${f[1]}<input type="text" data-f="${f[0]}" value="${esc(t[f[0]])}"></label>`).join("")+`<button class="btn p">저장</button><button class="btn">취소</button>`);const b=$$(".btn",d);b[0].onclick=()=>{$$("input",d).forEach(i=>t[i.dataset.f]=i.value.trim());if(!t.title)t.title=t.file;save(t);shut();render();paint();if(t.id===curId)meta()};b[1].onclick=shut}
/* ---------- 재생 화면 ---------- */
let lyOn=false,lyT=[],lyId=null,drag=false,npBack=null;const openNP=()=>{npBack=document.activeElement;$("#np").classList.add("open");tick();lyrics()},closeNP=()=>$("#np").classList.remove("open");
$("#mini .open").onclick=openNP;let ty=null;$("#np").addEventListener("touchstart",e=>{ty=e.target.closest("#lyr:not([hidden]),input")?null:e.touches[0].clientY},{passive:true});$("#np").addEventListener("touchend",e=>{if(ty!==null&&e.changedTouches[0].clientY-ty>90)closeNP()});
const RP={off:"all",all:"one",one:"off"};
const A={toggle,next:()=>go(1),prev:()=>go(-1),close:()=>closeNP(),menu:()=>menu(cur()),like:()=>cur()&&like(cur()),shuffle:()=>{setShuffle();toast(P.shuffle?"셔플 켬":"셔플 끔")},repeat:()=>{P.repeat=RP[P.repeat];kv.set("repeat",P.repeat);prepare();paint();toast({off:"반복 끔",all:"전체 반복",one:"한 곡 반복"}[P.repeat])},lyrics:()=>{lyOn=!lyOn;lyrics()},
 speed:()=>{const d=sheet("<h3>재생 속도</h3>"+[.5,.75,.9,1,1.1,1.25,1.5,2].map(r=>`<button class="li" data-r="${r}">${r}x${r===P.rate?"<small>선택됨</small>":""}</button>`).join(""));$$(".li",d).forEach(b=>b.onclick=()=>{P.rate=+b.dataset.r;kv.set("rate",P.rate);au.defaultPlaybackRate=au.playbackRate=P.rate;pos();paint();shut()})},
 sleep:()=>{const d=sheet(`<h3>취침 타이머</h3>${P.sleep?`<p>${Math.ceil((P.sleep-Date.now())/6e4)}분 뒤 멈춥니다.</p>`:""}`+[15,30,45,60,90].map(n=>`<button class="li" data-n="${n}">${n}분 뒤</button>`).join("")+`<button class="li" data-n="e">이 곡이 끝나면</button><button class="li" data-n="0">끄기</button>`);$$(".li",d).forEach(b=>b.onclick=()=>{const n=b.dataset.n;P.sleep=+n?Date.now()+n*6e4:0;P.sleepEnd=n==="e";shut();paint();toast(n==="0"?"타이머를 껐습니다":n==="e"?"이 곡 뒤에 멈춥니다":`${n}분 뒤 멈춥니다`)})},
 queue:()=>{const a=Math.max(0,P.i),d=sheet("<h3>재생 순서</h3>"+P.q.slice(a,a+60).map((i,n)=>{const t=T.get(i);return t?`<button class="li" data-j="${a+n}"><span${n?"":' class="act"'}>${esc(t.title)}</span><small>${esc(t.artist)}</small></button>`:""}).join(""));$$(".li",d).forEach(b=>b.onclick=()=>{jump(+b.dataset.j);shut()})}};
document.addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b)A[b.dataset.a]()});
document.addEventListener("keydown",e=>{if(e.target.tagName==="INPUT")return;if(e.key==="Escape"){if(!$("#sh").hidden)shut();else closeNP()}if(e.target.matches(".row[data-id]")&&e.key==="Enter")e.target.click()});
function paint(){const t=cur();$("#mini").hidden=!t;if(!t)return;const pl=!au.paused,ic=pl?I.pause:I.play;$('#mini [data-a=toggle]').innerHTML=ic;$('#mini [data-a=next]').innerHTML=I.next;$("#pp").innerHTML=ic;$('#np [data-a=next]').innerHTML=I.next;$('#np [data-a=prev]').innerHTML=I.prev;
 const s=$('[data-a=shuffle]'),r=$('[data-a=repeat]'),l=$('[data-a=like]');s.innerHTML=I.shuffle;s.classList.toggle("act",P.shuffle);s.setAttribute("aria-pressed",P.shuffle);r.innerHTML=P.repeat==="one"?I.rep1:I.rep;r.classList.toggle("act",P.repeat!=="off");l.innerHTML=t.like?I.heartOn:I.heart;l.classList.toggle("act",t.like);l.setAttribute("aria-pressed",t.like);
 $('[data-a=speed]').textContent=P.rate+"x";$('[data-a=speed]').classList.toggle("act",P.rate!==1);$('[data-a=sleep]').classList.toggle("act",!!(P.sleep||P.sleepEnd));
 $("#mini b").textContent=$("#np .ti b").textContent=t.title;$("#mini small").textContent=t.artist||"알 수 없는 가수";$("#np .ti span").textContent=[t.artist||"알 수 없는 가수",t.album].filter(Boolean).join(", ");
 paintArt($("#mini .art"),t.art);paintArt($("#cover"),t.art);$$(".row[data-id]").forEach(e=>e.classList.toggle("on",e.dataset.id===curId));if(lyId!==t.id)lyrics();tick()}
function tick(){const d=au.duration||cur()?.dur||0,c=au.currentTime,p=d?c/d:0;$("#mp").style.width=p*100+"%";if(!$("#np").classList.contains("open"))return;if(!drag){$("#sk").value=p*1000;$("#sk").style.setProperty("--p",p*100+"%");$("#t0").textContent=fmt(c)}$("#t1").textContent="-"+fmt(d-c);
 if(lyOn&&lyT.length){let i=-1;while(i+1<lyT.length&&lyT[i+1][0]<=c+.2)i++;const ps=$$("#lyr p");if(ps[i]&&!ps[i].classList.contains("on")){ps.forEach(x=>x.classList.remove("on"));ps[i].classList.add("on");$("#lyr").scrollTo({top:ps[i].offsetTop-$("#lyr").offsetTop-$("#lyr").clientHeight/3,behavior:"smooth"})}}}
function lyrics(){const t=cur(),e=$("#lyr");$("#cover").hidden=lyOn;e.hidden=!lyOn;$('[data-a=lyrics]').classList.toggle("act",lyOn);if(!t)return;lyId=t.id;lyT=t.lyrics?parseLrc(t.lyrics):[];e.classList.toggle("plain",!lyT.length);e.scrollTop=0;
 if(lyT.length)e.innerHTML=lyT.map((l,i)=>`<p data-i="${i}">${esc(l[1])||"&nbsp;"}</p>`).join("");else e.textContent=t.lyrics||"이 곡에는 가사가 없습니다. 파일 이름이 같은 .lrc 파일을 함께 가져오면 표시됩니다."}
$("#lyr").onclick=e=>{const p=e.target.closest("[data-i]");if(p)seek(lyT[p.dataset.i][0])};
$("#sk").oninput=e=>{drag=true;const v=e.target.value/1000;e.target.style.setProperty("--p",v*100+"%");$("#t0").textContent=fmt(v*(au.duration||0))};$("#sk").onchange=e=>{drag=false;if(au.duration)seek(Math.min(e.target.value/1000*au.duration,au.duration-.5))};
/* ---------- 설정 ---------- */
$("#set").onclick=async()=>{let est={},per=false;try{est=await navigator.storage.estimate();per=await navigator.storage.persisted()}catch(e){}const sz=[...T.values()].reduce((a,t)=>a+t.size,0);
 const d=sheet(`<h3>설정</h3><div class="li"><span>저장된 음악</span><small>${T.size}곡, ${mb(sz)}</small></div>${est.quota?`<div class="li"><span>사용 가능한 공간</span><small>약 ${mb(est.quota-est.usage)}</small></div>`:""}<div class="li"><span>자동 삭제 방지</span><small>${per?"켜짐":"iPhone이 허용하지 않음"}</small></div><button class="li" data-x="l"><span>재생 기록</span><small>잠금 화면 문제 확인용</small></button><p>홈 화면에서 이 앱을 지우면 앱 안의 음악도 함께 지워집니다. 원본은 따로 보관하세요.</p><p>X Music ${VER}</p><button class="btn d" data-x="d">모든 곡 삭제</button><button class="btn" data-x="c">닫기</button>`);
 $$("[data-x]",d).forEach(b=>b.onclick=()=>{const k=b.dataset.x;if(k==="c")shut();if(k==="l"){const e=sheet(`<h3>재생 기록</h3><p style="white-space:pre-wrap;font-size:14px;user-select:text;-webkit-user-select:text">${esc([...logs].reverse().join("\n")||"기록이 없습니다")}</p><button class="btn">닫기</button>`);$(".btn",e).onclick=shut}
  if(k==="d")sure("모든 곡 삭제","앱에 저장된 곡과 재생 목록을 모두 지웁니다. 원본 폴더의 파일은 그대로입니다.","모두 삭제",async()=>{au.pause();au.removeAttribute("src");curId=null;P.q=[];P.i=-1;await tx(["tracks","files","art","lists"],s=>["tracks","files","art","lists"].forEach(n=>s(n).clear()));T.clear();lists=[];artC.clear();sub=null;render();paint()})})};
/* ---------- 시작 ---------- */
(async()=>{const ios=/iPhone|iPad|iPod/.test(navigator.userAgent),app=navigator.standalone||matchMedia("(display-mode:standalone)").matches;
 try{db=await openDB();for(const t of await all("tracks"))T.set(t.id,t);lists=(await all("lists")).sort((a,b)=>a.at-b.at)}catch(e){$("#m").innerHTML=`<div class="empty"><b>저장소를 열 수 없습니다</b>Safari의 Private 모드에서는 쓸 수 없습니다.</div>`;return}
 render();const s=kv.get("q",null);if(s&&s.q){const id=s.q[s.i];P.q=s.q.filter(i=>T.has(i));base=[...P.q];P.i=P.q.indexOf(id);if(P.i>=0)jump(P.i,false,kv.get("pos",0))}
 if(ios&&!app){const d=sheet(`<h3>먼저 홈 화면에 추가하세요</h3><p>Safari와 홈 화면 앱은 저장 공간이 다릅니다. 음악은 꼭 홈 화면 앱에서 가져와야 합니다.</p><ol><li>Safari의 Share 버튼을 누릅니다</li><li>Add to Home Screen을 누릅니다</li><li>홈 화면의 X Music을 엽니다</li></ol><button class="btn">알겠습니다</button>`);$(".btn",d).onclick=shut}
 if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{})})();
document.addEventListener("visibilitychange",()=>{if(!document.hidden){paint();tick()}});
