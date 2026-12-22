"use strict";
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
