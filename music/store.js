"use strict";
/* 저장 계층. DB와 음악 파일은 이 파일을 통해서만 읽고 쓴다.
   원칙 1: 곡 파일은 항상 파일형 Blob으로 저장하고, 곡 전체를 메모리에 올리지 않는다.
   원칙 2: iOS는 언제든 저장소 연결을 끊을 수 있다. 끊기면 다시 연결해 같은 작업을 이어 한다. */
const nap=ms=>new Promise(r=>setTimeout(r,ms));
const kv={get(k,d){try{const v=localStorage.getItem("xm."+k);return v===null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem("xm."+k,JSON.stringify(v))}catch(e){}}};
const logs=kv.get("log",[]);function log(s){logs.push(new Date().toLocaleString("en-US",{month:"numeric",day:"numeric",hour:"numeric",minute:"2-digit",second:"2-digit"})+(document.hidden?" [locked/background] ":" ")+s);if(logs.length>150)logs.splice(0,logs.length-150);kv.set("log",logs)}
let T=new Map(),lists=[];const fid=id=>{const t=T.get(id)||Tr.get(id);return t&&t.src||id}; // a copied song shares the audio of its source
const lost=m=>Object.assign(new Error(m),{lost:true});
const DB={d:null,opening:null,listeners:[],
 open1:()=>new Promise((ok,no)=>{const r=indexedDB.open("xmusic",1),tm=setTimeout(()=>no(lost("storage not responding")),8000);r.onupgradeneeded=()=>{for(const n of["tracks","files","art","lists"])r.result.createObjectStore(n)};r.onsuccess=()=>{clearTimeout(tm);const d=r.result;d.onclose=()=>DB.drop(d);ok(d)};r.onerror=()=>{clearTimeout(tm);no(r.error)}}),
 open(){if(DB.d)return Promise.resolve(DB.d);if(!DB.opening)DB.opening=(async()=>{for(let i=0;;i++)try{return DB.d=await DB.open1()}catch(e){if(i>=5)throw e;await nap(300*(i+1))}})().finally(()=>DB.opening=null);return DB.opening},
 drop(d){if(!d||DB.d!==d)return;DB.d=null;try{d.close()}catch(e){}log("Storage connection lost, reconnecting");DB.listeners.forEach(f=>f())},
 gone:e=>!!e&&(e.lost||e.name==="InvalidStateError"||e.name==="UnknownError"||/connection|server lost|closing/i.test(e.message||"")),
 async run(fn){for(let i=0;;i++){const d=await DB.open();let tm;try{return await Promise.race([fn(d),new Promise((_,no)=>{tm=setTimeout(()=>no(lost("storage not responding")),20e3)})])}catch(e){if(!DB.gone(e)||i>=3)throw e;DB.drop(d);await nap(200*(i+1))}finally{clearTimeout(tm)}}}};
