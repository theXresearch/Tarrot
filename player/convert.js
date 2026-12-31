"use strict";
/* MKV·TS 등 iPhone이 못 여는 그릇을 MP4로 바꿔 담는다. 화면·소리는 그대로 옮기고(화질 그대로), 꼭 필요한 것만 다시 만든다.
   Mediabunny(MPL-2.0, vendor/)를 쓸 때만 불러온다. 결과는 조각으로 저장소에 써서 메모리에 쌓지 않는다 */
const Conv={M:null,
 async run(f,id,onP){const M=this.M||(this.M=await import("./vendor/mediabunny.min.js"));const parts=[],SZ=4<<20;let end=0;
  const sink=new WritableStream({write:async c=>{let at=c.position,d=c.data;while(d.length&&at<end){const k=parts.find(p=>at>=p.pos&&at<p.pos+p.len),u=new Uint8Array(await(await DB.get("p",id+"|"+k.i)).arrayBuffer()),n=Math.min(d.length,k.pos+k.len-at);u.set(d.subarray(0,n),at-k.pos);await DB.put("p",id+"|"+k.i,new Blob([u]));at+=n;d=d.subarray(n)}
   if(!d.length)return;if(at!==end)throw new Error("쓰는 위치 오류");const i=parts.length;await DB.put("p",id+"|"+i,new Blob([d.slice()]));parts.push({i,pos:at,len:d.length});end=at+d.length}});
  const input=new M.Input({formats:M.ALL_FORMATS,source:new M.BlobSource(f)}),output=new M.Output({format:new M.Mp4OutputFormat({fastStart:false}),target:new M.StreamTarget(sink,{chunked:true,chunkSize:SZ})});let wl;
  try{const c=await M.Conversion.init({input,output,showWarnings:false});const kept=c.utilizedTracks||[],has=t=>kept.some(x=>x.type===t);if(!c.isValid||!has("video"))throw Object.assign(new Error("화면 형식"),{why:"화면 형식을 iPhone이 지원하지 않음"});const had=(c.discardedTracks||[]).some(x=>x.track&&x.track.type==="audio");
   c.onProgress=onP;try{wl=await navigator.wakeLock.request("screen")}catch(e){}await c.execute();const b=[];for(const p of parts)b.push(await DB.get("p",id+"|"+p.i));return{blob:new Blob(b,{type:"video/mp4"}),mute:!has("audio")&&had}}
  finally{if(wl)wl.release().catch(()=>{});try{input.dispose&&input.dispose()}catch(e){}}},
 clean:()=>DB.run(["p"],"readwrite",s=>{s("p").clear()}).catch(()=>{})};
