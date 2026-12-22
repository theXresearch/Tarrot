"use strict";
/* Listens to a song and finds out whether given lyrics belong to it and how far their timing is off. Nothing leaves the device.
   Whisper (base) is not used to write words down: on Korean singing that fails. Instead the known lines are given to the model
   and it scores how well each one fits the sound. Tested on 10 songs (6 Korean): shift found within 0.1 s, no wrong lyrics accepted in 35 tries.
   1 scan   every line against sections of the song. The shift where good scores line up is the rough answer
   2 refine several lines at once around that shift. Each line votes for an exact shift. Enough equal votes mean a match */
importScripts("ai/ort.wasm-core.min.js","ai/transformers.min.js");
const BASE=new URL("./",self.location.href).href;ort.env.wasm.wasmPaths=BASE+"ai/";ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
Object.assign(TF.env,{allowRemoteModels:false,allowLocalModels:true,localModelPath:BASE+"ai/",useBrowserCache:false});
const SR=16000,HEADS=[[3,1],[4,2],[4,3],[4,7],[5,1],[5,2],[5,4],[5,6]],SOT=50258,EOT=50257,TASK=50359,NOTS=50363,LANG={en:50259,zh:50260,de:50261,es:50262,ru:50263,ko:50264,fr:50265,ja:50266,pt:50267,it:50274};
let enc,dec,tok,fe,pcm,cache=new Map(),said=()=>{};
const buf=async f=>{const r=await fetch(BASE+"ai/listen/"+f);if(!r.ok)throw new Error("model "+r.status);return new Uint8Array(await r.arrayBuffer())};
async function load(){if(dec)return;const o={executionProviders:["wasm"]};tok=await TF.AutoTokenizer.from_pretrained("listen");fe=new TF.WhisperFeatureExtractor(await(await fetch(BASE+"ai/listen/preprocessor_config.json")).json());enc=await ort.InferenceSession.create(await buf("encoder.onnx"),o);dec=await ort.InferenceSession.create(await buf("decoder.onnx"),o)}
// 30 seconds of sound from second w. The latest few are kept
async function hear(w){const k=Math.round(w*SR);if(cache.has(k))return cache.get(k);const x=new Float32Array(30*SR);x.set(pcm.subarray(k,k+30*SR));const{input_features:f}=await fe(x),r=await enc.run({input_features:new ort.Tensor("float32",f.data,f.dims)}),h=r.last_hidden_state;if(cache.size>5)cache.delete(cache.keys().next().value);cache.set(k,h);return h}
async function run(h,rows,layers=[3,4,5]){const B=rows.length,N=Math.max(...rows.map(r=>r.length)),ids=new BigInt64Array(B*N).fill(BigInt(EOT));rows.forEach((r,i)=>r.forEach((v,j)=>ids[i*N+j]=BigInt(v)));const s=h.data.length,e=B===1?h.data:new Float32Array(s*B);if(B>1)for(let i=0;i<B;i++)e.set(h.data,i*s);
 const r=await dec.run({input_ids:new ort.Tensor("int64",ids,[B,N]),encoder_hidden_states:new ort.Tensor("float32",e,[B,1500,512])},["logits",...layers.map(l=>"cross_attentions."+l)]);return{N,lo:r.logits.data,V:r.logits.dims[2],at:Object.fromEntries(layers.map(l=>[l,r["cross_attentions."+l].data]))}}
