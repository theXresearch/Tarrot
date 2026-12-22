"use strict";
const VER="1.5";
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const I={note:'<svg viewBox="0 0 24 24"><path d="M9 4v10.6A3.5 3.5 0 1 0 11 18V8h7V4z"/></svg>',play:'<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg>',next:'<svg viewBox="0 0 24 24"><path d="M4 5v14l10-7zm11 0h3v14h-3z"/></svg>',prev:'<svg viewBox="0 0 24 24"><path d="M20 5v14l-10-7zM6 5h3v14H6z"/></svg>',
shuffle:'<svg viewBox="0 0 24 24"><path d="M16 3l5 4-5 4V8h-2.5l-7 10H3v-2h2.500l7-10H16zM3 6h3.500l2.200 3.100-1.200 1.800L5.500 8H3zm9.500 8.900 1.100 1.100H16v-3l5 4-5 4v-3h-3.400l-1.500-1.500z"/></svg>',rep:'<svg viewBox="0 0 24 24"><path d="M7 7h9v3l5-4-5-4v3H5v7h2zm10 10H8v-3l-5 4 5 4v-3h11v-7h-2z"/></svg>',rep1:'<svg viewBox="0 0 24 24"><path d="M7 7h9v3l5-4-5-4v3H5v7h2zm10 10H8v-3l-5 4 5 4v-3h11v-7h-2zM11 9h2v6h-1.600v-4.300H10V9.500z"/></svg>',
heart:'<svg viewBox="0 0 24 24"><path d="M12 21 3.600 12.600a5.300 5.300 0 0 1 7.500-7.500l.9.9.9-.9a5.300 5.300 0 0 1 7.500 7.500zm0-2.800 7-7a3.300 3.300 0 0 0-4.700-4.700L12 8.800 9.700 6.500A3.300 3.300 0 0 0 5 11.200z"/></svg>',heartOn:'<svg viewBox="0 0 24 24"><path d="M12 21 3.600 12.600a5.300 5.300 0 0 1 7.500-7.500l.9.9.9-.9a5.300 5.300 0 0 1 7.500 7.500z"/></svg>',more:'<svg viewBox="0 0 24 24"><path d="M5 10h4v4H5zm5 0h4v4h-4zm5 0h4v4h-4z"/></svg>',
disc:'<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>',man:'<svg viewBox="0 0 24 24"><path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 20c0-4 4-6 8-6s8 2 8 6z"/></svg>',dir:'<svg viewBox="0 0 24 24"><path d="M3 5h7l2 2h9v12H3z"/></svg>',home:'<svg viewBox="0 0 24 24"><path d="M12 3.500 3 11h2.500v9h5v-6h3v6h5v-9H21z"/></svg>',list:'<svg viewBox="0 0 24 24"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z"/></svg>'};
/* ---------- 저장소 ---------- */
// iOS는 메모리가 모자라면 저장소 프로세스를 끊는다. 그때 DB 연결과 blob 주소가 모두 죽으므로 다시 연결한다
let db=null,opening=null;const zz=ms=>new Promise(r=>setTimeout(r,ms));
const open1=()=>new Promise((ok,no)=>{const r=indexedDB.open("xmusic",1),tm=setTimeout(()=>no(new Error("저장소 응답 없음")),8000);r.onupgradeneeded=()=>{for(const n of["tracks","files","art","lists"])r.result.createObjectStore(n)};r.onsuccess=()=>{clearTimeout(tm);const d=r.result;d.onclose=()=>lostDB(d);ok(d)};r.onerror=()=>{clearTimeout(tm);no(r.error)}});
function openDB(){if(db)return Promise.resolve(db);if(!opening)opening=(async()=>{for(let i=0;;i++)try{db=await open1();return db}catch(e){if(i>=5)throw e;await zz(300*(i+1))}})().finally(()=>opening=null);return opening}
function lostDB(d){if(db!==d||!d)return;db=null;try{d.close()}catch(e){}log("저장소 연결이 끊겨 다시 연결합니다");if(typeof urlsLost==="function")urlsLost()}
const gone=e=>e&&(e.lost||e.name==="InvalidStateError"||e.name==="UnknownError"||/connection|server lost|closing/i.test(e.message||""));
async function withDB(fn){for(let i=0;;i++){const d=await openDB();let tm;try{return await Promise.race([fn(d),new Promise((_,no)=>{tm=setTimeout(()=>no(Object.assign(new Error("저장소 응답 없음"),{lost:1})),20e3)})])}catch(e){if(!gone(e)||i>=3)throw e;lostDB(d);await zz(200*(i+1))}finally{clearTimeout(tm)}}}
const rq=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);if(r.transaction)r.transaction.addEventListener("abort",()=>no(r.transaction.error||Object.assign(new Error("connection aborted"),{lost:1})))});
const get=(s,k)=>withDB(d=>rq(d.transaction(s).objectStore(s).get(k))),all=s=>withDB(d=>rq(d.transaction(s).objectStore(s).getAll()));
const tx=(ss,fn)=>withDB(d=>new Promise((ok,no)=>{const t=d.transaction(ss,"readwrite");t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error||Object.assign(new Error("저장 실패"),{lost:1}));fn(n=>t.objectStore(n))}));
const save=t=>tx(["tracks"],s=>s("tracks").put(t,t.id)).catch(()=>{});
/* 음악은 2MB 조각(ArrayBuffer)으로 DB 안에 직접 넣는다. Blob으로 넣으면 iOS가 별도 파일로 두어 잠금 중에 못 열 수 있다.
   키: id = 머리말 {v,type,n}, id#0000 = 조각. 1.0에서 넣은 Blob은 upgrade()가 바꾼다. */
