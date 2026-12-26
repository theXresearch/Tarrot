"use strict";
/* File check: finds exact copies, other files of the same recording, and files that are damaged, cut off, silent or can't play.
   Results are kept per song, so the next check only looks at new songs. Nothing is changed until the user decides. */
const CK=1,CP1=1,Check={w:null,n:0,p:new Map(),run:false,stop:false,msg:"",pairs:kv.get("pairs",[]),keep:new Set(kv.get("dupok",[])),
 call(k,m={},tr=[]){if(!Check.w){const w=Check.w=new Worker("check-worker.js?v="+(VER*10|0),{type:"module"});w.onmessage=e=>{const p=Check.p.get(e.data.n);Check.p.delete(e.data.n);if(p)e.data.e?p[1](new Error(e.data.e)):p[0](e.data.r)};w.onerror=e=>{const a=[...Check.p.values()];Check.p.clear();Check.w=null;w.terminate();a.forEach(p=>p[1](new Error(e.message||"check worker failed")))}}
  const n=++Check.n;return new Promise((ok,no)=>{Check.p.set(n,[ok,no]);Check.w.postMessage({n,k,...m},tr)})},
 free(){if(Check.w&&!Check.p.size){Check.w.terminate();Check.w=null}},
 // Yields the song as small decodable parts, so even an hour-long file never sits in memory
 async*parts(t,b,type){const step={"audio/mpeg":1<<20,"audio/flac":4<<20,"audio/webm":2e6}[type];
  if(step){for(let o=0;o<b.size;){const p=o/b.size;let x;if(type==="audio/mpeg"){x=await Media.bytes(b,o,Math.min(step,b.size-o));const i=Media.mp3Sync(x);x=i<0?null:x.slice(i).buffer;o+=step}else if(type==="audio/flac"){x=await Media.flac(b,p,step/180000);o+=step}else{Media.next=0;x=await Media.webm(b,p,step/60000);if(!x)return;o=Math.max(o+1,Media.next)}if(x)yield x}return}
  if((type==="audio/mp4"||type==="audio/wav")&&t.dur>0&&isFinite(t.dur)){let any=false;for(let s=0;s<t.dur-.2;s+=60){const x=await Media.cut(b,type,s/t.dur,Math.min(60,t.dur-s));if(!x)break;any=true;yield x}if(any)return}
  if(b.size>3e7||!(t.dur<=900))throw new Error("format can't be measured");yield await b.arrayBuffer()},
 // One measurement at a time: the worker keeps the state of a single song
 lock:Promise.resolve(),sound(t){const p=Check.lock.then(()=>Check.soundNow(t));Check.lock=p.catch(()=>{});return p},
 async soundNow(t){const b=await Files.raw(t.id),type=await Media.type(b,t.file),hz=1000*(/([\d.]+) kHz/.exec(t.codec||"")||[0,44.1])[1],rate=hz>5e4?48000:[8000,11025,12000,16000,22050,24000,32000,44100,48000].reduce((x,y)=>Math.abs(y-hz)<Math.abs(x-hz)?y:x);await Check.call("begin",{rate});let ok=0,bad=0;
  for await(const x of Check.parts(t,b,type)){let a;try{a=await new OfflineAudioContext(1,1,rate).decodeAudioData(x)}catch(e){bad++;if(!ok&&bad>2)break;continue}ok++;for(let i=0;i<a.length;i+=rate*10){const L=a.getChannelData(0).slice(i,i+rate*10),R=a.numberOfChannels>1?a.getChannelData(1).slice(i,i+rate*10):null;await Check.call("pcm",{L,R},R?[L.buffer,R.buffer]:[L.buffer])}}
  const r=await Check.call("end");if(!ok)throw new Error("sound can't be decoded");return{...r,lostParts:bad}},
 async scan1(t){const b=await Files.raw(t.id),type=await Media.type(b,t.file),r=await Check.call("scan",{blob:b,type});t.ah=r.h;t.ck=CK;const i={};if(r.part)i.part=+r.part.toFixed(2);if(r.gaps.length)i.gaps=r.gaps.slice(0,20);if(r.noindex)i.noindex=1;if(r.decl&&r.sec)i.decl=r.sec;t.iss=i;if(type==="audio/mpeg"&&r.sec>1)t.dur=r.sec;await save(t)},
 async measure(t){kv.set("chkcur",t.id);try{const r=await Check.sound(t);delete t.cp;t.m={lufs:r.lufs,lra:r.lra,peak:r.peak,hf:r.hf,quiet:r.quiet,sec:+r.sec.toFixed(1)};t.iss=t.iss||{};if(r.lostParts)t.iss.lost=r.lostParts;if(t.iss.decl&&r.sec<t.iss.decl*.95&&t.iss.decl-r.sec>3)t.iss.part=+(r.sec/t.iss.decl).toFixed(2);await tx(["art"],s=>{s("art").put(r.wave,"wf"+aud(t));s("art").put(r.fp,"fp"+aud(t))});await save(t);return true}
  catch(e){if(DB.gone(e))throw e;t.m={err:e.message,ver:VER};await save(t);log("Measuring failed: "+t.title+" "+e.message);return false}finally{kv.set("chkcur",null)}},
 recover(){const id=kv.get("chkcur",null);if(!id)return;kv.set("chkcur",null);const t=T.get(id);if(t){t.m={err:"stopped the app",ver:VER};save(t);log("Check stopped on: "+t.title)}},
 todo:()=>songsOnce().filter(t=>(t.ck!==CK||!t.bad&&(!t.m||t.m.err&&t.m.ver!==VER||!t.m.err&&t.m.lufs>-60&&t.cp!==CP1||isV(t)&&!t.vi))),
 say(s,v){Check.msg=s;const e=$("#ckm");if(e){e.textContent=s;$("#ckp").value=v}},
 async start(){if(Check.run||running||importing)return toast(L("Wait until the current task finishes"));Check.run=true;Check.stop=false;render();let lock=null;try{lock=await navigator.wakeLock.request("screen")}catch(e){}
  try{const all=songsOnce(),a=all.filter(t=>t.ck!==CK);let i=0;
   for(const t of a){if(Check.stop)break;while(document.hidden)await nap(800);Check.say(L("Step 1 of 2: checking file {a} of {b}  {t}",{a:++i,b:a.length,t:t.title}),i/a.length);try{await Check.scan1(t);if(!t.chk)await Media.verify(t)}catch(e){if(DB.gone(e))throw e;if(/file missing|parts missing/.test(e.message)){t.bad="missing 0000000000000000";t.ck=CK;await save(t)}log("Check failed: "+t.title+" "+e.message)}if(i%25===0)await nap(20)}
   for(const t of all)if(isV(t)&&(!t.vi||t.vi.ver!==VER)&&!Check.stop)try{await Insp.check(t);if(!t.vi){t.vi={code:"",ver:VER};await save(t)}}catch(e){if(DB.gone(e))throw e}
   const c=all.filter(t=>!t.bad&&(!t.m||t.m.err&&t.m.ver!==VER));i=0;for(const t of c){if(Check.stop)break;while(document.hidden)await nap(800);Check.say(L("Step 2 of 2: listening to {a} of {b}  {t}",{a:++i,b:c.length,t:t.title}),i/c.length);await Check.measure(t);await nap(30)}
   Check.say(L("Comparing songs"),1);await Check.compare();if(!Check.stop)kv.set("checked",Date.now())}
  catch(e){log("Check stopped: "+(e.message||e));toast(L("The check stopped. Start it again to continue."))}
  finally{Check.run=false;Check.free();try{lock&&lock.release()}catch(e){}render()}},
 // Compares only songs that were not compared before (t.cp) with the whole library
 async compare(){const ok=t=>!t.bad&&t.m&&!t.m.err&&t.m.lufs>-60,a=songsOnce().filter(ok),fresh=a.filter(t=>t.cp!==CP1);Check.pairs=Check.pairs.filter(p=>T.has(p[0])&&T.has(p[1]));
  if(fresh.length){const rg=IDBKeyRange.bound("fp","fp\uffff"),ks=await read("art",o=>o.getAllKeys(rg)),vs=await read("art",o=>o.getAll(rg)),F=new Map(ks.map((k,i)=>[k.slice(2),vs[i]])),it=[];for(const t of a){const fp=F.get(aud(t));if(fp&&fp.length>80)it.push({id:t.id,h:t.ah,sec:t.m.sec,fp,fresh:t.cp!==CP1})}
   const f=new Set(fresh.map(t=>t.id)),r=await Check.call("match",{items:it});Check.pairs=[...Check.pairs.filter(p=>!f.has(p[0])&&!f.has(p[1])),...r];for(const t of fresh)t.cp=CP1;await tx(["tracks"],s=>fresh.flatMap(t=>{const ps=peers(t);share(t,ps);return ps}).forEach(t=>s("tracks").put(t,t.id)))}kv.set("pairs",Check.pairs)},
 /* ---- What was found ---- */
 lossless:t=>/flac|alac|pcm|wav|aiff/i.test((t.codec||"")+" "+t.file.split(".").pop()),
 kbps:t=>t.dur?Math.round(t.size*8/t.dur/1000):0,
 rank(t){const i=t.iss||{};return[!(t.bad||i.part||i.gaps||i.lost||i.noindex),!t.aside,Check.lossless(t),isV(t)?t.vh||0:0,Check.kbps(t)*(/aac|mp4a|opus|vorbis/i.test(t.codec||"")?1.5:1)>>4,!!t.art+!!t.artist+!!t.album+!!t.lyrics,!!t.like,t.plays,-t.added]},
 best(g){return g.sort((x,y)=>{const a=Check.rank(x),b=Check.rank(y);for(let i=0;i<a.length;i++)if(+a[i]!==+b[i])return b[i]-a[i];return 0})},
 sig:g=>g.map(t=>t.ah).sort().join("+"),
 find(){const a=lib().filter(sameSong),by=new Map(),same=[],up=new Map(),near=[],bad=[];for(const t of a)if(t.ah&&!t.bad)(by.get(t.ah)||by.set(t.ah,[]).get(t.ah)).push(t);for(const g of by.values())if(g.length>1)same.push(Check.best(g));
  const root=i=>{while(up.has(i)&&up.get(i)!==i)i=up.get(i);return i},ok=i=>T.has(i)&&!T.get(i).aside,d=new Map();for(const[x,y,v]of Check.pairs)if(ok(x)&&ok(y)&&v<.15){up.set(root(x),root(y));}
  const cl=new Map();for(const[x,y,v]of Check.pairs)if(ok(x)&&ok(y)&&v<.15)for(const i of[x,y]){const r=root(i);(cl.get(r)||cl.set(r,new Set()).get(r)).add(i);d.set(r,Math.max(d.get(r)||0,v))}for(const[r,s]of cl){const h=new Map();for(const t of Check.best([...s].map(i=>T.get(i))))if(!h.has(t.ah))h.set(t.ah,t);const g=[...h.values()];if(g.length>1)near.push(Object.assign(Check.best(g),{d:d.get(r)}))}
  for(const[x,y,v]of Check.pairs)if(v>=.15&&ok(x)&&ok(y)&&root(x)!==root(y))near.push(Object.assign(Check.best([T.get(x),T.get(y)]),{d:v,maybe:true}));
  for(const t of a){const i=t.iss||{},w=t.bad?/^missing/.test(t.bad)?["gone",L("The audio is missing from the app. Import this song again.")]:["bad",badWhy(t)]:i.gaps&&!(i.part<.9)?["gap",L("Damaged data at {t}",{t:i.gaps.map(g=>fmt(g[0])).slice(0,4).join(", ")})]:i.part?["part",L("Cut off: only about {n}% of the song is in the file. The download probably stopped.",{n:Math.round(i.part*100)})]:t.vi&&t.vi.code==="part"?["gap",Insp.text(t)]:i.lost?["gap",L("Some sections can't be decoded")]:t.m&&t.m.err==="sound can't be decoded"?["bad",L("The sound in this file can't be decoded. It is damaged or encrypted.")]:t.m&&t.m.lufs<-60?["mute",L("Silent: no sound was found in this file")]:t.m&&t.m.quiet>30&&t.m.quiet>t.m.sec*.3?["mute",L("Contains {n} seconds of silence in a row",{n:Math.round(t.m.quiet)})]:null;if(w)bad.push([t,...w])}
  const f=g=>!Check.keep.has(Check.sig(g));return{same:same.filter(f),near:near.filter(f),bad:bad.filter(x=>!Check.keep.has("p"+x[0].id+x[1]))}}};