const logp=(o,b,n,id)=>{const p=(b*o.N+n)*o.V;let m=-1e9;for(let i=0;i<o.V;i++)if(o.lo[p+i]>m)m=o.lo[p+i];let s=0;for(let i=0;i<o.V;i++)s+=Math.exp(o.lo[p+i]-m);return o.lo[p+id]-m-Math.log(s)};
// Attention of n tokens from position from: averaged over the heads that follow time, each frame normalized
function look(o,b,from,n){const F=1500,a=new Float32Array(n*F);for(const[l,h]of HEADS){const d=o.at[l],q=(b*8+h)*o.N*F;for(let f=0;f<F;f++){let m=0,s=0;for(let i=0;i<n;i++)m+=d[q+(from+i)*F+f];m/=n;for(let i=0;i<n;i++)s+=(d[q+(from+i)*F+f]-m)**2;s=Math.sqrt(s/n)+1e-9;for(let i=0;i<n;i++)a[i*F+f]+=(d[q+(from+i)*F+f]-m)/s/8}}return a}
// Best path in time: one frame per token, never backward, at most gap frames apart
function path(a,n,gap){const F=1500,sm=new Float32Array(F),B=[];let D=null;for(let i=0;i<n;i++){for(let f=0;f<F;f++){let s=0;for(let k=-2;k<3;k++)if(f+k>=0&&f+k<F)s+=a[i*F+f+k];sm[f]=s/5}if(!D){D=Float32Array.from(sm);continue}const q=new Int32Array(F),ix=new Int16Array(F),E=new Float32Array(F);let h=0,t=0;for(let f=0;f<F;f++){while(t>h&&D[q[t-1]]<=D[f])t--;q[t++]=f;while(q[h]<f-gap)h++;ix[f]=q[h];E[f]=D[q[h]]+sm[f]}B.push(ix);D=E}
 let j=0;for(let f=1;f<F;f++)if(D[f]>D[j])j=f;const p=[j];for(let i=B.length-1;i>=0;i--)p.push(j=B[i][j]);return p.reverse()}
const med=a=>{const b=[...a].sort((x,y)=>x-y),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};
const words=s=>tok.encode(" "+s,null,{add_special_tokens:false});
async function speech(L){const s=L.map(x=>x[1]).join(""),n=r=>(s.match(r)||[]).length,all=Math.max(1,n(/\p{L}/gu));if(n(/[\uac00-\ud7a3]/g)>all*.2)return"ko";if(n(/[\u3040-\u30ff]/g)>all*.1)return"ja";if(n(/[\u4e00-\u9fff]/g)>all*.3)return"zh";if(n(/[\u0400-\u04ff]/g)>all*.3)return"ru";
 const o=await run(await hear(Math.max(0,pcm.length/SR*.45)),[[SOT]],[5]);return["en","es","fr","de","it","pt"].sort((a,b)=>o.lo[LANG[b]]-o.lo[LANG[a]])[0]}
async function scan(L,lang,lim){const dur=pcm.length/SR,W=[];for(let w=0;w<Math.max(1,dur-15);w+=25)W.push(w);const ws=[...new Set(Array.from({length:Math.min(5,W.length)},(_,i)=>W[Math.round(i*(W.length-1)/Math.max(1,Math.min(5,W.length)-1))]))],tk=L.map(x=>words(x[1]).slice(0,28)),ix=L.map((_,i)=>i).filter(i=>tk[i].length>1).sort((a,b)=>tk[a].length-tk[b].length),R=[];let k=0;
 for(const w of ws){const h=await hear(w);for(let c=0;c<ix.length;c+=8){const g=ix.slice(c,c+8),o=await run(h,g.map(i=>[SOT,LANG[/[\uac00-\ud7a3]/.test(L[i][1])?"ko":lang==="ko"?"en":lang],TASK,NOTS,...tk[i]]));g.forEach((i,b)=>{const t=tk[i];let s=0;for(let j=1;j<t.length;j++)s+=logp(o,b,3+j,t[j]);const p=path(look(o,b,3,t.length),t.length,150);R.push({w,i,lp:Math.max(-9,s/(t.length-1)),on:w+p[0]*.02})})}said(.1+.6*++k/ws.length)}
 const m=new Map();for(const r of R)(m.get(r.i)||m.set(r.i,[]).get(r.i)).push(r.lp);const all=R.reduce((a,r)=>a+r.lp,0)/R.length;for(const r of R)r.z=r.lp-(ws.length>2?m.get(r.i).reduce((a,b)=>a+b)/m.get(r.i).length:all);const sd=Math.sqrt(R.reduce((a,r)=>a+r.z*r.z,0)/R.length)+1e-6;for(const r of R)r.z/=sd;
 let best=null;for(let o=-lim;o<=lim;o+=.5){let s=0,n=0,v=0;for(const r of R){const t=L[r.i][0]+o;if(t>=r.w-.5&&t<=r.w+26){s+=r.z;n++}if(r.z>0&&Math.abs(r.on-L[r.i][0]-o)<.8)v+=r.z}const x=(n?s/Math.sqrt(n+6):-9)+v*.35;if(!best||x>best.x)best={x,o}}
 let b2=null;for(let o=best.o-5;o<=best.o+5;o+=.05){let v=0;for(const r of R)if(r.lp>med(m.get(r.i)))v+=(r.lp-med(m.get(r.i)))*Math.exp(-(((r.on-L[r.i][0]-o)/.35)**2));if(!b2||v>b2.v)b2={v,o}}return{score:best.x,o:b2.o}}