const CH=2<<20,ck=(id,i)=>id+"#"+String(i).padStart(4,"0"),MIME={mp3:"audio/mpeg",m4a:"audio/mp4",aac:"audio/aac",flac:"audio/flac",wav:"audio/wav",aif:"audio/aiff",aiff:"audio/aiff",caf:"audio/x-caf",ogg:"audio/ogg",opus:"audio/ogg"};
const wipe=(s,id)=>{s("files").delete(IDBKeyRange.bound(id+"#",id+"#~"));s("files").delete(id)};
async function putChunks(id,f){const n=Math.ceil(f.size/CH);for(let i=0;i<n;i++){const b=await f.slice(i*CH,(i+1)*CH).arrayBuffer();await tx(["files"],s=>s("files").put(b,ck(id,i)))}return n}
const mime=(name,t)=>MIME[(name.split(".").pop()||"").toLowerCase()]||t||"audio/mpeg";
// 확장자와 실제 내용이 다른 파일이 많다(.mp3인데 속은 m4a나 webm). 앞부분을 보고 진짜 형식을 정한다
function sniff(b){const s=String.fromCharCode(...b.subarray(0,12));if(s.slice(4,8)==="ftyp")return"audio/mp4";if(b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf)return"audio/webm";if(s.startsWith("OggS"))return"audio/ogg";if(s.startsWith("fLaC"))return"audio/flac";if(s.startsWith("RIFF"))return"audio/wav";if(s.startsWith("FORM"))return"audio/aiff";if(s.startsWith("caff"))return"audio/x-caf";if(s.startsWith("ID3"))return"audio/mpeg";if(b[0]===255&&(b[1]&0xf6)===0xf0)return"audio/aac";if(b[0]===255&&(b[1]&0xe0)===0xe0)return"audio/mpeg";return""}
async function readFile(id,from,to){const b=await rawFile(id,from,to),t=T.get(id);if(from)return b;const ty=t&&t.mt||sniff(new Uint8Array(await b.slice(0,12).arrayBuffer()))||b.type;return ty===b.type?b:b.slice(0,b.size,ty)}
const probe=u=>new Promise(ok=>{const a=new Audio();let tm;const end=v=>{clearTimeout(tm);a.onloadedmetadata=a.onerror=null;a.removeAttribute("src");a.load();ok(v)};tm=setTimeout(()=>end("wait"),12e3);a.preload="metadata";a.muted=true;a.onloadedmetadata=()=>end(a.duration>0?"ok":"bad");a.onerror=()=>end("bad");a.src=u});
// 재생되는 형식을 찾아 적어 둔다. 끝내 안 되면 t.bad로 표시해 자동 재생에서 뺀다
async function check(t,failed){const b=await rawFile(t.id,0,CH),hd=new Uint8Array(await b.slice(0,12).arrayBuffer()),real=sniff(hd),part=t.size>CH;const fix=async ty=>{t.mt=ty;t.chk=1;delete t.bad;await save(t);if(ty!==mime(t.file,""))log(`형식 바로잡음: ${t.title} (${ty})`);return true};
 // 앞 2MB만으로 확인한다. m4a는 목차가 뒤에 있을 수 있어 잘린 채로는 판단하지 않고 형식만 바로잡는다
 if(part&&real==="audio/mp4"&&!failed)return fix(real);
 for(const ty of new Set([real||b.type,b.type,"audio/mp4","audio/webm","audio/mpeg"])){const u=URL.createObjectURL(b.slice(0,b.size,ty)),v=await probe(u);URL.revokeObjectURL(u);if(v==="ok")return fix(ty);if(v==="wait"){log("점검 보류: "+t.title);return null}}
 if(part&&real&&!failed)return fix(real);
 t.bad=(real||"알 수 없는 형식")+" "+[...hd.slice(0,8)].map(x=>x.toString(16).padStart(2,"0")).join("");t.chk=1;await save(t);log("재생할 수 없는 파일: "+t.title+" ("+t.bad+")");return false}
// 점검은 다음 차례 곡을 미리 읽은 김에 한 곡씩만 한다. 전곡을 한꺼번에 읽으면 iPhone이 저장소를 끊는다
async function vet(id){const t=T.get(id);if(!t||t.chk||!urls.has(id))return true;const v=await probe(urls.get(id));if(v==="ok"){t.chk=1;save(t);return true}if(v!=="bad"||!urls.has(id))return true;const ok=await check(t,true);drop(id);if(ok)await url(id);return ok!==false}
// 한 번에 2MB만 메모리에 올리고 바로 놓아준다. 통째로 읽으면 iPhone이 앱을 꺼 버린다
const free=b=>{try{if(b.transfer)b.transfer(0)}catch(e){}};
async function piece(id,i){const b=await get("files",ck(id,i));if(!b)throw new Error("조각 부족");const o=new Blob([b]);free(b);return o}
async function rawFile(id,from=0,to=1/0){const h=await get("files",id);if(!h)throw new Error("파일 없음");const ty=mime(T.get(id)?.file||"",h.type||"");
 if(h instanceof Blob)return h.slice(from,Math.min(to,h.size),ty);
 const a=[],i0=Math.floor(from/CH),i1=Math.min(h.n,Math.ceil(to/CH));for(let i=i0;i<i1;i++){a.push(await piece(id,i));if(i%4===3)await new Promise(r=>setTimeout(r,8))}const b=new Blob(a,{type:ty});return from%CH||to<i1*CH?b.slice(from%CH,Math.min(b.size,to-i0*CH),ty):b}
let left=0;async function upgrade(){const ids=[];for(const id of[...T.keys(),...Tr.keys()])try{if(await get("files",id)instanceof Blob)ids.push(id)}catch(e){}
 left=ids.length;if(!left)return;log("저장 방식 변환 시작 "+left+"곡");
 for(const id of ids){while(document.hidden)await new Promise(r=>setTimeout(r,1500));if(!T.has(id)&&!Tr.has(id)){left--;continue}
  try{const h=await get("files",id);const n=await putChunks(id,h);if(T.has(id)||Tr.has(id))await tx(["files"],s=>s("files").put({v:2,type:h.type,n},id));else await tx(["files"],s=>wipe(s,id));left--}catch(e){log("변환 실패 "+(T.get(id)?.title||"")+" "+e.name);if(e.name==="QuotaExceededError")break}}
 if(!left){log("저장 방식 변환 완료");toast("잠금 화면 재생 준비가 끝났습니다")}}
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
   let n;try{n=await putChunks(t.id,f)}catch(e){await tx(["files"],s=>wipe(s,t.id)).catch(()=>{});throw e}
   await tx(["tracks","files","art"],s=>{s("files").put({v:2,type:f.type,n},t.id);s("tracks").put(t,t.id);if(a)s("art").put(a,k)});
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
const urls=new Map(),loading=new Map();function url(id){if(urls.has(id))return Promise.resolve(urls.get(id));if(loading.has(id))return loading.get(id);
 const ep=epoch,p=readFile(id).then(b=>ep===epoch?b:readFile(id)).then(b=>{const u=URL.createObjectURL(b);urls.set(id,u);return u}).finally(()=>loading.delete(id));loading.set(id,p);return p}
