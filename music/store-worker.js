// 한 곡만 바꾸고 끝나는 워커 (store.js의 Files.convert 전용). 끝나면 종료되어 쓰던 메모리가 모두 비워진다.
// {id,n,size}: 2MB 조각들을 이어 파일형 Blob으로 저장하고, 저장된 것을 다시 읽어 조각과 전부 대조한다. 조각은 지우지 않는다.
const part=i=>self.id+"#"+String(i).padStart(4,"0"),P=2<<20;
const done=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
onmessage=async e=>{let d;try{const{id,n,size,verify}=e.data;self.id=id;d=await done(indexedDB.open("xmusic"));const get=k=>done(d.transaction("files").objectStore("files").get(k));
 if(!verify){let a=[],sum=0;for(let i=0;i<n;i++){const b=await get(part(i));if(!b)throw new Error("parts missing");sum+=b.byteLength;a.push(new Blob([b]));if(b.transfer)b.transfer(0)}if(sum!==size)throw new Error("size mismatch");
  await new Promise((ok,no)=>{const t=d.transaction("files","readwrite");t.objectStore("files").put(new Blob(a),id);t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error||new Error("write aborted"))});a=null}
 else{const b=await get(id);if(!(b instanceof Blob)||b.size!==size)throw new Error("verification mismatch");for(let i=0;i<n;i++){const x=new Uint8Array(await b.slice(i*P,(i+1)*P).arrayBuffer()),y=new Uint8Array(await get(part(i)));if(x.length!==y.length)throw new Error("verification mismatch");const m=x.length>>2,p=new Uint32Array(x.buffer,0,m),q=new Uint32Array(y.buffer,0,m);for(let k=0;k<m;k++)if(p[k]!==q[k])throw new Error("verification mismatch");for(let k=m*4;k<x.length;k++)if(x[k]!==y[k])throw new Error("verification mismatch");if(x.buffer.transfer){x.buffer.transfer(0);y.buffer.transfer(0)}}}
 d.close();postMessage({ok:1})}catch(x){if(d)d.close();postMessage({err:String(x&&x.message||x),quota:x&&x.name==="QuotaExceededError"})}};