const read=(s,f)=>DB.run(d=>new Promise((ok,no)=>{const t=d.transaction(s),r=f(t.objectStore(s));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);t.onabort=()=>no(t.error||lost("read aborted"))}));
const get=(s,k)=>read(s,o=>o.get(k)),all=s=>read(s,o=>o.getAll());
const tx=(ss,fn)=>DB.run(d=>new Promise((ok,no)=>{const t=d.transaction(ss,"readwrite");t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error||lost("write aborted"));fn(n=>t.objectStore(n))}));
const save=t=>{if(t.live)return Promise.resolve();const ps=hasLn?[...new Set([t,...peers(t)])]:[t];if(ps.length>1)share(t,ps);return tx(["tracks"],s=>ps.forEach(p=>s("tracks").put(p,p.id))).catch(e=>log("Saving song info failed: "+t.title+" "+e.name))};
/* 음악 파일. 1.1~1.5는 {v:2,n} 머리말과 2MB 조각(id#0000)으로 저장했다. 그 형식은 읽기만 지원하고 파일형으로 되돌린다. */
const Files={old:new Set(),range:id=>IDBKeyRange.bound(id+"#",id+"#~"),part:(id,i)=>id+"#"+String(i).padStart(4,"0"),PART:2<<20,
 isOld:id=>Files.old.has(fid(id)),onLost:f=>DB.listeners.push(f),
 wipe(s,id){s("files").delete(IDBKeyRange.bound(id+"@",id+"@~"));s("files").delete(id)},
 // {v:3,n}: a downloaded file kept as file-backed pieces id@00000. Joining them only makes references, no memory is used
 async join(id){return new Blob(await read("files",o=>o.getAll(IDBKeyRange.bound(id+"@",id+"@~"))))},
 // The sound goes when no entry uses it anymore
 remove(s,t){const id=aud(t);if([...T.values(),...Tr.values()].some(o=>o!==t&&aud(o)===id))return;s("files").delete(IDBKeyRange.bound(id+"@",id+"@~"));s("files").delete(Files.range(id));s("files").delete(id)},
 // t.fix = [[position, text]]: small corrections made while reading. WebKit stores the untouched original when a cut or joined copy of a
 // picked file is saved, so a corrected file must never be written back
 async raw(id,from=0,to=Infinity){const t=T.get(id)||Tr.get(id),b=await Files.stored(id,t&&t.fix?0:from,t&&t.fix?Infinity:to);if(!t||!t.fix)return b;let x=b;for(const[at,s]of t.fix)x=new Blob([x.slice(0,at),s,x.slice(at+s.length)],{type:b.type});return from||to<x.size?x.slice(from,Math.min(to,x.size)):x},
 async stored(id,from=0,to=Infinity){id=fid(id);const h=await get("files",id);if(!h)throw new Error("file missing");if(h.v===3){const b=await Files.join(id);return from||to<b.size?b.slice(from,Math.min(to,b.size)):b}if(h instanceof Blob)return from||to<h.size?h.slice(from,Math.min(to,h.size)):h;
  const a=[],i0=Math.floor(from/Files.PART),i1=Math.min(h.n,Math.ceil(to/Files.PART));for(let i=i0;i<i1;i++){const b=await get("files",Files.part(id,i));if(!b)throw new Error("parts missing");a.push(new Blob([b]));if(b.transfer)b.transfer(0)}const b=new Blob(a);return b.slice(from-i0*Files.PART,Math.min(b.size,to-i0*Files.PART))},
 async blob(id){const t=T.get(id),b=await Files.raw(id),ty=(t&&t.mt||await Media.type(b,t?t.file:"")).replace(/^audio\/(mp4|webm)$/,(m,x)=>t&&t.kind==="v"?"video/"+x:m);return b.slice(0,b.size,ty)},
 async scan(ids){Files.old.clear();const keys=new Set((await read("files",o=>o.getAllKeys())).filter(k=>String(k).endsWith("#0000")).map(k=>k.slice(0,-5)));for(const id of ids)if(keys.has(id))Files.old.add(id)},
 /* 옛 조각을 파일형으로 되돌린다. 저장과 대조를 각각 한 번 쓰고 버리는 워커가 맡아, 메모리는 많아야 한 곡 분량이다.
    전부 대조해 맞을 때만 조각을 지우므로, 어느 단계에서 앱이 꺼져도 잃는 것이 없고 다음에 이어서 한다.
    작은 곡부터 하고, 두 번 실패한 곡은 그만둔다(조각 그대로도 재생된다). */
 job:m=>new Promise((ok,no)=>{const w=new Worker("store-worker.js"),end=(f,v)=>{clearTimeout(tm);w.terminate();f(v)},tm=setTimeout(()=>end(no,new Error("conversion not responding")),12e4);w.onmessage=e=>e.data.err?end(no,Object.assign(new Error(e.data.err),{quota:e.data.quota})):end(ok);w.onerror=e=>end(no,new Error(e.message||"conversion error"));w.postMessage(m)}),
 async convert(){if(!Files.old.size)return;const n0=Files.old.size;log("Storage conversion started: "+n0);let bad=0;
  const size=i=>(T.get(i)||Tr.get(i)||{}).size||0,tried=kv.get("convert",{});
  for(const id of[...Files.old].sort((a,b)=>size(a)-size(b))){if((tried[id]||0)>=2)continue;while(document.hidden)await nap(1500);const t=T.get(id)||Tr.get(id);if(!t){Files.old.delete(id);continue}
   try{const n=(await read("files",o=>o.getAllKeys(Files.range(id)))).length,h=await get("files",id),m={id,n,size:t.size};
    if(!(h instanceof Blob)){if(h.n!==n)throw new Error("parts missing");tried[id]=(tried[id]||0)+1;kv.set("convert",tried);await Files.job(m)}
    try{await Files.job({...m,verify:1})}catch(e){await tx(["files"],s=>s("files").put({v:2,type:"",n},id));throw e}
    await tx(["files"],s=>s("files").delete(Files.range(id)));Files.old.delete(id);delete tried[id];kv.set("convert",tried)}
   catch(e){bad++;log("Storage conversion failed: "+t.title+" "+e.message);if(e.quota||bad>3)break}
   await nap(150)}
  log(`Storage conversion done: ${n0-Files.old.size}, left ${Files.old.size}`);if(curId&&!lazy)prepare()}};