async function refine(L,lang,o,step){const dur=pcm.length/SR;let r=null;for(let it=0;it<2;it++){const d=[];for(let q=0;q<4;q++){const i=Math.floor(L.length*(.1+.7*q/3)),w=Math.max(0,L[i][0]+o-.8);if(w>dur-8)continue;const ids=[SOT,LANG[lang],TASK,NOTS],at=[];for(let j=i;j<L.length&&L[j][0]+o<w+28;j++){const t=words(L[j][1]);if(ids.length+t.length>200)break;at.push([j,ids.length-4]);ids.push(...t)}if(at.length<2)continue;
   const n=ids.length-4,x=await run(await hear(w),[[...ids,EOT]]),p=path(look(x,0,3,n),n,400);for(const[j,k]of at)if(L[j][0]+o+2<w+29)d.push(w+p[k]*.02-L[j][0]);said(step+.07*(it*4+q+1)/2)}
  if(!d.length)return null;let bc=d[0],bk=0;for(const c of d){const k=d.filter(v=>Math.abs(v-c)<.5).length;if(k>bk){bk=k;bc=c}}o=med(d.filter(v=>Math.abs(v-bc)<.5));r={off:o,k:bk,n:d.length}}return r}
const sure=r=>r&&r.k>=7&&r.k>=r.n*.6;
// lines: [[second, text]]. hint: how much longer the song is than the lyrics' version
async function match(L,hint){L=L.filter(x=>/\p{L}{2}/u.test(x[1])&&!/^[(\[].*[)\]]$/.test(x[1]));if(L.length<8)return{ok:false,why:"short"};const lang=await speech(L),done=(r,s)=>({ok:true,off:Math.round(r.off*20)/20,k:r.k,n:r.n,score:s,lang});let r=null,b=null;
 for(const o of Math.abs(hint)>3?[0,hint]:[0]){r=await refine(L,lang,o,.05);if(sure(r))return done(r);if(r&&(!b||r.k/r.n>b.k/b.n))b=r}
 if(Math.abs(hint)<=3)return{ok:false,why:"unsure",...(b?{k:b.k,n:b.n}:{}),lang};
 const s=await scan(L,lang,Math.min(90,Math.abs(hint)+12));r=await refine(L,lang,s.o,.7);if(sure(r))return done(r,s.score);if(r&&(!b||r.k/r.n>b.k/b.n))b=r;return{ok:false,why:s.score>=8?"other":"unsure",score:s.score,...(b?{k:b.k,n:b.n}:{}),lang}}
onmessage=async e=>{const m=e.data;try{said=p=>postMessage({id:m.id,p:Math.min(1,p)});await load();if(m.pcm){pcm=m.pcm;cache.clear()}const t=performance.now(),r=m.lines?await match(m.lines,m.hint||0):{};postMessage({id:m.id,r,ms:Math.round(performance.now()-t)})}catch(x){postMessage({id:m.id,err:String(x&&x.message||x)})}};
