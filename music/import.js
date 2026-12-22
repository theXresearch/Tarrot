"use strict";
/* Import. Songs already in the app and songs the user deleted are skipped, so one folder can be synced again and again. */
const EXT=/\.(mp3|m4a|aac|flac|wav|aiff?|caf|ogg|opus)$/i,VEXT=/\.(mp4|m4v|mov|webm)$/i,PLAYS=/\.(mp3|m4a|aac|flac|wav|aiff?|caf|ogg|opus|mp4|m4v|mov|webm)$/i,NOVID=/\.(mkv|avi|wmv|flv|mpe?g|ts|rmvb)$/i,SUBS=/\.(lrc|srt|vtt)$/i;let importing=false;
const key=t=>t.file+"|"+t.size,gone={set:new Set(kv.get("gone",[])),save(){kv.set("gone",[...gone.set])}};
async function thumb(pic){const u=URL.createObjectURL(pic);try{const im=new Image();im.src=u;await im.decode();const n=Math.min(512,Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=c.height=n;const s=Math.min(im.width,im.height);c.getContext("2d").drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,n,n);return c.toDataURL("image/jpeg",.82)}finally{URL.revokeObjectURL(u)}}
async function hash(b){let h=2166136261;for(const x of new Uint8Array(await b.slice(0,20000).arrayBuffer()))h=Math.imul(h^x,16777619);return(h>>>0).toString(36)+b.size}
// Failed downloads are often saved as an error page with a music file name
async function notAudio(f){const h=await Media.bytes(f,0,64);if(Media.sniff(h))return f.size<1000?L("Empty or cut off"):"";const s=new TextDecoder().decode(h).trim();if(f.size<1000||/^[\x20-\x7e\s]+$/.test(s))return L("This is a text or web page, not music. The download probably failed.")+(s?` "${s.slice(0,40)}"`:"");return""}
// Adds one file to the library. Returns "" or the reason it was refused. With id, the audio is already stored (Drive)
let seq=0;async function addOne(f,{name,path,id}){const why=await notAudio(f);if(why)return why;
  const g=await readTags(f),base=name.replace(PLAYS,"");let r=null;try{r=await readInfo(f);const c=r.common;for(const[a,v]of Object.entries({title:c.title,artist:c.artist,albumArtist:c.albumartist,album:c.album,genre:(c.genre||[])[0],year:c.year&&String(c.year),no:c.track&&c.track.no,dur:r.dur}))if(!g[a]&&v)g[a]=v;if(!g.pic&&c.picture&&c.picture[0])g.pic=new Blob([c.picture[0].data],{type:c.picture[0].format})}catch(e){}
   let ti=g.title,ar=g.artist;if(!ti){const m=/^(?:\d{1,3}[.\s_-]+)?(.+?)\s+-\s+(.+)$/.exec(base);if(m){ar=ar||m[1];ti=m[2]}else ti=base.replace(/^\d{1,3}[.\s_-]+(?=\D)/,"")||base}
   let k="",a=null;if(g.pic){try{k=await hash(g.pic);if(!(await get("art",k)))a=await thumb(g.pic)}catch(e){k=""}}
   const t={id:id||crypto.randomUUID(),file:name,size:f.size,type:f.type,path,title:ti,artist:ar||"",albumArtist:g.albumArtist||"",album:g.album||"",genre:g.genre||"",year:g.year||"",no:g.no||0,dur:g.dur||0,art:k,lyrics:g.lyrics||"",added:Date.now()+seq++/1e4,plays:0,last:0,like:false,tv:TV,codec:r?r.codec:""};if(r&&r.ch.length>1)t.ch=r.ch;if(VEXT.test(name)&&!(r&&r.hv===false))t.kind="v";
   await tx(["tracks","files","art"],s=>{if(!id)s("files").put(f,t.id);s("tracks").put(t,t.id);if(a)s("art").put(a,k)});
   for(const o of[...T.values()])if(o.bad&&o.file===name){T.delete(o.id);await purge(o,true)} // a good copy replaces a broken one
  T.set(t.id,t);return""}