const drop=id=>{if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id)}};
// 다음 곡이 준비될 때까지 무음을 돌려 iOS가 앱을 재우지 않게 한다
const quiet=(()=>{const n=16000,b=new Uint8Array(44+n),d=new DataView(b.buffer),w=(o,t)=>[...t].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));b.fill(128,44);w(0,"RIFF");d.setUint32(4,36+n,true);w(8,"WAVEfmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,8000,true);d.setUint16(32,1,true);d.setUint16(34,8,true);w(36,"data");d.setUint32(40,n,true);let s="";for(const x of b)s+=String.fromCharCode(x);return"data:audio/wav;base64,"+btoa(s)})();
let epoch=0;function urlsLost(){epoch++;urls.clear();loading.clear();gen++;setTimeout(()=>{if(curId&&!lazy&&!holding)prepare()},1500)}
let holding=false,broken=false;function hold(){if(holding)return Promise.resolve();holding=true;au.pause();au.src=quiet;au.loop=true;const p=au.play();return Promise.race([p.catch(e=>{if(e.name!=="AbortError"){broken=true;log("무음 유지 실패 "+e.name)}}),nap(1500)])}
const nap=ms=>new Promise(r=>setTimeout(r,ms));
const cur=()=>T.get(curId);
function peek(d,i=P.i){const n=P.q.length;if(!n)return-1;let j=i;for(let k=0;k<n;k++){j+=d;if(j>=n){if(P.repeat==="off")return-1;j=0}if(j<0){if(P.repeat==="off")return 0;j=n-1}const t=T.get(P.q[j]);if(!t||!t.bad)return j}return-1}
let gen=0;async function prepare(){if(!curId)return;const g=++gen,keep=[curId];let sum=0;for(const d of[1,2,-1]){const j=d===2?(peek(1)<0?-1:peek(1,peek(1))):peek(d);const id=P.q[j];if(j<0||!id||keep.includes(id))continue;sum+=T.get(id)?.size||0;if(d===1?sum+(cur()?.size||0)>15e7:sum>4e7)continue;keep.push(id)}
 for(const id of[...urls.keys()])if(!keep.includes(id))drop(id);
 for(const id of keep){if(g!==gen)return;try{await url(id);if(id!==curId&&g===gen&&!await vet(id)){if(g===gen)prepare();return}}catch(e){log("미리 읽기 실패 "+(T.get(id)?.title||"")+" "+e.name)}}}
const logs=kv.get("log",[]);function log(s){logs.push(new Date().toLocaleString("ko-KR",{month:"numeric",day:"numeric",hour:"numeric",minute:"2-digit",second:"2-digit"})+(document.hidden?" [잠금/백그라운드] ":" ")+s);if(logs.length>80)logs.splice(0,logs.length-80);kv.set("log",logs)}
const why=()=>au.error?` (${au.error.code} ${au.error.message||""})`:"";
function start(id,u,play,at,again){const auto=play==="auto",my=tok;holding=false;lazy=false;curId=id;counted=false;last=0;want=!!play;au.pause();au.src=u;au.loop=true;au.defaultPlaybackRate=au.playbackRate=P.rate;
 if(at)au.addEventListener("loadedmetadata",()=>{if(curId!==id||holding)return;manual=Date.now();au.currentTime=at},{once:true});
 if(play){const p=au.play();if(p)p.then(()=>{fails=0;broken=false;if(auto)log("자동 재생 성공: "+T.get(id)?.title)}).catch(async e=>{if(e.name==="AbortError"||my!==tok)return;log("재생 실패: "+T.get(id)?.title+" "+e.name+why());
  if(e.name!=="NotSupportedError"){broken=document.hidden;want=broken;paint();return}
  await hold();if(my!==tok)return;drop(id);if(!again){try{const n=await url(id);if(my===tok)start(id,n,play,at,true)}catch(x){if(my===tok)skip()}return}skip()})}
 if(auto)setTimeout(async()=>{if(my!==tok||holding||curId!==id||!want||au.currentTime>0)return;log("재생이 시작되지 않음: "+T.get(id)?.title);if(again)return;await hold();await nap(500);if(my===tok)url(id).then(n=>{if(my===tok)start(id,n,play,at,true)}).catch(()=>{if(my===tok)skip()})},8000);
 meta();paint();kv.set("q",{q:P.q,i:P.i});prepare()}
function skip(){if(++fails<Math.min(5,P.q.length)){toast("재생할 수 없는 파일이라 건너뜁니다");go(1,true)}else{holding=false;want=false;au.pause();paint()}}
async function jump(j,play=true,at=0){if(j<0||j>=P.q.length)return;const id=P.q[j],my=++tok;P.i=j;if(urls.has(id))return start(id,urls.get(id),play,at);
 if(play&&(play==="auto"||document.hidden)){log("준비 안 됨, 무음으로 대기: "+T.get(id)?.title);hold()}
 for(let n=0;n<6;n++){try{const u=await url(id);if(my===tok)start(id,u,play,at);return}catch(e){if(my!==tok)return;log("파일 읽기 실패 "+(n+1)+": "+(e.message||e.name));if(!document.hidden&&n>0)break;await nap(1500);if(my!==tok)return}}
 toast("파일을 열 수 없습니다");if(play)skip()}
function go(d,auto){if(d<0&&!auto&&au.currentTime>3){seek(0);return}const j=peek(d);if(j<0){stopEnd();return}if(P.q.length===1&&!auto){seek(0);if(want)au.play();return}jump(j,auto?"auto":true)}
function stopEnd(){want=false;au.pause();seek(0);paint()}
function ended(){const t=cur();if(P.sleepEnd){P.sleepEnd=false;log("타이머 종료");return stopEnd()}if(P.repeat==="one"||P.q.length===1&&P.repeat==="all"){counted=false;last=0;if(au.paused)au.play();return}go(1,true)}
function seek(s){if(lazy){resume=s;return tick()}manual=Date.now();last=s;au.currentTime=s;pos()}
au.addEventListener("seeking",()=>{if(holding)return;const to=au.currentTime;if(Date.now()-manual>700&&last>3&&to<1.5&&last-to>2&&au.duration-last<3){last=to;ended()}else last=to});
let errAt=0;au.addEventListener("error",()=>{if(holding||lazy||!curId||!want||last<=0||!au.getAttribute("src"))return;if(Date.now()-errAt<10e3)return;errAt=Date.now();log("재생 중 끊김, 이어서 다시 엽니다: "+cur()?.title+why());drop(curId);jump(P.i,"auto",last)});
au.addEventListener("ended",()=>{if(!holding)ended()});
au.addEventListener("timeupdate",()=>{if(au.seeking||holding)return;const c=au.currentTime;last=c;
 if(P.sleep&&Date.now()>P.sleep){P.sleep=0;want=false;au.pause();log("타이머 종료")}
 const t=cur();if(t&&!counted&&c>Math.min(30,(au.duration||60)/2)){counted=true;t.plays++;t.last=Date.now();save(t)}
 if(!document.hidden)tick();if((c|0)%5===0)kv.set("pos",c)});
au.addEventListener("loadedmetadata",()=>{const t=cur();if(holding)return;if(t&&isFinite(au.duration)&&Math.abs((t.dur||0)-au.duration)>1){t.dur=au.duration;save(t)}pos();tick()});
au.addEventListener("playing",()=>{hands();pos();paint()});
au.addEventListener("play",paint);au.addEventListener("pause",()=>{if(holding)return;if(!au.seeking)pos();paint();kv.set("pos",au.currentTime)});
let resume=0,lazy=false;function wake(){lazy=false;jump(P.i,true,resume)}
function toggle(){if(!curId)return;if(lazy)return wake();if(au.paused){want=true;au.play().catch(e=>{log("다시 재생 실패 "+e.name);jump(P.i,true,last)})}else{want=false;au.pause()}}
const MS=navigator.mediaSession;
function hands(){if(!MS)return;const H={play:()=>{want=true;au.play().catch(e=>log("잠금 화면 재생 실패 "+e.name))},pause:()=>{want=false;au.pause()},nexttrack:()=>{log("다음 버튼");go(1)},previoustrack:()=>{log("이전 버튼");go(-1)},seekto:d=>seek(d.seekTime),seekbackward:null,seekforward:null};for(const k in H)try{MS.setActionHandler(k,H[k])}catch(e){}}
function pos(){if(!MS||holding)return;try{if(isFinite(au.duration)&&au.duration>0)MS.setPositionState({duration:au.duration,position:Math.min(au.currentTime,au.duration),playbackRate:P.rate})}catch(e){}try{MS.playbackState=au.paused?"paused":"playing"}catch(e){}}
async function meta(){const t=cur();if(!t||!MS||!self.MediaMetadata)return;const m=a=>{MS.metadata=new MediaMetadata({title:t.title,artist:t.artist||"알 수 없는 가수",album:t.album,artwork:a?[{src:a,sizes:"512x512",type:"image/jpeg"}]:[{src:"icon-512.png",sizes:"512x512",type:"image/png"}]})};m(artC.get(t.art)||"");if(t.art&&!artC.get(t.art)){const a=await art(t.art);if(curId===t.id&&a)m(a)}}
const mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
let base=[];function playIds(ids,id,sh){if(!ids.length)return;base=[...ids];if(sh!==undefined){P.shuffle=sh;kv.set("shuffle",sh)}
 if(P.shuffle){const f=id||ids[Math.random()*ids.length|0];P.q=[f,...mix(ids.filter(x=>x!==f))];jump(0)}else{P.q=[...ids];jump(id?ids.indexOf(id):0)}}
function setShuffle(){P.shuffle=!P.shuffle;kv.set("shuffle",P.shuffle);if(!base.length)base=[...P.q];if(P.shuffle)P.q=[curId,...mix(P.q.filter(x=>x!==curId))];else{const s=new Set(P.q);P.q=base.filter(x=>s.has(x));for(const x of s)if(!P.q.includes(x))P.q.push(x)}P.i=Math.max(0,P.q.indexOf(curId));kv.set("q",{q:P.q,i:P.i});prepare();paint()}
/* ---------- 화면 ---------- */
const TABS=[["home","홈",I.home],["songs","곡",I.note],["albums","앨범",I.disc],["artists","가수",I.man],["folders","폴더",I.dir],["lists","목록",I.list]];
let tab="home",sub=null,io2,sort=kv.get("sort","title");
const SORT={title:["제목순",(a,b)=>cmp(a.title,b.title)],artist:["가수순",(a,b)=>cmp(a.artist||"힣",b.artist||"힣")||cmp(a.album,b.album)||a.no-b.no],added:["최근 추가순",(a,b)=>b.added-a.added],plays:["많이 들은 순",(a,b)=>b.plays-a.plays||cmp(a.title,b.title)]};
$("#nav").innerHTML=TABS.map(t=>`<button data-t="${t[0]}">${t[2]}${t[1]}</button>`).join("");
$("#nav").onclick=e=>{const b=e.target.closest("button");if(!b)return;tab=b.dataset.t;sub=null;$("#q").value="";render();$("#m").scrollTop=0};
const albumArtist=t=>t.albumArtist||t.artist;
function groups(kind){const m=new Map();for(const t of T.values()){let k,n,s;if(kind==="albums"){if(!t.album)continue;k=t.album+"\0"+(t.albumArtist||t.path||t.artist);n=t.album;s=albumArtist(t)||"알 수 없는 가수"}else if(kind==="artists"){k=n=t.artist||"알 수 없는 가수"}else if(kind==="folders"){k=t.path;n=t.path?t.path.split("/").pop():"폴더 없이 추가한 곡";s=t.path.includes("/")?t.path.split("/").slice(0,-1).join(" / "):""}else if(kind==="years"){if(!+t.year)continue;k=n=Math.floor(t.year/10)*10+"년대"}else{k=n=genreOf(t);if(!k)continue}
 let g=m.get(k);if(!g)m.set(k,g={k,n,s,ts:[],art:""});g.ts.push(t);if(!g.art)g.art=t.art}
 return[...m.values()].sort((a,b)=>cmp(a.n,b.n))}
const byNo=(a,b)=>(a.no||999)-(b.no||999)||cmp(a.file,b.file);
function dups(){const m=new Map();for(const t of T.values()){const k=(t.title+"|"+t.artist).toLowerCase().replace(/\s/g,"");(m.get(k)||m.set(k,[]).get(k)).push(t)}return[...m.values()].filter(a=>a.length>1&&Math.max(...a.map(t=>t.dur))-Math.min(...a.map(t=>t.dur))<4).flat()}
const smart=()=>{const a=[...T.values()];return[["like","좋아요",a.filter(t=>t.like).sort((x,y)=>cmp(x.title,y.title))],["most","많이 들은 곡",a.filter(t=>t.plays).sort((x,y)=>y.plays-x.plays).slice(0,100)],["recent","최근 들은 곡",a.filter(t=>t.last).sort((x,y)=>y.last-x.last).slice(0,100)],["new","최근 추가한 곡",a.sort((x,y)=>y.added-x.added).slice(0,100)],["never","아직 안 들은 곡",[...T.values()].filter(t=>!t.plays).sort((x,y)=>cmp(x.title,y.title))],["dup","중복 의심 곡",dups()],...Object.entries(MOOD).map(([k,v])=>["m:"+k,v[0]+" 곡",[...T.values()].filter(t=>inMood(t,k)).sort((x,y)=>cmp(x.title,y.title))]).filter(x=>x[2].length)]};
function match(q){const s=q.toLowerCase().normalize("NFC").trim(),w=s.split(/\s+/),c=/^[ㄱ-ㅎ\s]+$/.test(s);return[...T.values()].filter(t=>{const h=(t.title+" "+t.artist+" "+t.album+" "+t.path+" "+t.file).toLowerCase();return c?chosung(h).replace(/\s/g,"").includes(s.replace(/\s/g,"")):w.every(x=>h.includes(x))})}
let shown=[];
function songRow(t){return`<div class="row${t.id===curId?" on":""}" data-id="${t.id}" role="button" tabindex="0"><div class="art" data-k="${esc(t.art)}">${I.note}</div><div class="t"><b>${esc(t.title)}</b><small>${esc(t.artist||"알 수 없는 가수")}${t.bad?"  재생 불가":t.dur?"  "+fmt(t.dur):""}</small></div><button class="ib" data-more="${t.id}" aria-label="메뉴">${I.more}</button></div>`}
function chunk(box,arr,fn){let i=0;const s=document.createElement("div");box.append(s);if(io2)io2.disconnect();const add=()=>{const h=arr.slice(i,i+80).map(fn).join("");i+=80;s.insertAdjacentHTML("beforebegin",h);$$(".art[data-k]",box).forEach(e=>{if(e.dataset.k&&!e.dataset.o){e.dataset.o=1;artIO.observe(e)}});if(i>=arr.length){io2.disconnect();s.remove()}};
 io2=new IntersectionObserver(e=>{if(e[0].isIntersecting)add()},{root:$("#m"),rootMargin:"900px"});add();if(i<arr.length)io2.observe(s)}
function songs(ts,opt={}){shown=ts.map(t=>t.id);const m=$("#m");m.innerHTML=ts.length?`<div class="bar"><button class="btn p" data-p="0">${I.play}재생</button><button class="btn" data-p="1">${I.shuffle}셔플</button></div>${opt.note?`<p class="note">${opt.note}</p>`:""}<div class="meta"><span>${ts.length}곡, ${Math.round(ts.reduce((a,t)=>a+(t.dur||0),0)/60)}분</span>${opt.sort?`<button id="so">${SORT[sort][0]}</button>`:opt.list?`<button id="le">목록 편집</button>`:""}</div>`:`<div class="empty">${opt.empty||"곡이 없습니다"}</div>`;
 if(ts.length)chunk(m,ts,songRow);if($("#so"))$("#so").onclick=()=>{const d=sheet("<h3>정렬</h3>"+Object.entries(SORT).map(([k,v])=>`<button class="li" data-s="${k}">${v[0]}${k===sort?"<small>선택됨</small>":""}</button>`).join(""));$$(".li",d).forEach(b=>b.onclick=()=>{sort=b.dataset.s;kv.set("sort",sort);shut();render()})};
 const le=$("#le");if(le)le.onclick=()=>editList(opt.list);else if(opt.list&&!ts.length)m.insertAdjacentHTML("beforeend",`<div class="bar"><button class="btn" id="le">목록 편집</button></div>`),$("#le").onclick=()=>editList(opt.list)}
function gRow(g,ic){return`<button class="row" data-g="${esc(g.k)}"><div class="art">${ic}</div><div class="t"><b>${esc(g.n)}</b><small>${esc((g.s?g.s+"  ":"")+g.ts.length+"곡")}</small></div></button>`}
function render(){const m=$("#m"),q=$("#q").value,name=TABS.find(t=>t[0]===tab)[1];$$("#nav button").forEach(b=>b.setAttribute("aria-current",b.dataset.t===tab));$("#back").hidden=!sub;$("#h").textContent=sub?sub.n:name;$("#q").hidden=!!sub;
 if(!T.size&&tab!=="lists"){if(io2)io2.disconnect();m.innerHTML=`<div class="empty"><b>음악을 가져오세요</b>뮤직 폴더를 고르면 곡, 가수, 앨범, 폴더별로 자동 정리됩니다.<button class="btn p">폴더 가져오기</button><button class="btn">파일 고르기</button></div>`;const b=$$(".btn",m);b[0].onclick=()=>$("#fdir").click();b[1].onclick=()=>$("#ffile").click();return}
 if(q&&!sub){const a=match(q).sort(SORT[sort][1]),s=new Set(a),b=aiFind(q).filter(t=>!s.has(t));return songs([...a,...b],{empty:"검색 결과가 없습니다",note:b.length?`글자 일치 ${a.length}곡, AI가 고른 ${b.length}곡`:""})}
 if(sub&&sub.kind==="tidy")return tidy(m);if(tab==="home"&&!sub)return home(m);
 if(sub){if(sub.kind==="smart")return songs((smart().find(s=>s[0]===sub.k)||[0,0,[]])[2]);if(sub.kind==="list"){const l=lists.find(l=>l.id===sub.k);if(!l){sub=null;return render()}$("#h").textContent=l.name;return songs(idsOf(l).map(i=>T.get(i)).filter(Boolean),{list:l,empty:"곡 메뉴에서 이 목록에 추가하세요"})}
  const g=groups(sub.kind).find(g=>g.k===sub.k);if(!g){sub=null;return render()}return songs([...g.ts].sort(sub.kind==="artists"?(a,b)=>cmp(a.album,b.album)||byNo(a,b):sub.kind==="genres"||sub.kind==="years"?SORT.title[1]:sub.kind==="folders"?(a,b)=>cmp(a.file,b.file):byNo))}
 if(tab==="songs")return songs([...T.values()].sort(SORT[sort][1]),{sort:true});
 if(tab==="lists"){m.innerHTML=`<div class="bar"><button class="btn" id="nl">새 재생 목록</button><button class="btn" id="nr">조건 목록</button></div>`+lists.map(l=>`<button class="row" data-l="${l.id}"><div class="art">${I.list}</div><div class="t"><b>${esc(l.name)}</b><small>${idsOf(l).filter(i=>T.has(i)).length}곡${l.rule?", 조건":""}</small></div></button>`).join("")+"<h2>자동 목록</h2>"+smart().map(s=>`<button class="row" data-sm="${s[0]}" data-n="${s[1]}"><div class="art">${s[0]==="like"?I.heartOn:I.list}</div><div class="t"><b>${s[1]}</b><small>${s[2].length}곡</small></div></button>`).join("");const g=groups("genres");if(g.length)m.insertAdjacentHTML("beforeend","<h2>장르</h2>"+g.map(x=>gRow(x,I.note)).join(""));const yr=groups("years");if(yr.length)m.insertAdjacentHTML("beforeend","<h2>연도</h2>"+yr.map(x=>gRow({...x,k:"y:"+x.k},I.note)).join(""));$("#nr").onclick=()=>ruleSheet();$("#nl").onclick=()=>ask("새 재생 목록","",n=>{newList(n,[]);render()});return}
 const g=groups(tab);if(tab==="albums"){m.innerHTML=g.length?`<div class="grid"></div>`:`<div class="empty">앨범 정보가 있는 곡이 없습니다. 폴더 탭을 이용하세요.</div>`;if(g.length)chunk($(".grid"),g,x=>`<button data-g="${esc(x.k)}"><div class="art" data-k="${esc(x.art)}">${I.disc}</div><b>${esc(x.n)}</b><small>${esc(x.s)}</small></button>`);return}
 m.innerHTML="";chunk(m,g,x=>gRow(x,tab==="artists"?I.man:I.dir))}
$("#m").onclick=e=>{const mo=e.target.closest("[data-more]");if(mo)return menu(T.get(mo.dataset.more));const hh=e.target.closest("[data-h]"),one=e.target.closest("[data-one]");if(hh)return homeClick(hh.dataset.h);if(one){if(one.dataset.one===curId){if(au.paused)toggle();return openNP()}return playIds([...one.parentNode.children].map(x=>x.dataset.one),one.dataset.one)}const p=e.target.closest("[data-p]");if(p)return playIds(shown,null,p.dataset.p==="1");
 const r=e.target.closest("[data-id]");if(r){if(r.dataset.id===curId){if(au.paused)toggle();return openNP()}return playIds(shown,r.dataset.id)}
 const o=e.target.closest("[data-g],[data-sm],[data-l]");if(!o)return;const n=o.dataset.n||(o.querySelector("b")||o).textContent;sub=o.dataset.g!==undefined?{kind:tab==="lists"?(o.dataset.g.startsWith("y:")?"years":"genres"):tab,k:tab==="lists"?o.dataset.g.replace(/^y:/,""):o.dataset.g,n}:o.dataset.sm?{kind:"smart",k:o.dataset.sm,n}:{kind:"list",k:o.dataset.l,n};sub.y=$("#m").scrollTop;render();$("#m").scrollTop=0};
$("#back").onclick=()=>{sub=null;render()};let qt;$("#q").oninput=()=>{clearTimeout(qt);qt=setTimeout(render,150)};$("#add").onclick=addSheet;
function newList(name,ids){const l={id:crypto.randomUUID(),name,ids,at:Date.now()};lists.push(l);saveList(l);return l}const saveList=l=>tx(["lists"],s=>s("lists").put(l,l.id)).catch(()=>toast("저장하지 못했습니다"));
function editList(l){if(l.rule)return ruleSheet(l);const d=sheet(`<h3>${esc(l.name)}</h3><button class="li" data-x="n">이름 바꾸기</button>`+l.ids.filter(i=>T.has(i)).map(i=>`<div class="li"><span>${esc(T.get(i).title)}</span><button class="ib" data-rm="${i}" aria-label="빼기" style="color:var(--bad);width:56px">빼기</button></div>`).join("")+`<button class="btn d" data-x="d">목록 삭제</button><button class="btn" data-x="c">닫기</button>`);d.onclick=e=>{const r=e.target.closest("[data-rm]"),x=e.target.closest("[data-x]");if(r){l.ids=l.ids.filter(i=>i!==r.dataset.rm);saveList(l);r.parentNode.remove();render()}else if(x){d.onclick=null;const k=x.dataset.x;if(k==="n")ask("목록 이름",l.name,n=>{l.name=n;saveList(l);render()});else if(k==="d")sure("목록 삭제","곡은 지워지지 않습니다.","삭제",()=>{lists=lists.filter(y=>y!==l);tx(["lists"],s=>s("lists").delete(l.id));sub=null;render()});else shut()}}}
function menu(t){if(!t)return;const d=sheet(`<h3>${esc(t.title)}</h3><p>${esc([t.artist,t.album].filter(Boolean).join(", ")||t.file)}</p>`+[["n","바로 다음에 재생"],["l",t.like?"좋아요 취소":"좋아요"],["p","재생 목록에 추가"],["i","비슷한 곡 이어 듣기"],["e","곡 정보 수정"],["s","파일 내보내기"]].map(x=>`<button class="li" data-x="${x[0]}">${x[1]}</button>`).join("")+`<p style="margin-top:12px">${esc((t.path?t.path+"/":"")+t.file)}<br>${mb(t.size)}, ${t.plays}번 재생${t.ai&&t.ai.v?`<br>AI 추정: ${esc(t.ai.g)} ${Math.round(t.ai.gp*100)}%, 약 ${t.ai.bpm} BPM${Object.keys(MOOD).filter(x=>inMood(t,x)).map(x=>", "+MOOD[x][0]).join("")}`:""}</p><button class="btn d" data-x="d">앱에서 삭제</button><button class="btn" data-x="c">닫기</button>`);
 d.onclick=async e=>{const x=e.target.closest("[data-x]");if(!x)return;d.onclick=null;shut();const k=x.dataset.x;
  if(k==="n"){if(!curId)return playIds([t.id]);if(t.id===curId)return;P.q=P.q.filter(i=>i!==t.id);P.i=P.q.indexOf(curId);P.q.splice(P.i+1,0,t.id);prepare();toast("다음에 재생합니다")}
  if(k==="l")like(t);if(k==="i")playSimilar(t);if(k==="p")pick([t.id]);if(k==="e")edit(t);
  if(k==="s"){const b=await readFile(t.id),f=new File([b],t.file,{type:b.type});if(navigator.canShare&&navigator.canShare({files:[f]}))navigator.share({files:[f]}).catch(()=>{});else{const a=document.createElement("a");a.href=URL.createObjectURL(f);a.download=t.file;a.click()}}
  if(k==="d"){await trash(t);render();undo("삭제했습니다",async()=>{await untrash(t);render()})}}}
function like(t){t.like=!t.like;save(t);paint();toast(t.like?"좋아요에 추가했습니다":"좋아요를 취소했습니다")}
function pick(ids){const d=sheet("<h3>재생 목록에 추가</h3>"+lists.filter(l=>!l.rule).map(l=>`<button class="li" data-l="${l.id}">${esc(l.name)}<small>${l.ids.length}곡</small></button>`).join("")+`<button class="btn p">새 재생 목록</button>`);$$(".li",d).forEach(b=>b.onclick=()=>{const l=lists.find(l=>l.id===b.dataset.l);for(const i of ids)if(!l.ids.includes(i))l.ids.push(i);saveList(l);shut();toast(`${l.name}에 추가했습니다`)});$(".btn",d).onclick=()=>ask("새 재생 목록","",n=>{newList(n,ids);toast("추가했습니다");render()})}
function edit(t){const F=[["title","제목"],["artist","가수"],["album","앨범"],["genre","장르"],["year","연도"]];const d=sheet("<h3>곡 정보 수정</h3>"+F.map(f=>`<label>${f[1]}<input type="text" data-f="${f[0]}" value="${esc(t[f[0]])}"></label>`).join("")+`<button class="btn" id="sw">제목과 가수 바꾸기</button><button class="btn p">저장</button><button class="btn">취소</button>`);const b=$$(".btn:not(#sw)",d);$("#sw").onclick=()=>{const x=$("[data-f=title]",d),y=$("[data-f=artist]",d);[x.value,y.value]=[y.value,x.value]};b[0].onclick=()=>{$$("input",d).forEach(i=>t[i.dataset.f]=i.value.trim());if(!t.title)t.title=t.file;save(t);shut();render();paint();if(t.id===curId)meta()};b[1].onclick=shut}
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
function tick(){if(holding)return;const d=au.duration||cur()?.dur||0,c=lazy?resume:au.currentTime,p=d?c/d:0;$("#mp").style.width=p*100+"%";if(!$("#np").classList.contains("open"))return;if(!drag){$("#sk").value=p*1000;$("#sk").style.setProperty("--p",p*100+"%");$("#t0").textContent=fmt(c)}$("#t1").textContent="-"+fmt(d-c);
 if(lyOn&&lyT.length){let i=-1;while(i+1<lyT.length&&lyT[i+1][0]<=c+.2)i++;const ps=$$("#lyr p");if(ps[i]&&!ps[i].classList.contains("on")){ps.forEach(x=>x.classList.remove("on"));ps[i].classList.add("on");$("#lyr").scrollTo({top:ps[i].offsetTop-$("#lyr").offsetTop-$("#lyr").clientHeight/3,behavior:"smooth"})}}}
function lyrics(){const t=cur(),e=$("#lyr");$("#cover").hidden=lyOn;e.hidden=!lyOn;$('[data-a=lyrics]').classList.toggle("act",lyOn);if(!t)return;lyId=t.id;lyT=t.lyrics?parseLrc(t.lyrics):[];e.classList.toggle("plain",!lyT.length);e.scrollTop=0;
 if(lyT.length)e.innerHTML=lyT.map((l,i)=>`<p data-i="${i}">${esc(l[1])||"&nbsp;"}</p>`).join("");else if(t.lyrics)e.textContent=t.lyrics;else{e.innerHTML=`가사가 없습니다.<button class="btn" id="fl">인터넷에서 가사 찾기</button><small>제목과 가수 이름만 LRCLIB로 보냅니다. 음악 파일은 보내지 않습니다.</small>`;$("#fl").onclick=()=>findLyrics(t)}}
$("#lyr").onclick=e=>{const p=e.target.closest("[data-i]");if(p)seek(lyT[p.dataset.i][0])};
$("#sk").oninput=e=>{drag=true;const v=e.target.value/1000;e.target.style.setProperty("--p",v*100+"%");$("#t0").textContent=fmt(v*(au.duration||cur()?.dur||0))};$("#sk").onchange=e=>{drag=false;const d=au.duration||cur()?.dur;if(d)seek(Math.min(e.target.value/1000*d,d-.5))};
/* ---------- 설정 ---------- */
$("#set").onclick=async()=>{let est={},per=false;try{est=await navigator.storage.estimate();per=await navigator.storage.persisted()}catch(e){}const sz=[...T.values()].reduce((a,t)=>a+t.size,0);
 const d=sheet(`<h3>설정</h3><div class="li"><span>저장된 음악</span><small>${T.size}곡, ${mb(sz)}</small></div>${est.quota?`<div class="li"><span>사용 가능한 공간</span><small>약 ${mb(est.quota-est.usage)}</small></div>`:""}<div class="li"><span>자동 삭제 방지</span><small>${per?"켜짐":"iPhone이 허용하지 않음"}</small></div>${left?`<div class="li"><span>저장 방식 변환</span><small>${left}곡 남음</small></div>`:""}<button class="li" data-x="t"><span>최근 삭제한 곡</span><small>${Tr.size}곡</small></button><button class="li" data-x="b"><span>백업 저장</span><small>목록, 좋아요, 가사, AI 분류</small></button><button class="li" data-x="r"><span>백업 불러오기</span></button><button class="li" data-x="l"><span>재생 기록</span><small>잠금 화면 문제 확인용</small></button><p>홈 화면에서 이 앱을 지우면 앱 안의 음악도 함께 지워집니다. 원본은 따로 보관하세요.</p><p>X Music ${VER}</p><button class="btn d" data-x="d">모든 곡 삭제</button><button class="btn" data-x="c">닫기</button>`);
 $$("[data-x]",d).forEach(b=>b.onclick=()=>{const k=b.dataset.x;if(k==="c")shut();if(k==="t")trashSheet();if(k==="b")backup();if(k==="r")$("#fbak").click();if(k==="l"){const e=sheet(`<h3>재생 기록</h3><p style="white-space:pre-wrap;font-size:14px;user-select:text;-webkit-user-select:text">${esc([...logs].reverse().join("\n")||"기록이 없습니다")}</p><button class="btn">기록 지우기</button><button class="btn">닫기</button>`),b=$$(".btn",e);b[0].onclick=()=>{logs.length=0;kv.set("log",logs);shut()};b[1].onclick=shut}
  if(k==="d")sure("모든 곡 삭제","앱에 저장된 곡과 재생 목록을 모두 지웁니다. 원본 폴더의 파일은 그대로입니다.","모두 삭제",async()=>{au.pause();au.removeAttribute("src");curId=null;P.q=[];P.i=-1;await tx(["tracks","files","art","lists"],s=>["tracks","files","art","lists"].forEach(n=>s(n).clear()));T.clear();Tr.clear();vecs.clear();lists=[];artC.clear();sub=null;render();paint()})})};
/* ---------- 시작 ---------- */
(async()=>{const ios=/iPhone|iPad|iPod/.test(navigator.userAgent),app=navigator.standalone||matchMedia("(display-mode:standalone)").matches;
 try{await openDB();for(const t of await all("tracks")){if(!t.trash)T.set(t.id,t);else Tr.set(t.id,t)}for(const t of[...Tr.values()])if(t.trash<Date.now()-30*864e5)purge(t);lists=(await all("lists")).sort((a,b)=>a.at-b.at)}catch(e){$("#m").innerHTML=`<div class="empty"><b>저장소를 열 수 없습니다</b>Safari의 Private 모드에서는 쓸 수 없습니다.</div>`;return}
 $("#fbak").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f){shut();restore(f)}};aiRecover();head().catch(()=>{});if(!T.size)tab="songs";const cc=kv.get("chkcur",null),boots=kv.get("boots",0),safe=boots>=2;kv.set("boots",boots+1);setTimeout(()=>kv.set("boots",0),25e3);if(cc){kv.set("chkcur",null);const t=T.get(cc);if(t){t.chk=1;save(t);log("점검 중 앱이 꺼져 건너뜀: "+t.title)}}if(safe){log("안전 모드로 시작");toast("안전 모드로 열었습니다")}
 render();const s=kv.get("q",null);if(!safe&&s&&s.q){const id=s.q[s.i];P.q=s.q.filter(i=>T.has(i));base=[...P.q];P.i=P.q.indexOf(id);if(P.i>=0){curId=id;lazy=true;resume=kv.get("pos",0);meta();paint();setTimeout(()=>{if(lazy&&!running&&(cur()?.size||0)<3e7)jump(P.i,false,resume)},2500)}}
 if(!safe)setTimeout(()=>upgrade(),4000);
 if(ios&&!app){const d=sheet(`<h3>먼저 홈 화면에 추가하세요</h3><p>Safari와 홈 화면 앱은 저장 공간이 다릅니다. 음악은 꼭 홈 화면 앱에서 가져와야 합니다.</p><ol><li>Safari의 Share 버튼을 누릅니다</li><li>Add to Home Screen을 누릅니다</li><li>홈 화면의 X Music을 엽니다</li></ol><button class="btn">알겠습니다</button>`);$(".btn",d).onclick=shut}
 if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{})})();
document.addEventListener("visibilitychange",()=>{if(document.hidden){kv.set("boots",0);if(!au.paused)log("화면 꺼짐, 준비된 곡 "+urls.size+"개");return}paint();tick();if(broken&&want&&curId){broken=false;log("화면을 켜서 다시 재생");jump(P.i,true,holding?0:last)}});
// iOS가 상태 막대 높이만큼 화면을 짧게 잡으면 아래 여백이 두 번 들어가므로 하나를 뺀다
function fit(){const z=screen.width/innerWidth,gap=screen.height/z-innerHeight;document.documentElement.style.setProperty("--sb",navigator.standalone&&gap>20&&gap<110?"0px":"env(safe-area-inset-bottom)")}addEventListener("resize",fit);fit();
if("serviceWorker"in navigator&&navigator.serviceWorker.controller)navigator.serviceWorker.addEventListener("controllerchange",()=>{if(au.paused&&!importing)location.reload();else toast("새 버전이 있습니다. 앱을 닫았다 다시 여세요")});
