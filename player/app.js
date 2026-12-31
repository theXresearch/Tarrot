"use strict";
/* X Player: 폰에 받아 둔 영상을 보는 앱. 영상은 이 폰 안(IndexedDB)에만 저장하고 어디로도 보내지 않는다.
   저장·잠금 화면 소리·화면 돌리기는 Muxic(../music)에서 검증한 방식과 같다. */
const VER="1.1",$=s=>document.querySelector(s),nap=ms=>new Promise(r=>setTimeout(r,ms)),esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const kv={get(k,d){try{const v=localStorage.getItem("xp."+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem("xp."+k,JSON.stringify(v))}catch(e){}}};
const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`,I={add:svg('<path d="M12 5v14M5 12h14"/>'),set:svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),more:svg('<circle cx="12" cy="5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="19" r="1.2" fill="currentColor"/>'),
 film:svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>'),play:svg('<path d="M7 4.5v15l12-7.500z"/>'),pause:svg('<path d="M8 5v14M16 5v14" stroke-width="4"/>'),down:svg('<path d="M5 9l7 7 7-7"/>'),fit:svg('<path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4"/>'),turn:svg('<path d="M4 12a8 8 0 1 0 3-6.200M4 4v4.500h4.500"/>'),pip:svg('<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="11" width="7" height="6" rx="1" fill="currentColor"/>'),next:svg('<path d="M6 5v14l10-7zM19 5v14"/>'),ok:svg('<path d="M5 12l5 5 9-10"/>')};
const fmt=t=>{t=Math.max(0,Math.floor(t||0));const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=String(t%60).padStart(2,"0");return h?`${h}:${String(m).padStart(2,"0")}:${s}`:`${m}:${s}`},mb=b=>b>=1e9?(b/1e9).toFixed(1)+"GB":Math.max(1,Math.round(b/1e6))+"MB";
let toT;function toast(s){const t=$("#toast");t.textContent=s;t.hidden=false;clearTimeout(toT);toT=setTimeout(()=>t.hidden=true,3200)}
const sheet=h=>{const s=$("#sh"),d=s.firstElementChild;d.innerHTML=h;d.scrollTop=0;s.hidden=false;$("#toast").hidden=true;return d},shut=()=>{$("#sh").hidden=true};$("#sh").onclick=e=>{if(e.target.id==="sh")shut()};

/* 저장소. iPhone은 저장소 연결을 아무 때나 끊을 수 있어, 끊기면 다시 이어 한 번 더 한다 */
const DB={d:null,open(){return this.d||(this.d=new Promise((ok,no)=>{const r=indexedDB.open("xplayer",1);r.onupgradeneeded=()=>["v","f","t"].forEach(n=>r.result.createObjectStore(n));r.onsuccess=()=>{r.result.onclose=()=>{this.d=null};r.result.onversionchange=()=>{r.result.close();this.d=null};ok(r.result)};r.onerror=()=>{this.d=null;no(r.error)}}))},
 async run(st,mode,fn){for(let i=0;;i++)try{const d=await this.open();return await new Promise((ok,no)=>{const t=d.transaction(st,mode),q=fn(n=>t.objectStore(n));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error||new Error("저장이 중단됨"))})}catch(e){if(i||!e||e.name==="QuotaExceededError")throw e;this.d=null;await nap(200)}},
 get:(n,k)=>DB.run([n],"readonly",s=>s(n).get(k)),put:(n,k,v)=>DB.run([n],"readwrite",s=>{s(n).put(v,k)})};
const V=new Map(),art=new Map(),save=v=>DB.put("v",v.id,v).catch(()=>{});
let q="",sort=kv.get("sort","new"),sel=null;
const S={bg:kv.get("bg",true),next:kv.get("next",true)};
const SORT={new:["최근 넣은 순",(a,b)=>b.added-a.added],name:["이름 순",(a,b)=>a.name.localeCompare(b.name,"ko",{numeric:true})],seen:["최근 본 순",(a,b)=>b.last-a.last||b.added-a.added],big:["큰 파일 순",(a,b)=>b.size-a.size]};
const listed=()=>[...V.values()].filter(v=>!q||v.name.normalize("NFC").toLowerCase().includes(q.toLowerCase())).sort(SORT[sort][1]);
const going=v=>v.pos>5&&!v.done;

/* 화면: 목록 */
const app=matchMedia("(display-mode:standalone)").matches||navigator.standalone===true,ios=/iPhone|iPad/.test(navigator.userAgent);
const th=v=>`<div class="th" data-t="${v.id}">${art.has(v.id)?"":I.film}${v.dur?`<i>${fmt(v.dur)}</i>`:""}${going(v)&&v.dur?`<u style="width:${Math.min(100,v.pos/v.dur*100)}%"></u>`:""}</div>`;
const sub=v=>[v.bad?"재생 안 됨":v.done?"다 봄":going(v)&&v.dur?fmt(v.dur-v.pos)+" 남음":"",mb(v.size)].filter(Boolean).join(" · ");
function items(){const l=listed();return l.length?l.map(v=>`<div class="it" data-id="${v.id}"><button class="go" data-a="${sel?"sel":"open"}">${sel?`<div class="ck ${sel.has(v.id)?"on":""}">${sel.has(v.id)?I.ok:""}</div>`:""}${th(v)}<div class="tx"><b>${esc(v.name)}</b><small>${sub(v)}</small></div></button>${sel?"":`<button class="ib" data-a="more" aria-label="메뉴">${I.more}</button>`}</div>`).join(""):`<p style="color:var(--sub)">찾는 영상이 없습니다</p>`}
function paintArt(){document.querySelectorAll("[data-t]").forEach(e=>{const a=art.get(e.dataset.t);if(a)e.style.backgroundImage=`url(${a})`})}
function render(){const m=$("#m"),n=V.size,last=[...V.values()].filter(v=>going(v)&&!v.bad).sort((a,b)=>b.last-a.last)[0];
 const tip=!app&&ios?`<div class="note"><b>먼저 홈 화면에 추가하세요</b>Safari 아래 공유 버튼 → <b style="display:inline">Add to Home Screen</b>. 홈 화면의 X Player와 이 Safari 화면은 보관함이 서로 달라, 영상은 홈 화면 앱에서 넣어야 합니다.</div>`:"";
 if(!n){m.innerHTML=tip+`<div class="empty">${I.film}<b>받은 영상을 넣어 주세요</b>한 번 넣으면 인터넷 없이 언제든 볼 수 있습니다.<button class="btn p" data-a="files">영상 고르기</button><button class="btn" data-a="dir">폴더째 넣기</button><p style="font-size:14px">영상은 이 폰 안에만 저장되고 어디로도 보내지 않습니다.</p></div>`;return}
 m.innerHTML=tip+(last&&!sel&&!q?`<h2>이어 보기</h2><button class="cont" data-a="open" data-id="${last.id}">${th(last)}<div class="tx"><b>${esc(last.name)}</b><small>${sub(last)}</small></div></button><h2>모든 영상</h2>`:"")+
 `<div class="tools">${sel?`<button class="chip" data-a="all">모두</button><button class="chip" data-a="del" style="color:var(--ac)">${sel.size}개 삭제</button><button class="chip" data-a="end">완료</button>`:`${n>5?`<input type="search" id="q" placeholder="영상 ${n}개에서 찾기" value="${esc(q)}">`:""}<button class="chip" data-a="sort">${SORT[sort][0]}</button><button class="chip" data-a="pick">선택</button>`}</div><div id="list">${items()}</div>`;
 paintArt();const i=$("#q");if(i)i.oninput=()=>{q=i.value.trim();$("#list").innerHTML=items();paintArt()}}
$("#m").onclick=e=>{const b=e.target.closest("[data-a]");if(!b)return;const id=(b.closest("[data-id]")||{dataset:{}}).dataset.id,a=b.dataset.a;
 if(a==="open")Play.open(id);else if(a==="files")$("#ff").click();else if(a==="dir")$("#fd").click();else if(a==="more")menu(V.get(id));
 else if(a==="pick"){sel=new Set();render()}else if(a==="end"){sel=null;render()}else if(a==="sel"){sel.has(id)?sel.delete(id):sel.add(id);render()}else if(a==="all"){const l=listed();sel=sel.size===l.length?new Set():new Set(l.map(v=>v.id));render()}else if(a==="del"&&sel.size)askDel([...sel]);
 else if(a==="sort"){const d=sheet(`<h3>정렬</h3>`+Object.entries(SORT).map(([k,x])=>`<button class="row" data-k="${k}"><span>${x[0]}</span>${k===sort?I.ok:""}</button>`).join(""));d.onclick=e=>{const k=e.target.closest("[data-k]");if(k){sort=k.dataset.k;kv.set("sort",sort);shut();render()}}}};
function menu(v){const d=sheet(`<h3>${esc(v.name)}</h3><p>${sub(v)}</p><button class="btn" data-x="0">처음부터 보기</button><button class="btn" data-x="n">이름 바꾸기</button><button class="btn" data-x="s">다른 앱으로 보내기</button><button class="btn d" data-x="d">삭제</button>`);let f=null;fileOf(v).then(x=>f=x).catch(()=>{});
 d.onclick=async e=>{const x=e.target.closest("[data-x]");if(!x)return;const k=x.dataset.x;if(k==="0"){shut();v.pos=0;v.done=false;Play.open(v.id)}
  else if(k==="d")askDel([v.id]);else if(k==="s"){if(!f)return toast("영상을 여는 중입니다. 다시 눌러 주세요");shut();const o={files:[f]};if(!navigator.canShare||!navigator.canShare(o))return toast("이 영상은 보낼 수 없습니다");navigator.share(o).catch(e=>{if(e.name!=="AbortError")toast("보내지 못했습니다")})}
  else if(k==="n"){const d=sheet(`<h3>이름 바꾸기</h3><input type="text" value="${esc(v.name)}"><button class="btn p">저장</button>`),i=d.querySelector("input");i.focus();d.onclick=e=>{if(!e.target.closest(".btn"))return;const s=i.value.trim();if(s){v.name=s;save(v);render()}shut()}}}}
const fileOf=async v=>{const b=await DB.get("f",v.id);if(!b)throw new Error("없음");const ext=(/\.[a-z0-9]+$/i.exec(v.file)||[".mp4"])[0],type=/\.mov$/i.test(ext)?"video/quicktime":/\.webm$/i.test(ext)?"video/webm":"video/mp4";return new File([b],v.name.replace(/[\/\\:*?"<>|]/g," ").slice(0,120)+ext,{type:b.type||type})};
function askDel(ids){const n=ids.length,s=ids.reduce((a,i)=>a+V.get(i).size,0),d=sheet(`<h3>${n===1?esc(V.get(ids[0]).name):n+"개 영상"} 삭제</h3><p>X Player 안의 영상만 지웁니다 (${mb(s)}). Files에 있는 원본은 그대로입니다.</p><button class="btn p">삭제</button><button class="btn" data-n="1">취소</button>`);
 d.onclick=async e=>{const b=e.target.closest(".btn");if(!b)return;shut();if(b.dataset.n)return;const g=new Set(kv.get("gone",[]));try{await DB.run(["v","f","t"],"readwrite",st=>{ids.forEach(i=>{st("v").delete(i);st("f").delete(i);st("t").delete(i)})})}catch(e){return toast("지우지 못했습니다. 다시 해 주세요")}ids.forEach(i=>{const v=V.get(i);g.add(key(v.file,v.size));V.delete(i);art.delete(i)});kv.set("gone",[...g].slice(-2000));sel=null;render();toast("삭제했습니다")}}
$("#bset").innerHTML=I.set;$("#badd").innerHTML=I.add;
$("#badd").onclick=()=>{const d=sheet(`<h3>영상 넣기</h3><button class="btn p">영상 고르기</button><button class="btn">폴더째 넣기 (새 영상만)</button><p>받은 영상은 보통 Files의 <b>Downloads</b> 폴더에 있습니다. 여러 개를 한꺼번에 골라도 됩니다.</p><p>X Player가 폰 안에 따로 보관하므로, 넣은 뒤에는 Files의 원본을 지워도 볼 수 있습니다.</p>`),b=d.querySelectorAll(".btn");b[0].onclick=()=>{$("#ff").click();shut()};b[1].onclick=()=>{$("#fd").click();shut()}};
$("#bset").onclick=async()=>{let free="";try{const e=await navigator.storage.estimate();free=` · 더 넣을 수 있는 용량 약 ${mb(e.quota-e.usage)}`}catch(e){}const seen=[...V.values()].filter(v=>v.done),sum=[...V.values()].reduce((a,v)=>a+v.size,0);
 const d=sheet(`<h3>설정</h3><button class="row" data-s="bg"><span>화면을 꺼도 소리 계속<small>잠금 화면에서도 들립니다. 소리와 입 모양이 어긋나면 끄세요</small></span><div class="sw ${S.bg?"on":""}"></div></button><button class="row" data-s="next"><span>끝나면 다음 영상 재생</span><div class="sw ${S.next?"on":""}"></div></button><p>영상 ${V.size}개, ${mb(sum)}${free}</p>${seen.length?`<button class="btn d" data-s="seen">다 본 영상 ${seen.length}개 삭제</button>`:""}<p>X Player ${VER} · theXresearch</p>`);
 d.onclick=e=>{const b=e.target.closest("[data-s]");if(!b)return;const k=b.dataset.s;if(k==="seen")return askDel(seen.map(v=>v.id));S[k]=!S[k];kv.set(k,S[k]);b.querySelector(".sw").classList.toggle("on",S[k])}};

/* 넣기 */
const key=(n,s)=>n.normalize("NFC")+"|"+s,OKV=/\.(mp4|m4v|mov|webm)$/i,NOV=/\.(mkv|avi|wmv|flv|mpe?g|ts|rmvb)$/i;let adding=false;
async function add(fl,dir){if(adding)return toast("넣는 중입니다");const all=[...fl].filter(f=>!f.name.startsWith("._")),fs=all.filter(f=>OKV.test(f.name)||/^video\/(mp4|quicktime|webm)/.test(f.type)),no=all.filter(f=>NOV.test(f.name)).length;if(!fs.length)return toast(no?"iPhone이 재생하지 못하는 형식입니다 (MKV·TS 등)":"영상 파일이 없습니다");
 adding=true;const bar=$("#bar"),lab=bar.firstElementChild,pr=bar.querySelector("i"),have=new Set([...V.values()].map(v=>key(v.file,v.size))),gone=new Set(dir?kv.get("gone",[]):[]);const t0=Date.now();let ok=0,dup=0,skip=0,err=0,full=false;bar.hidden=false;
 try{navigator.storage.persist&&await Promise.race([navigator.storage.persist(),nap(1500)])}catch(e){}
 for(let i=0;i<fs.length;i++){const f=fs[i],k=key(f.name,f.size);lab.textContent=`넣는 중 ${i+1}/${fs.length} · ${f.name}`.slice(0,70);pr.style.width=(i+.5)/fs.length*100+"%";if(have.has(k)){dup++;continue}if(gone.has(k)){skip++;continue}if(!f.size){err++;continue}
  try{const e=await navigator.storage.estimate();if(e.quota-e.usage<f.size*1.02){full=true;break}}catch(e){}
  const v={id:crypto.randomUUID(),file:f.name.normalize("NFC"),name:f.name.normalize("NFC").replace(/\.[a-z0-9]{2,4}$/i,""),size:f.size,dur:0,pos:0,done:false,last:0,added:t0+(fs.length-i)/1e3};
  try{await DB.run(["v","f"],"readwrite",s=>{s("f").put(f,v.id);s("v").put(v,v.id)});V.set(v.id,v);have.add(k);ok++;if($("#p").hidden&&!sel)render()}catch(e){if(e&&e.name==="QuotaExceededError"){full=true;break}err++}}
 bar.hidden=true;adding=false;render();toast([ok&&`${ok}개 넣었습니다`,dup&&`${dup}개는 이미 있음`,skip&&`${skip}개는 전에 지운 영상이라 뺌`,no&&`${no}개는 재생 못 하는 형식`,err&&`${err}개는 읽지 못함`,full&&"폰 저장 공간이 부족해 멈춤"].filter(Boolean).join(", "));thumbs()}
$("#ff").onchange=e=>{const f=[...e.target.files];e.target.value="";if(f.length)add(f,false)};$("#fd").onchange=e=>{const f=[...e.target.files];e.target.value="";if(f.length)add(f,true)};

/* 목록 그림: 한 번에 하나씩, 영상을 보는 동안은 쉼 */
let thumbing=false;async function frame(b){const v=document.createElement("video"),u=URL.createObjectURL(b);v.muted=true;v.playsInline=true;v.preload="auto";v.className="probe";document.body.append(v);const ev=(n,ms)=>new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error("timeout")),ms);v.addEventListener(n,()=>{clearTimeout(t);ok()},{once:true});v.addEventListener("error",()=>{clearTimeout(t);no(new Error("error"))},{once:true})});
 try{const l=ev("loadeddata",12e3);v.src=u;v.load();v.play().then(()=>v.pause()).catch(()=>{});await l;const s=ev("seeked",8e3);v.currentTime=Math.min(12,(v.duration||10)*.15);await s;const w=480,h=Math.round(w*v.videoHeight/v.videoWidth)||270,c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{willReadFrequently:true});
  for(let k=0;k<3;k++){await Promise.race([new Promise(r=>v.requestVideoFrameCallback?v.requestVideoFrameCallback(r):setTimeout(r,250)),nap(700)]);g.drawImage(v,0,0,w,h);const d=g.getImageData(0,0,w,h).data;let s=0,n=0;for(let i=0;i<d.length;i+=3996){s+=d[i]+d[i+1]+d[i+2];n++}if(s/n>=24)break;if(k===1&&v.duration>30)v.currentTime=v.duration*.4;await nap(300)}
  return{img:c.toDataURL("image/jpeg",.78),dur:v.duration}}finally{v.removeAttribute("src");v.load();v.remove();URL.revokeObjectURL(u)}}
async function thumbs(){if(thumbing)return;thumbing=true;try{for(const v of[...V.values()]){if(art.has(v.id)||v.tries>1)continue;while(!$("#p").hidden||document.hidden||adding)await nap(1500);if(!V.has(v.id))continue;v.tries=(v.tries||0)+1;await save(v);try{const r=await frame(await fileOf(v));if(isFinite(r.dur))v.dur=r.dur;await DB.put("t",v.id,r.img);art.set(v.id,r.img);await save(v);document.querySelectorAll(`[data-t="${v.id}"]`).forEach(e=>{e.outerHTML=th(v)});paintArt()}catch(e){}await nap(100)}}finally{thumbing=false}}

/* 보기. '화면을 꺼도 소리 계속'이 켜져 있으면 <audio>가 소리와 시간을 맡고, 소리 없는 <video>가 따라간다 (잠금 화면에서도 이어짐).
   꺼져 있거나 그 방법이 안 되는 파일이면 <video> 하나로 재생한다 */
const vd=$("#vd"),au=$("#au"),P=$("#p"),C=$("#c");
const Play={v:null,url:null,m:vd,want:false,rate:kv.get("rate",1),drag:false,ct:0,saved:0,load:0,
 bless(){for(const e of[au,vd])if(!e.src)e.load()},
 async open(id){const v=V.get(id);if(!v)return;this.bless();this.keep();const n=++this.load;this.stop();this.v=v;P.hidden=false;document.body.style.overflow="hidden";P.classList.toggle("fill",kv.get("fill",false));$("#pt").textContent=v.name;this.paint();this.ctl();let f;try{f=await fileOf(v)}catch(e){toast("영상을 열지 못했습니다. 다시 눌러 주세요");return this.close()}if(n!==this.load)return;
  this.url=URL.createObjectURL(f);this.at=v.pos>5&&!v.done&&(!v.dur||v.pos<v.dur-5)?v.pos:0;v.done=false;v.last=Date.now();save(v);this.use(S.bg?au:vd);this.play();this.session()},
 use(m){this.m=m;const dual=m===au;vd.muted=dual;for(const e of dual?[au,vd]:[vd]){e.src=this.url;e.load()}if(!dual){au.removeAttribute("src");au.load()}},
 play(){this.want=true;const m=this.m,n=this.load;m.playbackRate=this.rate;const p=m.play();if(p)p.catch(e=>{if(n===this.load&&e.name==="NotAllowedError"){this.want=false;this.ctl();toast("▶ 를 한 번 눌러 주세요")}});if(m===au){vd.muted=true;vd.play().catch(()=>{})}this.paint()},
 pause(){this.want=false;this.m.pause();vd.pause();this.keep();this.paint()},toggle(){this.m.ended?(this.seek(0),this.play()):this.m.paused?this.play():this.pause()},
 seek(t){const m=this.m,d=m.duration;if(!d)return;m.currentTime=Math.max(0,Math.min(d-.3,t));if(m===au)vd.currentTime=m.currentTime;this.paint()},
 keep(){const v=this.v,m=this.m;if(!v||!m.duration||!isFinite(m.duration))return;v.dur=m.duration;if(!v.done)v.pos=m.currentTime;save(v);this.saved=Date.now()},
 stop(){this.want=false;for(const e of[au,vd]){e.pause();e.removeAttribute("src")}if(this.url)URL.revokeObjectURL(this.url);this.url=null;this.v=null},
 close(){this.keep();if(pip()&&vd.webkitSetPresentationMode)vd.webkitSetPresentationMode("inline");else if(document.pictureInPictureElement)document.exitPictureInPicture().catch(()=>{});this.load++;this.stop();for(const e of[au,vd])e.load();P.hidden=true;turn(false);document.body.style.overflow="";if("mediaSession"in navigator){navigator.mediaSession.metadata=null;navigator.mediaSession.playbackState="none"}const y=scrollY;render();scrollTo(0,y);thumbs()},
 nextOf(){const l=listed().filter(v=>!v.bad),i=l.findIndex(v=>v===this.v);return l[i+1]},
 ended(){const v=this.v;if(!v)return;v.done=true;v.pos=0;save(v);const n=S.next&&this.nextOf();if(n)this.open(n.id);else{this.want=false;this.ctl();this.paint()}},
 // 화면 쪽은 절대 소리를 내면 안 된다. WebKit은 영상을 새로 열 때 음소거를 풀어 버리는 일이 있어 계속 확인한다 (Muxic의 hush와 같음)
 hush(){if(this.m!==au||!this.v)return;if(!vd.muted)vd.muted=true;const a=vd.audioTracks;if(a)for(let i=0;i<a.length;i++)if(a[i].enabled)a[i].enabled=false},off:0,fix:0,jump:0,lead:.06,
 /* 소리(시계)와 화면 맞추기: 조금 어긋나면 화면 속도로 따라잡고, 2초 넘게 못 따라잡으면 바로 맞춘다 */
 sync(){const m=this.m;this.hush();if(!this.v||m!==au||document.hidden&&!pip())return;if(vd.readyState<1)return;const d=vd.currentTime-au.currentTime;const x=Math.abs(d);
  // 바로 맞추기: 옮기는 데 걸리는 시간(lead)은 기기마다 달라, 맞춘 뒤 남은 차이로 배워 둔다
  if(au.paused){if(x>.05&&!vd.seeking)vd.currentTime=au.currentTime;this.fix=0}
  else if(!vd.seeking&&!vd.paused){if(this.jump&&Date.now()-this.jump>900){this.jump=0;if(x<.6)this.lead=Math.max(0,Math.min(.6,this.lead-d))}
   this.off=x>.08?this.off+1:0;if(!this.jump&&(x>.3||this.off>8)){this.off=0;this.fix=0;this.jump=Date.now();vd.currentTime=au.currentTime+this.lead*this.rate}
   else if(!this.jump)this.fix=x<.02||this.fix*d>0?0:this.fix||(x>.045?(d>0?-.05:.05):0)}
  const r=this.rate*(1+(this.fix||0));if(Math.abs(vd.playbackRate-r)>.001)vd.playbackRate=r;if(!au.paused&&vd.paused&&!vd.ended)vd.play().catch(()=>{});if(au.paused&&!vd.paused)vd.pause()},
 paint(){const m=this.m,d=isFinite(m.duration)?m.duration:this.v&&this.v.dur||0,t=this.drag?+$("#sk").value/1000*d:m.currentTime||0,b=C.querySelector("[data-c=p]"),k=m.paused?"play":"pause";if(b.dataset.i!==k){b.dataset.i=k;b.innerHTML=I[k]}$("#t1").textContent=fmt(t);$("#t2").textContent="−"+fmt(d-t);if(!this.drag)$("#sk").value=d?t/d*1000:0;$("#sk").style.setProperty("--p",(d?t/d*100:0)+"%");$("#sp").textContent=this.rate+"x"},
 ctl(on=true){C.classList.toggle("on",on);clearTimeout(this.ct);if(on)this.ct=setTimeout(()=>{if(this.want&&!this.drag&&$("#sh").hidden)C.classList.remove("on")},3500)},
 session(){if(!("mediaSession"in navigator))return;const s=navigator.mediaSession,a=art.get(this.v.id),h=(n,f)=>{try{s.setActionHandler(n,f)}catch(e){}};try{s.metadata=new MediaMetadata({title:this.v.name,artist:"X Player",artwork:a?[{src:a,sizes:"480x270",type:"image/jpeg"}]:[]})}catch(e){}h("play",()=>this.play());h("pause",()=>this.pause());h("seekbackward",()=>this.seek(this.m.currentTime-10));h("seekforward",()=>this.seek(this.m.currentTime+10));h("seekto",e=>this.seek(e.seekTime))}};
const pip=()=>vd.webkitPresentationMode==="picture-in-picture"||document.pictureInPictureElement===vd;
for(const m of[au,vd]){const mine=f=>e=>{if(Play.m===m&&Play.v)f(e)};
 m.addEventListener("loadedmetadata",()=>{if(!Play.v)return;m.playbackRate=Play.rate;if(Play.at)m.currentTime=Play.at;if(m===Play.m){Play.v.dur=m.duration;Play.v.bad=false}Play.paint();if(m===vd&&!vd.videoWidth)setTimeout(()=>{if(Play.v&&vd.readyState>0&&!vd.videoWidth)toast("이 영상의 화면 형식은 iPhone이 지원하지 않습니다. 소리만 나옵니다")},1500)});
 m.addEventListener("timeupdate",mine(()=>{if(m.currentTime>0&&Math.abs(m.currentTime-Play.at)<30)Play.at=0;Play.paint();if(Date.now()-Play.saved>5000)Play.keep();const s=navigator.mediaSession;if(s&&s.setPositionState&&isFinite(m.duration)&&m.duration)try{s.setPositionState({duration:m.duration,position:Math.min(m.currentTime,m.duration),playbackRate:Play.rate})}catch(e){}}));
 m.addEventListener("play",mine(()=>{Play.want=true;Play.ctl();Play.sync();Play.paint()}));m.addEventListener("pause",mine(()=>{if(!m.ended){Play.want=false;Play.keep();Play.ctl();if(m===au)vd.pause()}Play.paint()}));m.addEventListener("ended",mine(()=>Play.ended()));
 m.addEventListener("error",()=>{if(!Play.v||!m.src||!m.error)return;if(m===au&&Play.m===au){Play.at=Play.at||au.currentTime||0;Play.use(vd);return Play.play()}if(m===vd){const v=Play.v;if(Play.m===vd){v.bad=true;save(v);Play.close()}toast("iPhone이 재생하지 못하는 영상입니다. ⋮ → 다른 앱으로 보내기를 써 보세요")}})}
vd.addEventListener("webkitpresentationmodechanged",()=>Play.sync());for(const n of["volumechange","loadedmetadata","playing"])vd.addEventListener(n,()=>Play.hush());
setInterval(()=>Play.sync(),250);
document.addEventListener("visibilitychange",()=>{if(document.hidden)Play.keep();else{Play.sync();thumbs()}});addEventListener("pagehide",()=>Play.keep());

/* 조작: 톡 = 버튼 보이기, 두 번 톡 = 10초, 길게 = 2배속, 아래로 밀기 = 닫기 */
for(const[k,h]of Object.entries({x:I.down,p:I.play,z:I.fit+"채우기",r:I.turn+"돌리기",i:I.pip+"작은 창",n:I.next+"다음"}))C.querySelector(`[data-c=${k}]`).innerHTML=h;
let turned=false;function turn(on){turned=on;const w=on&&innerWidth<innerHeight,b=$("#pb").style;P.classList.toggle("turn",w);b.width=w?innerHeight+"px":"";b.height=w?innerWidth+"px":"";b.transform=w?`translate(${innerWidth}px,0) rotate(90deg)`:""}addEventListener("resize",()=>turn(turned));
let hT;function hint(s,ms=700){const h=$("#hint");h.textContent=s;h.hidden=false;clearTimeout(hT);if(ms)hT=setTimeout(()=>h.hidden=true,ms)}
C.addEventListener("click",e=>{const b=e.target.closest("[data-c]");if(!b)return;const k=b.dataset.c;Play.ctl();if(k==="x")Play.close();if(k==="p")Play.toggle();if(k==="b")Play.seek(Play.m.currentTime-10);if(k==="f")Play.seek(Play.m.currentTime+10);if(k==="z"){const f=P.classList.toggle("fill");kv.set("fill",f);hint(f?"화면 채우기":"전체 보이기")}if(k==="r")turn(!turned);if(k==="n"){const n=Play.nextOf();n?Play.open(n.id):toast("다음 영상이 없습니다")}
 if(k==="i"){if(vd.webkitSupportsPresentationMode&&vd.webkitSupportsPresentationMode("picture-in-picture"))vd.webkitSetPresentationMode(pip()?"inline":"picture-in-picture");else if(vd.requestPictureInPicture)(pip()?document.exitPictureInPicture():vd.requestPictureInPicture()).catch(()=>toast("작은 창을 열지 못했습니다"));else toast("작은 창을 쓸 수 없습니다")}
 if(k==="s"){const d=sheet(`<h3>속도</h3><div class="chips">${[.5,.75,1,1.25,1.5,1.75,2,2.5,3].map(r=>`<button class="chip ${r===Play.rate?"on":""}" data-r="${r}">${r}x</button>`).join("")}</div>`);d.onclick=e=>{const r=e.target.closest("[data-r]");if(!r)return;Play.rate=+r.dataset.r;kv.set("rate",Play.rate);speed(Play.rate);shut();Play.paint();Play.ctl()}}});
const speed=r=>{Play.m.playbackRate=r;if(Play.m===au)vd.playbackRate=r};
const sk=$("#sk");sk.oninput=()=>{Play.drag=true;Play.paint()};sk.onchange=()=>{const d=Play.m.duration;Play.drag=false;if(d)Play.seek(sk.value/1000*d);Play.ctl()};
let g=null,tapT=null,tapX=0;P.addEventListener("pointerdown",e=>{if(e.target.closest("button,input"))return;if(g){g.multi=true;return}g={x:e.clientX,y:e.clientY,id:e.pointerId,t:setTimeout(()=>{if(g&&!g.moved&&Play.want){g.fast=true;const r=Play.rate;Play.rate=Math.max(2,r*2>3?3:2);g.r=r;speed(Play.rate);hint(Play.rate+"배속",0)}},500)}});
P.addEventListener("pointermove",e=>{if(g&&e.pointerId===g.id&&Math.hypot(e.clientX-g.x,e.clientY-g.y)>12){g.moved=true;if(!g.fast)clearTimeout(g.t)}});
const up=e=>{if(!g||e.pointerId!==g.id)return;const o=g;g=null;clearTimeout(o.t);if(o.fast){Play.rate=o.r;speed(o.r);$("#hint").hidden=true;return}if(e.type==="pointercancel"||o.multi)return;const dx=e.clientX-o.x,dy=e.clientY-o.y,w=P.classList.contains("turn"),down=w?-dx:dy,side=w?dy:dx;if(down>90&&down>Math.abs(side)*1.5)return Play.close();if(o.moved)return;const X=w?e.clientY/innerHeight:e.clientX/innerWidth;
 if(tapT&&Math.abs(X-tapX)<.25&&(X<.4||X>.6)){clearTimeout(tapT);tapT=null;const s=X<.5?-10:10;Play.seek(Play.m.currentTime+s);hint(s>0?"+10초":"−10초");return}if(tapT)clearTimeout(tapT);tapX=X;tapT=setTimeout(()=>{tapT=null;Play.ctl(!C.classList.contains("on"))},260)};P.addEventListener("pointerup",up);P.addEventListener("pointercancel",up);
addEventListener("keydown",e=>{if(P.hidden||!$("#sh").hidden)return;if(e.key===" "){e.preventDefault();Play.toggle()}if(e.key==="ArrowLeft")Play.seek(Play.m.currentTime-10);if(e.key==="ArrowRight")Play.seek(Play.m.currentTime+10);if(e.key==="Escape")Play.close()});

(async()=>{try{const a=await DB.run(["v"],"readonly",s=>s("v").getAll());a.forEach(v=>V.set(v.id,v));render();for(const v of a){const t=await DB.get("t",v.id);if(t)art.set(v.id,t)}render()}catch(e){$("#m").innerHTML=`<div class="empty"><b>보관함을 열지 못했습니다</b>앱을 완전히 닫았다가 다시 열어 주세요. 영상은 그대로 있습니다.<button class="btn p" onclick="location.reload()">다시 열기</button></div>`;return}thumbs();if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{})})();