async function addSubs(files){const by=new Map();let n=0;for(const t of T.values()){const k=t.file.replace(PLAYS,"").toLowerCase();(by.get(k)||by.set(k,[]).get(k)).push(t)}for(const f of files){const b=f.name.normalize("NFC").replace(SUBS,"").toLowerCase(),m=by.get(b)||by.get(b.replace(/\.[a-z]{2,3}(-[a-z]+)?$/,""));if(m)try{let s=decodeText(await f.arrayBuffer());if(!/\.lrc$/i.test(f.name))s=subToLrc(s);for(const t of m)if(s&&t.lyrics!==s){t.lyrics=s;await save(t);n++}}catch(e){}}return n}
// Same size is only a hint. The bytes decide whether a renamed file is already in the app
async function twin(f){for(const t of T.values())if(t.size===f.size&&!t.src&&!t.bad)try{if(await Check.call("same",{a:f,b:await Files.raw(t.id)}))return true}catch(e){}return false}
async function importFiles(fl){if(importing)return toast(L("Already importing"));const files=[...fl],au=files.filter(f=>PLAYS.test(f.name)&&!f.name.startsWith("._")),lrc=files.filter(f=>SUBS.test(f.name));
 if(!au.length&&!lrc.length&&!files.some(f=>NOVID.test(f.name)))return toast(L("No music files found"));
 importing=true;const box=$("#imp"),lab=$("span",box),pr=$("progress",box);box.hidden=false;
 try{navigator.storage&&navigator.storage.persist&&await navigator.storage.persist()}catch(e){}
 const have=new Set([...T.values()].filter(t=>!t.bad).map(key)),del=new Set([...[...Tr.values()].map(key),...gone.set]),no=files.filter(f=>NOVID.test(f.name)).map(f=>[f.name,L("iPhone can't play this format")]),skip=[];let ok=0,dup=0,full=false;
 for(let i=0;i<au.length;i++){const f=au[i],name=f.name.normalize("NFC"),k0=name+"|"+f.size;lab.textContent=L("Importing {a} of {b}  {t}",{a:i+1,b:au.length,t:f.name});pr.value=i/au.length;
  if(have.has(k0)){dup++;continue}if(del.has(k0)){skip.push(f);continue}if(await twin(f)){dup++;continue}
  try{   const e=await addOne(f,{name,path:(f.webkitRelativePath||"").normalize("NFC").split("/").slice(0,-1).join("/")});if(e){no.push([name,e]);continue}have.add(k0);ok++}
  catch(e){if(e&&e.name==="QuotaExceededError"){full=true;break}no.push([name,L("Couldn't read this file")]);log("Import failed: "+f.name+" "+(e&&e.message||e))}
  if(ok%25===24)render()}
 const ly=lrc.length?await addSubs(lrc):0;
 box.hidden=true;importing=false;Check.free();kv.set("synced",Date.now());render();thumbs();
 const line=[full&&L("Storage is full. Stopped after {n} songs.",{n:ok}),!full&&L("{n} songs added",{n:ok}),dup&&L("{n} already in the app",{n:dup}),ly&&L("{n} lyrics added",{n:ly})].filter(Boolean).join(", ");
 if(!no.length&&!skip.length)return toast(line);
 const d=sheet(`<h3>${L("Import Finished")}</h3><p>${esc(line)}</p>`+(skip.length?`<p>${L("{n} songs skipped because you deleted them before",{n:skip.length})}</p><button class="btn" data-x="s">${L("Import Them Again")}</button>`:"")+(no.length?`<h3 style="margin-top:16px">${L("Not music: {n} files",{n:no.length})}</h3>`+no.slice(0,30).map(x=>`<div class="li"><span>${esc(x[0])}<br><small>${esc(x[1])}</small></span></div>`).join(""):"")+`<button class="btn p" data-x="c">${L("OK")}</button>`);
 $$("[data-x]",d).forEach(b=>b.onclick=async()=>{shut();if(b.dataset.x==="s"){for(const f of skip)gone.set.delete(f.name.normalize("NFC")+"|"+f.size);gone.save();for(const t of[...Tr.values()])if(skip.some(f=>key(t)===f.name.normalize("NFC")+"|"+f.size))await untrash(t);render();importFiles(skip)}})}
for(const id of["fdir","ffile"])$("#"+id).onchange=e=>{const f=[...e.target.files];e.target.value="";if(!f.length)return;if(importing)return toast(L("Already importing"));id==="fdir"?choose(f):importFiles(f)};
function addSheet(){const d=sheet(`<h3>${L("Import Music")}</h3><button class="btn p">${L("Choose Folder")}</button><button class="btn">${L("Choose Files")}</button><button class="btn">Google Drive</button><p>${L("Choose your Music folder or any folder inside it. Then pick whole folders or single songs. New songs are already selected.")}</p><p>${L("iPhone lets web apps open a folder only when you choose it, so choose it again each time you add music.")}</p><p>${L("Google Drive, OneDrive and Dropbox appear under Browse when their apps are installed.")}</p><p>${L("Your music stays on this iPhone and is never uploaded.")}</p>`);const b=$$(".btn",d);b[0].onclick=()=>{$("#fdir").click();shut()};b[1].onclick=()=>{$("#ffile").click();shut()};b[2].onclick=()=>{shut();openDrive()}}
