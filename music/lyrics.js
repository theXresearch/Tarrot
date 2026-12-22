"use strict";
/* Lyrics. Words stay in track.lyrics. track.ly says where they came from and how sure the app is:
   st   ok (words and timing fit), loose (right song, other length: words only), text (no timing exists), inst (no vocals), review (the user decides), none
   src  lrclib, file, user     by "user": the app never changes it again
   t    times for each line, found by AI for lyrics that have none (the words are left as they are)
   view words, follow: how this song shows its lyrics     bad  lines of lyrics the user rejected     ai  AI check: {ok, k of n lines agreed, v}
   id   LRCLIB record   off  timing shift in seconds   c  candidates for review   k  what was searched for   at, n  when and how often
   There is no stored work list. What is left is worked out from the songs, so it can't be lost or go out of step. */
const Ly={run:false,stop:false,last:0,fail:0,now:"",done:0,DAY:864e5,
 auto:()=>kv.get("ly.auto",true),again:()=>kv.get("ly.again","month"),
 timed:s=>/\[\d+:\d+/.test(s||""),
 // Lines with their times. AI times come before the ones in the text
 raw:t=>Ly.timed(t.lyrics)?parseLrc(t.lyrics).map(x=>x[1]):(t.lyrics||"").split("\n").map(x=>x.trim()).filter(Boolean),
 lines:t=>{const a=t.ly&&t.ly.t;if(a){const w=Ly.raw(t);if(w.length===a.length)return w.map((x,i)=>[a[i],x])}return t.lyrics?parseLrc(t.lyrics):[]},
 has:t=>!!(t.ly&&t.ly.t)||Ly.timed(t.lyrics),
 // Songs that can have lyrics of their own. Mixes over 20 minutes hold many songs
 fits:t=>!t.bad&&!t.live&&t.dur>=30&&t.dur<=1200,
 sig:t=>[t.title,t.artist,Math.round(t.dur)].join("|"),
 state(t){const l=t.ly||{};return t.lyrics?!Ly.has(t)?"text":l.loose?"loose":"ok":l.st||""},
 due(t){if(!Ly.fits(t))return false;const l=t.ly;if(t.lyrics&&Ly.timed(t.lyrics)&&!(l&&l.loose))return false;if(!l||!l.at)return!(l&&l.by);if(l.by)return false;if(l.k!==Ly.sig(t))return true;return["none","text","loose"].includes(l.st)&&Ly.again()!=="off"&&Date.now()-l.at>30*Ly.DAY*2**Math.min(3,(l.n||1)-1)},
 left:()=>lib().filter(Ly.due),
 // Everything if the user started the full search, otherwise only songs added since this version
 queue(){const all=kv.get("ly.all",false),since=kv.get("ly.since",0);if(!all&&!Ly.auto())return[];return Ly.left().filter(t=>all||t.added>=since||t.ly&&t.ly.at).sort((a,b)=>(b.id===curId)-(a.id===curId)||b.like-a.like||b.plays-a.plays||b.added-a.added)},
 async get(path,q){for(let i=0;;i++){const w=Ly.last+300-Date.now();Ly.last=Date.now()+Math.max(0,w);if(w>0)await nap(w);const c=new AbortController(),tm=setTimeout(()=>c.abort(),20000);let r;try{r=await fetch("https://lrclib.net/api/"+path+(q?"?"+new URLSearchParams(q):""),{signal:c.signal,headers:{"Lrclib-Client":"X Music "+VER+" (https://github.com/theXresearch/Tarrot)"}});if(r.ok)return await r.json()}catch(e){if(i>=1)throw new Error("offline")}finally{clearTimeout(tm)}
   if(r&&r.status===404)return null;if(r&&r.status!==429&&r.status<500)throw new Error("HTTP "+r.status);if(i>=3)throw new Error("HTTP "+(r?r.status:0));await nap(Math.min(60,+(r&&r.headers.get("retry-after"))||2**(i+1))*1000)}},
 /* ---- Comparing names. Titles from video sites hold the artist, both languages and words like Official Video ---- */
 flat:s=>(s||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").normalize("NFC").toLowerCase().replace(/['\u2018\u2019`\u00b4](?=(s|t|re|ll|ve|m|d)\b)/g,""),
 NOISE:/\b(official|(official )?(music|lyrics?|performance|dance|concept|live|full) ?(video|clip|film)|music video|audio|video|visuali[sz]er|lyrics?|m\s*\/\s*v|mv|hd|hq|uhd|4k|1080p|720p|(\d{4} )?(digital(ly)? )?remaster(ed)?( \d{4})?( version)?|color coded|eng ?sub|sub|teaser|topic|vevo|side [ab]|full ver(sion)?|original ver(sion)?|album ver(sion)?|audio only|with lyrics|high quality)\b|뮤직\s?비디오|공식|가사(\s?첨부)?|고음질|자막|원곡|노래\s?모음/g,
 FEAT:/\b(feat|ft|featuring|prod)\b\.?.*$/,
 toks:s=>(s.match(/[\uac00-\ud7a3]+|[\u3040-\u30ff\u3400-\u9fff]+|[^\s\uac00-\ud7a3\u3040-\u30ff\u3400-\u9fff\p{P}\p{S}]+/gu)||[]),
 clean:s=>Ly.flat(s).replace(Ly.NOISE," ").replace(/\s+/g," ").trim(),
 parts(s){const o=[s.replace(/[(\[{【][^()\[\]{}【】]*[)\]}】]/g," "),...[...s.matchAll(/[(\[{【]([^()\[\]{}【】]*)[)\]}】]/g)].map(m=>m[1]),s];return[...new Set(o.map(x=>Ly.toks(x.replace(Ly.FEAT,"")).join(" ")).filter(Boolean))]},
 script:w=>/[\uac00-\ud7a3]/.test(w)?"k":/[\u3040-\u30ff\u3400-\u9fff]/.test(w)?"j":"l",
 VERS:/\b(live|remix|acoustic|sped up|slowed|nightcore|karaoke|instrumental|cover|demo|(english|japanese|chinese|korean|spanish) ver(sion)?)\b/g,
 // Uploaders that are not the artist
 CHAN:/\b(1thek|labels?|vevo|records?|entertainment|smtown|jyp|yg|channel|tv|official|topic|mnet|m2|stone music|kbs|mbc|sbs|playlist|collection|music)\b|원더케이|추억|노래|채널|모음|음악/,
 vers:s=>[...new Set((Ly.flat(s).match(Ly.VERS)||[]).map(x=>x.replace(/version/,"ver")))].sort().join(),
 me(t){const base=t.file.replace(/\.[^.]+$/,""),ti=Ly.clean(t.title||base).replace(/[(\[][^)\]]*\b(live|remix|acoustic|sped up|slowed|cover|demo|ver|version)\b[^)\]]*[)\]]/g," ").replace(/[-\s]+(live|remix|acoustic|cover|demo)$/,""),bag=" "+Ly.toks(Ly.clean([t.title,t.artist,t.albumArtist,base].join(" "))).join(" ")+" ";return{ti:Ly.toks(ti.replace(Ly.FEAT,"")),line:" "+Ly.toks(ti).join(" ")+" ",bag,art:new Set(Ly.toks(Ly.clean(t.artist||""))),ch:!t.artist||Ly.CHAN.test(Ly.flat(t.artist)),sep:/\s[-\u2013\u2014_|]\s|["'\u201c\u2018]/.test(t.title),v:Ly.vers(t.title+" "+base),dur:t.dur}},
 // How well one record fits the song
 fit(me,c){const one=(an,tn)=>{const as=an.split(/[,&;/]|\bfeat\b|\bft\b|\bx\b| and /).flatMap(x=>Ly.parts(x)).filter(x=>x.length>1),ok=as.some(a=>me.bag.includes(" "+a+" ")||a.replace(/ /g,"").length>3&&me.bag.replace(/ /g,"").includes(a.replace(/ /g,""))),at=new Set(as.flatMap(a=>a.split(" ")));
   const own=w=>!at.has(w)&&!me.art.has(w),ps=Ly.parts(tn).map(p=>p.split(" ")),ct0=ps.map(w=>w.filter(y=>!at.has(y))).filter(w=>w.length),ct=ct0.length?ct0:ps;let mine=me.ti.filter(own);if(!mine.length)mine=me.ti;const big=mine.filter(w=>w.length>1||Ly.script(w)!=="l");if(big.length)mine=big;
   const all=new Set(ct.flat()),hit=ct.some(w=>me.line.includes(" "+w.join(" ")+" ")||w.join("").length>3&&me.line.replace(/ /g,"").includes(w.join("")));let cover=0;for(const s of["k","j","l"]){const a=mine.filter(w=>Ly.script(w)===s);if(a.length&&[...all].some(w=>Ly.script(w)===s))cover=Math.max(cover,a.filter(w=>all.has(w)).length/a.length)}
   if(!cover&&hit)cover=.6;
   // The same words can't prove both the title and the artist
   const tw=new Set(ct.filter(w=>w.every(y=>me.ti.includes(y))).flat()),proof=ok&&as.some(a=>a.split(" ").some(w=>!tw.has(w)&&!/^\d+$/.test(w)&&(me.bag.includes(" "+w+" ")||w.length>3&&me.bag.replace(/ /g,"").includes(w)))||" "+[...me.art].join(" ")+" "===" "+a+" ");
   
   // A real artist field has to agree, unless the title itself names an artist
   const field=me.ch||me.sep||as.some(a=>a.split(" ").some(w=>me.art.has(w)||w.length>3&&[...me.art].join("").includes(w)));
   return{ok:proof&&field,ti:hit?cover>=.6?2:1:cover>=.75?1:0}};
  const an=Ly.clean(c.artistName||""),tn=Ly.clean(c.trackName||""),a=one(an,tn),b=one(tn,an),r=a.ti+a.ok>=b.ti+b.ok?a:b,d=c.duration?Math.abs(c.duration-me.dur):99,last=c.syncedLyrics?Math.max(0,...[...c.syncedLyrics.matchAll(/\[(\d+):(\d+)/g)].map(m=>m[1]*60+ +m[2])):0,cv=Ly.vers(c.trackName||""),other=/ver/.test(cv)&&cv!==me.v;
  return{c,d,ok:r.ok,ti:other?Math.min(1,r.ti):r.ti,late:last>me.dur+3,alt:cv!==me.v,near:d<=3&&last<=me.dur+3}},
 words:s=>new Set((s||"").replace(/\[[^\]]*\]|<[^>]*>/g,"").split("\n").map(x=>Ly.flat(x).replace(/[^\p{L}\p{N}]+/gu,"")).filter(x=>x.length>3)),
 same(a,b){if(!a.size||!b.size)return 0;let n=0;for(const x of a)if(b.has(x))n++;return n/Math.min(a.size,b.size)},
 // The version most records agree on wins. A single odd record can't
 best(fs,me){if(!fs.length)return null;for(const f of fs)f.w=f.w||Ly.words(f.c.syncedLyrics||f.c.plainLyrics);const nat=f=>/[\uac00-\ud7a3\u3040-\u30ff\u3400-\u9fff]/.test(f.c.syncedLyrics||f.c.plainLyrics)?1:0,any=fs.some(nat)&&/[\uac00-\ud7a3\u3040-\u30ff\u3400-\u9fff]/.test(me.bag+fs.map(f=>f.c.artistName+f.c.trackName).join());
  const S=f=>(any?nat(f)*6:0)+Math.min(4,fs.filter(g=>Ly.same(f.w,g.w)>.5).length)+(f.c.syncedLyrics&&!f.late?3:0)-(f.alt?1.5:0)-Math.min(2,f.d/3)-(f.w.size<5?3:0);return[...fs].sort((a,b)=>S(b)-S(a))[0]},
 queries(t,me){const o=[],add=s=>{s=s.replace(/\s+/g," ").trim();if(s.length>1&&!o.includes(s))o.push(s)},ti=me.ti.join(" "),art=me.ch?"":[...me.art].filter(w=>!me.ti.includes(w)).join(" "),by=k=>me.ti.filter(w=>Ly.script(w)===k).join(" "),k=by("k"),l=by("l"),both=k&&l;if(art)add(ti+" "+art);add(ti);if(both){if(k.length>2)add(k+" "+art);if(l.length>3)add(l+" "+art)}if(both&&me.ti.some(w=>me.art.has(w))){const own=me.ti.filter(w=>!me.art.has(w)).join(" ");if(own)add(own)}return o.slice(0,5)},
 /* ---- One song. Returns the result without changing anything ---- */
 async look(t){const me=Ly.me(t),seen=new Map(),no=new Set(t.ly&&t.ly.bad||[]),bad=c=>{if(!no.size)return false;let k=0;for(const x of Ly.words(c.syncedLyrics||c.plainLyrics))if(no.has(x))k++;return k>=Math.min(3,no.size)},add=r=>{for(const c of r||[])if(!seen.has(c.id)&&!bad(c))seen.set(c.id,Ly.fit(me,c))},sure=()=>[...seen.values()].filter(f=>f.ti===2&&f.ok&&f.near),has=f=>f.c.syncedLyrics||f.c.plainLyrics;
  for(const q of Ly.queries(t,me)){add(await Ly.get("search",{q}));if(sure().filter(f=>f.c.syncedLyrics).length>1)break}
  // The search returns 20 records at most. Ask directly for this length once the right names are known
  if(!sure().some(f=>f.c.syncedLyrics)){const n=new Map();for(const f of seen.values())if(f.ti===2&&f.ok){const k=f.c.artistName+"\0"+f.c.trackName;n.set(k,(n.get(k)||0)+1)}for(const[k]of[...n].sort((a,b)=>b[1]-a[1]).slice(0,2)){const[a,b]=k.split("\0"),r=await Ly.get("get",{artist_name:a,track_name:b,duration:Math.round(t.dur)});if(r){add([r]);if(r.syncedLyrics)break}}}
  const fs=[...seen.values()],good=sure(),own=t.lyrics&&!Ly.timed(t.lyrics)&&!(t.ly&&t.ly.src==="lrclib")?Ly.words(t.lyrics):null;
  if(own){const m=fs.filter(f=>f.c.syncedLyrics&&f.near&&Ly.same(own,Ly.words(f.c.syncedLyrics))>.5).sort((a,b)=>a.d-b.d)[0];return m?{st:"ok",c:m.c}:{st:"text"}}
  const words=good.filter(f=>has(f)&&(f.w=Ly.words(f.c.syncedLyrics||f.c.plainLyrics)).size>4),far=fs.filter(f=>f.ti===2&&f.ok&&!f.near&&has(f)&&f.d<me.dur*.5&&!/ver/.test(Ly.vers(f.c.trackName)));
  if(good.filter(f=>f.c.instrumental).length>words.length)return{st:"inst",c:good.find(f=>f.c.instrumental).c};
  const b=Ly.best(words,me);if(b&&b.c.syncedLyrics)return{st:"ok",c:b.c};const s=Ly.best(far.filter(f=>f.c.syncedLyrics),me);
  if(s&&(!b||Ly.same(b.w,s.w)>.5))return{st:"loose",c:s.c};if(b)return{st:"text",c:b.c};const p=Ly.best(far,me);if(p)return{st:"text",c:p.c};
  if(fs.some(f=>f.ti===2&&f.ok&&f.c.instrumental))return{st:"inst"};
  const m=fs.filter(f=>has(f)&&(f.ti===2&&f.d<=3&&(me.ch||me.ti.some(w=>Ly.script(w)==="k"))||f.ti===1&&f.ok&&f.d<=3)).sort((x,y)=>y.ti+y.ok-x.ti-x.ok||x.d-y.d).slice(0,8);return m.length?{st:"review",m:m.map(f=>f.c)}:{st:"none"}},
 brief:c=>({id:c.id,t:c.trackName,a:c.artistName,d:Math.round(c.duration||0),s:c.syncedLyrics?1:0}),
 async put(t,r,by){const l={st:r.st,at:Date.now(),k:Ly.sig(t),n:((t.ly&&t.ly.n)||0)+1};if(r.c&&r.st!=="inst"){l.src="lrclib";l.id=r.c.id;const w=r.c.syncedLyrics||r.c.plainLyrics;if(w===t.lyrics&&t.ly)for(const k of["t","off","ai"])if(t.ly[k]!==undefined)l[k]=t.ly[k];t.lyrics=w;if(r.st==="loose"){l.loose=1;l.d=Math.round(t.dur-r.c.duration)}}else if(t.lyrics&&t.ly){for(const k of["src","id","loose","d","off","t","ai"])if(t.ly[k]!==undefined)l[k]=t.ly[k];l.st=t.ly.t?t.ly.st:Ly.state(t)}if(r.m)l.c=r.m.map(Ly.brief);if(by)l.by=by;for(const k of["bad","view"])if(t.ly&&t.ly[k]!==undefined)l[k]=t.ly[k];t.ly=l;await save(t);if(curId===t.id)lyrics()},
 async find(t){const a=t.ly,b=t.lyrics,r=await Ly.look(t);if(!T.has(t.id)||t.ly!==a||t.lyrics!==b)return null;await Ly.put(t,r);return r.st},
 async start(all){if(all){kv.set("ly.all",true);Ly.fail=0}if(Ly.run)return;if(!navigator.onLine)return all&&toast(L("An internet connection is needed"));Ly.run=true;Ly.stop=false;Ly.done=0;const got={};
  try{for(let t;!Ly.stop&&(t=Ly.queue()[0]);){while(importing)await nap(2000);Ly.now=t.title;Ly.tell();try{const s=await Ly.find(t);if(s)got[s]=(got[s]||0)+1;Ly.fail=0;Ly.done++}catch(e){log("Lyrics search failed: "+t.title+" "+e.message);if(e.message==="offline"||++Ly.fail>2||DB.gone(e))break;t.ly={...t.ly,st:(t.ly&&t.ly.st)||"none",at:Date.now()-29*Ly.DAY,k:Ly.sig(t),n:1}}await nap(120)}}
  finally{Ly.run=false;Ly.now="";if(Ly.done){log("Lyrics: "+JSON.stringify(got));if(!Ly.queue().length){if(kv.get("ly.all",false)||Ly.done>1)toast(L("Lyrics added to {n} songs",{n:(got.ok||0)+(got.loose||0)+(got.text||0)}));kv.set("ly.all",false)}}Ly.tell(true);Listen.start()}},
 halt(){Ly.stop=true;kv.set("ly.all",false)},
 line(){const n=Ly.left().length;return Ly.run?L("{n} songs left",{n:kv.get("ly.all",false)?n:Ly.queue().length})+(Ly.now?", "+Ly.now:""):n?L("{n} songs left",{n}):L("All songs were searched")},
 tell(end){const e=$("#lyln");if(e&&!end)e.textContent=Ly.line();else if(!sel&&$("#sh").hidden&&(end&&(sub&&(sub.kind==="lyrev"||sub.kind==="set"&&sub.k==="lyr")||tab==="home"&&!sub)||e)){const m=$("#m"),y=m.scrollTop;render();m.scrollTop=y}},
 count(){const c={ok:0,loose:0,text:0,inst:0,review:0,none:0,new:0,mix:0};for(const t of lib())c[t.lyrics||Ly.fits(t)?Ly.state(t)||"new":"mix"]++;return c},
 review:()=>lib().filter(t=>Ly.state(t)==="review"),
 async use(t,id){const c=await Ly.get("get/"+id);if(!c)throw new Error("gone");return c},
 // Follow the music, or words only that the user scrolls. A song's own choice comes before the setting
 follow:t=>((t.ly&&t.ly.view)||kv.get("ly.view","follow"))==="follow",
 name(t){const l=t.ly||{};return l.src==="lrclib"?"LRCLIB":l.src==="user"?L("Written by you"):t.lyrics?L("From your files"):""},
 set(t,s,l){t.lyrics=s;t.ly={at:Date.now(),k:Ly.sig(t),by:"user",...(t.ly&&t.ly.bad?{bad:t.ly.bad}:{}),...(t.ly&&t.ly.view&&s?{view:t.ly.view}:{}),...l};const p=save(t);if(curId===t.id)lyrics();return p}
};
if(!kv.get("ly.since",0))kv.set("ly.since",Date.now());
addEventListener("online",()=>setTimeout(()=>Ly.start(),3000));
const lySize=v=>document.body.dataset.ly=v;lySize(kv.get("ly.size","l"));
/* ---- Lyrics on the player ---- */
let lyPick=false;
function lyrics(){const t=cur(),e=$("#lyr"),y=e.scrollTop,same=t&&lyId===t.id;e.hidden=!lyOn;vSync();$('[data-a=lyrics]').classList.toggle("act",lyOn);$("#np").classList.toggle("ly",lyOn);if(!t)return;if(!same)lyPick=false;lyId=t.id;const l=t.ly||{},all=Ly.lines(t),off=l.off||0;lyT=l.loose||!Ly.follow(t)?[]:all.map(x=>[x[0]+off,x[1]]);$("#cap").textContent="";e.classList.toggle("plain",!lyT.length);e.classList.toggle("pick",lyPick);
 const st=Ly.state(t),opt=`<button data-lo>${L("Options")}</button>`,rows=lyPick?all:lyT;
 if(lyPick&&all.length)e.innerHTML=`<div class="lh"><span>${L("Tap the line you hear")}</span><button data-lx>${L("Cancel")}</button></div>`+rows.map((x,i)=>x[1]?`<p data-p="${i}">${esc(x[1])}</p>`:"").join("");
 else if(lyT.length)e.innerHTML=`<div class="lh"><span>${Ly.name(t)}</span>${opt}</div>`+lyT.map((x,i)=>`<p data-i="${i}">${esc(x[1])||"&nbsp;"}</p>`).join("");
 else if(t.lyrics)e.innerHTML=`<div class="lh"><span>${Ly.name(t)}</span>${opt}</div>`+(l.loose?`<div class="lw">${L(l.ai&&!l.ai.ok?"AI could not match the timing. Scroll by hand, or choose the line you hear to follow along.":"These lyrics are timed for another version. Scroll by hand, or match them to follow along.")}<div class="l2"><button class="btn" data-lp>${L("Match a Line")}</button>${l.ai&&!l.ai.ok?`<button class="btn" data-lw>${L("Wrong Lyrics")}</button>`:`<button class="btn" data-lz>${Listen.now===t.id?L("Listening"):L("Match with AI")}</button>`}</div></div>`:st==="text"&&!l.view&&!(l.ai&&!l.ai.ok)&&Ly.fits(t)?`<div class="lw"><button class="btn" data-lz>${Listen.now===t.id?L("Listening"):L("Time with AI")}</button></div>`:"")+`<div class="lt">${esc(all.length?all.map(x=>x[1]).join("\n"):t.lyrics)}</div>`;
 else{const w=Ly.now&&Ly.now===t.title;e.innerHTML=w||lyBusy===t.id?L("Searching"):`${st==="inst"?L("No vocals"):st==="review"?L("Several lyrics may fit this song."):L("No lyrics.")}<button class="btn" data-lf>${st==="review"?L("Choose Lyrics"):L("Find Lyrics Online")}</button><button class="btn" data-le>${L("Write or Paste Lyrics")}</button><small>${L("Only the title and artist are sent to LRCLIB. Your music never leaves this iPhone.")}</small>`;if(lyOn&&$("#np").classList.contains("open")&&!w&&!lyBusy&&Ly.auto()&&navigator.onLine&&Ly.due(t))setTimeout(()=>curId===t.id&&!lyBusy&&findLyrics(t,true))}
 e.scrollTop=same?y:0}
$("#lyr").onclick=e=>{const t=cur(),h=s=>e.target.closest(s),p=h("[data-i]"),k=h("[data-p]");if(!t)return;if(k){const x=Ly.lines(t)[k.dataset.p];lyPick=false;const l={...t.ly,by:"user",view:"follow",off:Math.round((au.currentTime-x[0])*10)/10};delete l.loose;t.ly=l;save(t);lyrics();tick();return toast(L("Timing saved"))}
 if(h("[data-lx]")){lyPick=false;return lyrics()}if(h("[data-lp]"))return lyMatch();if(h("[data-lz]"))return Listen.one(t);if(h("[data-lw]"))return lyWrong(t);if(h("[data-lo]"))return lyOptions(t);if(h("[data-lf]"))return findLyrics(t);if(h("[data-le]"))return lyEdit(t);if(p)seek(Math.max(0,lyT[p.dataset.i][0]))};
function lyMatch(){lyPick=true;lyrics();$("#lyr").scrollTop=0}
let lyBusy=null;const lyErr=e=>toast(navigator.onLine?L("Couldn't reach the lyrics service"):L("An internet connection is needed"));
async function findLyrics(t,quiet){if(lyBusy)return;if(Ly.state(t)==="review"&&!quiet)return lyChoose(t);lyBusy=t.id;if(curId===t.id)lyrics();let s;try{s=await Ly.find(t)}catch(e){if(!quiet)lyErr(e);else if(t.ly===undefined||e.message==="offline")t.ly={...t.ly,st:"none",at:Date.now()-31*Ly.DAY,k:Ly.sig(t),n:4}}finally{lyBusy=null;if(curId===t.id)lyrics()}if(quiet||!s)return;if(s==="review")return lyChoose(t);toast(L({ok:"Lyrics saved",loose:"Lyrics saved",text:"Lyrics saved",inst:"No vocals",none:"No lyrics found"}[s]))}
/* ---- Options, choosing, writing ---- */
function lyOptions(t){const l=t.ly||{},st=Ly.state(t),has=!!t.lyrics,timed=Ly.has(t),flw=st==="ok"&&Ly.follow(t),it=(k,n,d)=>`<button class="li" data-x="${k}"><span>${L(n)}${d?`<br><small>${L(d)}</small>`:""}</span></button>`;
 const d=sheet(`<h3>${L("Lyrics")}</h3><p>${esc([t.title,Ly.name(t),L({ok:"Timed",loose:"Timed for another version",text:"No timing",inst:"No vocals",review:"To review",none:"Not found"}[st]||"Not searched yet"),l.ai?L(l.ai.ok?"Checked by AI":"AI could not confirm"):""].filter(Boolean).join(", "))}</p>`
 +(timed?`<div class="two2" role="group" aria-label="${L("Show Lyrics")}"><button data-v="follow" aria-pressed="${flw}">${L("Follow Music")}</button><button data-v="words" aria-pressed="${!flw}">${L("Words Only")}</button></div>`:"")
 +(flw?`<div class="lo" role="group" aria-label="${L("Timing")}"><button data-o="-0.5" aria-label="${L("Lyrics 0.5 s earlier")}">- 0.5 s</button><span><b id="lov" aria-live="polite"></b><small>${L("Timing")}</small></span><button data-o="0.5" aria-label="${L("Lyrics 0.5 s later")}">+ 0.5 s</button></div>`:"")
 +(timed?(curId===t.id?it("m","Match a Line","Tap the line you hear. The rest follows."):"")+it("i","Match with AI","Listens to the song and sets the timing"):has?it("i","Time with AI","Finds when each line is sung. The words stay as they are."):"")
 +(has?it("w","Wrong Lyrics","Removes them and looks for others"):"")+it("a","Search Again",has?"Keeps these if nothing better is found":"")+it("c","Choose from a List","Search by your own words")+it("e",has?"Edit Lyrics":"Write or Paste Lyrics")
 +(has?it("r","Remove Lyrics","Leaves this song without lyrics"):"")+(st!=="inst"?it("n","No Vocals in This Song","Stops looking for lyrics"):"")+`<button class="btn p" data-x="z">${L("Done")}</button>`),
 say=()=>{const v=t.ly&&t.ly.off||0,e=$("#lov");if(e)e.textContent=(v>0?"+":"")+v.toFixed(1)+" s"},show=()=>{if(curId===t.id){lyrics();tick()}};say();
 $$("[data-v]",d).forEach(b=>b.onclick=()=>{const v=b.dataset.v;if(v==="follow"&&st==="loose"){shut();if(curId!==t.id)return Listen.one(t);lyOn=true;openNP();return lyMatch()}t.ly={...t.ly,view:v};save(t);show();const y=d.scrollTop;lyOptions(t);d.scrollTop=y});
 $$("[data-o]",d).forEach(b=>b.onclick=()=>{t.ly={...t.ly,off:Math.round(((t.ly&&t.ly.off||0)+ +b.dataset.o)*10)/10,by:"user"};say();save(t);show()});
 $$("[data-x]",d).forEach(b=>b.onclick=()=>{const k=b.dataset.x;shut();if(k==="m"){lyOn=true;openNP();lyMatch()}if(k==="i")Listen.one(t);if(k==="w")lyWrong(t);if(k==="a")lyAgain(t);if(k==="c")lyChoose(t);if(k==="e")lyEdit(t);if(k==="n")lyDrop(t,"No Vocals in This Song","Stops looking for lyrics","inst");if(k==="r")lyDrop(t,"Remove Lyrics","Leaves this song without lyrics","none")})}
const lyBack=(t,o)=>()=>{t.lyrics=o[0];t.ly=o[1];save(t);if(curId===t.id)lyrics();if(sub&&sub.kind==="lyrev")render()};
function lyDrop(t,n,m,st){const o=[t.lyrics,t.ly],go=()=>{Ly.set(t,"",{st});undo(st==="inst"?L("Marked as no vocals"):L("Lyrics removed"),lyBack(t,o));if(sub&&sub.kind==="lyrev")render()};o[0]?gate("del",L(n),t.title+"\n"+L(m),L("Remove"),go):go()}
// Not this song's words: remember them, so that no copy of them comes back, and look for others
function lyWrong(t){const o=[t.lyrics,t.ly];gate("del",L("Wrong Lyrics"),t.title+"\n"+L("Removes them and looks for others"),L("Remove"),async()=>{const bad=[...new Set([...(t.ly&&t.ly.bad||[]),...[...Ly.words(t.lyrics)].slice(0,12)])].slice(-60);t.lyrics="";t.ly={bad,...(t.ly&&t.ly.view?{view:t.ly.view}:{})};await save(t);if(curId===t.id)lyrics();undo(L("Lyrics removed"),lyBack(t,o));lyAgain(t,true)})}
async function lyAgain(t,quiet){if(lyBusy)return;lyBusy=t.id;if(curId===t.id&&!t.lyrics)lyrics();if(!quiet)toast(L("Searching"));const a=t.ly,b=t.lyrics;let r;try{r=await Ly.look({...t,lyrics:""})}catch(e){lyBusy=null;if(curId===t.id)lyrics();return lyErr(e)}lyBusy=null;if(t.ly!==a||t.lyrics!==b)return;const s=r.c&&r.st!=="inst"?r.c.syncedLyrics||r.c.plainLyrics:"",same=s&&s===b,bt={ok:3,loose:2,text:1};
 if(b&&(!s||same||(bt[r.st]||0)<(bt[Ly.state(t)]||0))){if(curId===t.id)lyrics();return toast(L("Nothing better was found"))}
 if(b){const o=[b,a];await Ly.put(t,r);undo(L("Lyrics saved"),lyBack(t,o))}else{await Ly.put(t,r);if(r.st==="review"&&$("#np").classList.contains("open"))lyChoose(t);else if(!quiet||s)toast(L(s?"Lyrics saved":r.st==="inst"?"No vocals":r.st==="review"?"Several lyrics may fit this song.":"No lyrics found"))}Listen.start()}
/* ---- AI check: listens to songs whose lyrics are timed for another version or uncertain ---- */
const Listen={W:null,now:null,p:0,stop:false,q:[],V:2,on:()=>kv.get("ly.ai",false),
 due:t=>{const l=t.ly||{},s=Ly.state(t);if(l.ai&&l.ai.v>=Listen.V||!Ly.fits(t))return false;if(s==="text")return l.view!=="words"&&t.dur>=60&&t.dur<=480&&Ly.raw(t).length>7;return!l.by&&(Ly.state(t)==="loose"||Ly.state(t)==="review"&&(l.c||[]).some(c=>c.s))},
 // Quick ones first, then what is played most
 left:()=>lib().filter(Listen.due).sort((a,b)=>(Ly.state(a)==="text")-(Ly.state(b)==="text")||(b.id===curId)-(a.id===curId)||b.like-a.like||b.plays-a.plays||b.added-a.added),
 call(m,tr){const w=Listen.W||(Listen.W=new Worker("listen-worker.js?v="+(VER*10|0)));return new Promise((ok,no)=>{let tm;const wait=()=>{clearTimeout(tm);tm=setTimeout(()=>no(new Error("timeout")),24e4)};wait();w.onmessage=e=>{if(e.data.p!==undefined){wait();Listen.p=e.data.p;return Listen.tell()}clearTimeout(tm);e.data.err?no(new Error(e.data.err)):ok(e.data)};w.onerror=e=>{clearTimeout(tm);no(new Error(e.message||"worker error"))};w.postMessage(m,tr||[])})},
 async pcm(t){const b=await Files.raw(t.id);if(b.size>8e7)throw Object.assign(new Error("too large"),{final:true});let a;try{a=await new OfflineAudioContext(1,1,16000).decodeAudioData(await b.arrayBuffer())}catch(e){if(DB.gone(e))throw e;throw Object.assign(new Error("cannot decode"),{final:true})}const n=a.numberOfChannels,o=new Float32Array(a.length);for(let k=0;k<n;k++){const d=a.getChannelData(k);for(let i=0;i<o.length;i++)o[i]+=d[i]/n}return o},
 // One song. Returns true if the lyrics were confirmed
 async song(t){const l0=t.ly,ly0=t.lyrics,pcm=await Listen.pcm(t);let c=[];if(ly0&&Ly.timed(ly0))c=[{s:ly0,d:l0&&l0.d||0}];else if(!ly0)for(const x of(l0&&l0.c||[]).filter(x=>x.s).slice(0,3)){const r=await Ly.get("get/"+x.id);if(r&&r.syncedLyrics)c.push({s:r.syncedLyrics,d:t.dur-(r.duration||t.dur),r})}
  let best=null,ms=0,sent=false,tm=null;Listen.miss=null;const ask=async m=>{const r=await Listen.call(sent?m:{...m,pcm},sent?[]:[pcm.buffer]);sent=true;ms+=r.ms;return r.r};
  if(!l0||!l0.t)for(const x of c){const r=await ask({lines:parseLrc(x.s),hint:x.d});if(r.ok&&(!best||r.k/r.n>best.r.k/best.r.n))best={r,x};else if(!best)Listen.miss=r}
  // No times, or a version that is cut differently: find the time of every line
  if(!best&&ly0&&t.dur<=480){const r=await ask({words:Ly.raw(t)});if(r.ok)tm=r;else Listen.miss=r}
  log("AI lyrics check: "+t.title+" "+(tm?`every line ${tm.k}/${tm.n}`:best?`ok ${best.r.k}/${best.r.n} shift ${best.r.off}`:"no "+JSON.stringify(Listen.miss||""))+" "+Math.round(ms/1000)+" s");if(!T.has(t.id)||t.ly!==l0||t.lyrics!==ly0)return null;
  if(tm){const l={...l0,t:tm.t,ai:{ok:1,k:tm.k,n:tm.n,v:Listen.V}};delete l.loose;delete l.off;if(l.view==="words"&&Listen.ask===t.id)delete l.view;t.ly=l;await save(t);return true}
  if(!best){t.ly={...l0,ai:{ok:0,v:Listen.V}};await save(t);return false}
  if(best.x.r)await Ly.put(t,{st:"ok",c:best.x.r});const l={...t.ly,st:"ok",ai:{ok:1,k:best.r.k,n:best.r.n,v:Listen.V}};delete l.loose;delete l.c;if(Math.abs(best.r.off)>=.15)l.off=best.r.off;else delete l.off;t.ly=l;await save(t);return true},
 async start(){if(Listen.now||!Listen.q.length&&(!Listen.on()||!Listen.left().length))return;Listen.now="load";Listen.stop=false;let lock=null,ok=0,bad=0,odd=0;const wake=async()=>{try{lock=await navigator.wakeLock.request("screen")}catch(e){}};
  try{Listen.tell();kv.set("lycur","model");await wake();await Listen.call({});kv.set("lycur",null);kv.set("ly.model",true);
   for(let t;!Listen.stop&&(t=Listen.q.shift()||Listen.on()&&Listen.left()[0]);){while(document.hidden||importing||running||Check.run){await nap(1500);if(Listen.stop)break}if(Listen.stop)break;if(!lock||lock.released)await wake();Listen.now=t.id;Listen.p=0;if(curId===t.id)lyrics();Listen.tell();kv.set("lycur",t.id);const asked=Listen.ask===t.id;
    try{const r=await Listen.song(t);r?ok++:bad++;odd=0;if(asked)toast(L(r?"Lyrics now follow the music":"AI could not match the timing"))}catch(e){log("AI lyrics check failed: "+t.title+" "+(e&&e.message||e));if(e.final||e.message==="timeout"){t.ly={...t.ly,ai:{ok:0,v:Listen.V}};await save(t);bad++;if(asked)toast(L("AI can't read the sound of this file"))}else if(++odd>=3||!navigator.onLine)throw e;else if(asked)toast(L("AI could not match the timing"))}
    if(asked)Listen.ask=null;kv.set("lycur",null);Listen.now="next";if(curId===t.id)lyrics();Listen.tell();await nap(200)}
   if(ok+bad>1)toast(L("AI matched {a} of {b} songs",{a:ok,b:ok+bad}))}
  catch(e){log("AI lyrics check stopped: "+(e&&e.message||e));toast(navigator.onLine?L("Couldn't start AI"):L("The first run needs an internet connection"))}
  if(Listen.W)Listen.W.terminate();Listen.W=null;Listen.now=null;Listen.q=[];kv.set("lycur",null);try{lock&&lock.release()}catch(e){}if(cur())lyrics();Ly.tell(true)},
 // The model is 80 MB, so ask before the first download
 ready(go){if(kv.get("ly.model",false))return go();sure(L("Download the Lyrics AI?"),L("80 MB, once. Wi-Fi is recommended. It listens on this iPhone and your music is never sent anywhere."),L("Download"),go,null,true)},
 one(t){if(!t.lyrics)return toast(L("No lyrics."));if(!Ly.has(t)&&(Ly.raw(t).length<8||t.dur>480||t.dur<60))return toast(L("AI needs at least 8 lines and a song of 1 to 8 minutes"));if(Listen.now===t.id||Listen.q.includes(t))return toast(L("Already listening"));Listen.ready(()=>{Listen.q.push(t);Listen.ask=t.id;toast(L(Ly.has(t)?"Listening. This takes about a minute.":"Listening. This takes a few minutes."));if(!Listen.now)Listen.start()})},
 line(){const n=Listen.left().length,t=T.get(Listen.now);return t?L("{n} songs left",{n})+", "+t.title+" "+Math.round(Listen.p*100)+"%":Listen.now?L("Preparing AI"):n?L("{n} songs to check",{n}):L("Nothing to check")},
 tell(){const e=$("#lyai");if(e)e.textContent=Listen.line()},
 // The app was closed or killed while listening: skip that song, and don't start by itself after a failed model start
 recover(){const c=kv.get("lycur",null);if(!c)return;kv.set("lycur",null);log("App closed during AI lyrics check: "+(c==="model"?"loading model":(T.get(c)||{}).title));if(c==="model")return kv.set("ly.ai",false);const t=T.get(c);if(t&&t.ly){t.ly={...t.ly,ai:{ok:0,v:Listen.V}};save(t)}}};
// Touching the lyrics stops the automatic scrolling for a while
let lyHold=0;for(const v of["touchmove","wheel"])$("#lyr").addEventListener(v,()=>{lyHold=Date.now()+6000},{passive:true});
async function lyChoose(t,q){let c=!q&&t.ly&&t.ly.c;if(!c){sheet(`<h3>${L("Choose Lyrics")}</h3><p>${L("Searching")}</p>`);const mine=$("#sh h3");try{const me=Ly.me(t),seen=new Map();for(const s of q?[q]:Ly.queries(t,me))for(const x of await Ly.get("search",{q:s})||[])if(x.syncedLyrics||x.plainLyrics)seen.set(x.id,Ly.fit(me,x));c=[...seen.values()].sort((a,b)=>b.ti+b.ok-a.ti-a.ok||a.d-b.d).slice(0,20).map(f=>Ly.brief(f.c))}catch(e){if($("#sh h3")===mine)shut();return lyErr(e)}if($("#sh h3")!==mine||$("#sh").hidden)return}
 const df=x=>{const v=x.d-Math.round(t.dur);return x.d?fmt(x.d)+(Math.abs(v)<=3?"":" ("+(v>0?"+":"")+v+" s)"):""},d=sheet(`<h3>${L("Choose Lyrics")}</h3><p>${esc(t.title)}, ${fmt(t.dur)}</p><form class="lq"><input type="text" enterkeyhint="search" aria-label="${L("Search")}" value="${esc(q||Ly.me(t).ti.join(" "))}"><button class="btn">${L("Search")}</button></form>`+(c.length?c.map((x,i)=>`<button class="li" data-i="${i}"><span>${esc(x.t)}<br><small>${esc(x.a)}</small></span><small>${df(x)}<br>${L(x.s?"Timed":"Words only")}</small></button>`).join(""):`<p>${L("No lyrics found")}</p>`)+(Ly.state(t)==="review"?`<button class="btn" data-n>${L("None of These")}</button>`:"")+`<button class="btn" data-z>${L("Cancel")}</button>`);
 $("form",d).onsubmit=e=>{e.preventDefault();const v=$("input",d).value.trim();if(v)lyChoose(t,v)};$("[data-z]",d).onclick=shut;const n=$("[data-n]",d);if(n)n.onclick=()=>{shut();Ly.set(t,"",{st:"none"});if(sub&&sub.kind==="lyrev")render()};
 $$("[data-i]",d).forEach(b=>b.onclick=async()=>{b.disabled=true;let x;try{x=await Ly.use(t,c[b.dataset.i].id)}catch(e){b.disabled=false;return lyErr(e)}lyPreview(t,x,()=>lyChoose(t,q))})}
function lyPreview(t,c,again){const s=c.syncedLyrics||c.plainLyrics||"",far=c.syncedLyrics&&Math.abs((c.duration||0)-t.dur)>3,d=sheet(`<h3>${esc(c.trackName)}</h3><p>${esc(c.artistName)}</p>${far?`<p>${L("Timed for another version. You can match a line afterwards.")}</p>`:""}<div class="lpv" tabindex="0" role="region" aria-label="${L("Lyrics")}">${esc(s.replace(/\[[^\]]*\]\s?|<[\d:.]+>/g,"").trim())}</div><button class="btn p">${L("Use These Lyrics")}</button><button class="btn">${curId===t.id&&!au.paused?L("Pause"):L("Play Song")}</button><button class="btn">${L("Back")}</button>`),b=$$(".btn",d);
 b[0].onclick=async()=>{shut();await Ly.set(t,s,{st:!c.syncedLyrics?"text":far?"loose":"ok",src:"lrclib",id:c.id,...(far?{loose:1}:{})});toast(L("Lyrics saved"));if(sub&&sub.kind==="lyrev")render()};b[1].onclick=()=>{if(curId===t.id)toggle();else playIds([t.id]);b[1].textContent=au.paused&&curId===t.id?L("Play Song"):L("Pause")};b[2].onclick=again}
function lyEdit(t){const o=[t.lyrics,t.ly],d=sheet(`<h3>${L("Edit Lyrics")}</h3><p>${L("Times such as [01:23.45] at the start of a line make it follow the music.")}</p><textarea class="lta" aria-label="${L("Lyrics")}" spellcheck="false">${esc(t.lyrics||"")}</textarea><button class="btn p">${L("Save")}</button><button class="btn">${L("Cancel")}</button>`),b=$$(".btn",d);b[1].onclick=shut;b[0].onclick=()=>{const s=$("textarea",d).value.replace(/\r/g,"").trim();shut();if(s===(o[0]||"").trim())return;const l=o[1]&&o[1].t&&!Ly.timed(s)&&Ly.raw({lyrics:s}).length===o[1].t.length?{t:o[1].t,off:o[1].off||0}:Ly.timed(s)&&o[1]?{off:o[1].off||0,...(o[1].loose?{loose:1}:{})}:{};Ly.set(t,s,{st:s?Ly.timed(s)?"ok":"text":"none",src:"user",...l});undo(L("Lyrics saved"),()=>{t.lyrics=o[0];t.ly=o[1];save(t);if(curId===t.id)lyrics()})}}
/* ---- Lyrics to review ---- */
function lyReview(m){const a=Ly.review();shown=a.map(t=>t.id);if(!a.length){m.innerHTML=`<div class="empty">${L("Nothing to review")}</div>`;return}m.innerHTML=`<p class="note">${L("The title or artist didn't match for certain. Tap a song and choose its lyrics.")}</p>`;chunk(m,a,t=>songRow(t,L("Choices: {n}",{n:(t.ly.c||[]).length})+(t.artist?", "+t.artist:"")).replace('class="hit"','class="hit" data-lr="'+t.id+'"'))}
