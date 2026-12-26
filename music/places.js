"use strict";
/* One song, several folders.
   The sound is stored once. Every folder that holds the song has its own entry (a "place") that points to it.
     track.src  id of the entry whose sound is used       track.ln  1 = another place of the same song (src without ln is a copy the user made: a song of its own)
     track.path folder in the app now                      track.from folder it was imported from, so a moved song is not taken for a missing one
   Places share everything that belongs to the song (title, favorite, plays, lyrics, AI results): save() writes a change to all of them.
   Only the folder, the file name, the date added, Set Aside and Recently Deleted belong to a single place.
   lib()    every song once: playback, mixes, search, AI, lyrics, file check      places()  every entry: folders and Files */
const OWN=new Set(["id","src","ln","path","from","file","added","aside","trash"]);let hasLn=false;
const aud=t=>t.src||t.id,sameSong=t=>!t.src||!!t.ln;
const places=()=>[...T.values()].filter(t=>!t.aside);
// Keeps one entry per song. The first imported one stands for it
function uniq(a){if(!hasLn)return a;const m=new Map();for(const t of a)if(sameSong(t)){const r=m.get(aud(t));if(!r||r.ln&&!t.ln||r.ln&&t.ln&&t.added<r.added)m.set(aud(t),t)}return a.filter(t=>!sameSong(t)||m.get(aud(t))===t)}
const lib=()=>uniq(places()),songsOnce=()=>uniq([...T.values()]).filter(sameSong);
// What the Songs, Videos and search lists show
const listed=a=>kv.get("once",true)?uniq(a):a;
const peers=t=>hasLn&&sameSong(t)?[...T.values()].filter(x=>sameSong(x)&&aud(x)===aud(t)).sort((a,b)=>(a.ln||0)-(b.ln||0)||a.added-b.added):[t];
function share(t,ps){for(const p of ps)if(p!==t){for(const k in p)if(!OWN.has(k)&&!(k in t))delete p[k];for(const k in t)if(!OWN.has(k))p[k]=t[k]}}
const bytesOf=a=>{const m=new Map();for(const t of a)m.set(aud(t),t.size);return[...m.values()].reduce((x,y)=>x+y,0)};
/* ---- Where a file belongs ---- */
const samePlace=()=>kv.get("same","add")==="add",at=(p,k)=>p+"/"+k,origin=t=>t.from===undefined?t.path:t.from;
const spots=a=>{const s=new Set();for(const t of a){s.add(at(t.path,key(t)));s.add(at(origin(t),key(t)))}return s};
// Deleted before: remembered per folder. Entries without a folder come from versions before 7.1
const Gone={mark(t){gone.set.add(at(origin(t),key(t)));gone.save()},keys:()=>new Set([...gone.set].map(k=>k.slice(k.lastIndexOf("/")+1))),
 has:(p,k,known)=>gone.set.has(at(p,k))||gone.set.has(k)&&!known,
 async forgive(p,k){gone.set.delete(k);gone.set.delete(at(p,k));if(!samePlace())for(const x of[...gone.set])if(x.endsWith("/"+k))gone.set.delete(x);gone.save();for(const t of[...Tr.values()])if(key(t)===k&&(!samePlace()||origin(t)===p||t.path===p)){await untrash(t);return true}return false}};
// Puts a song that is already in the app into one more folder. Takes no extra space
async function addPlace(t,path,file){const n={...t,id:crypto.randomUUID(),src:aud(t),ln:1,path,from:path,file,added:Date.now()+seq++/1e4};delete n.trash;delete n.aside;hasLn=true;T.set(n.id,n);await save(n);return n}
// The song with exactly this sound, or nothing. Name and size alone are not proof: tracks of equal length often have equal sizes
async function sameSound(f){const a=[...T.values(),...(samePlace()?Tr.values():[])].filter(t=>t.size===f.size&&!t.bad),seen=new Set();a.sort((x,y)=>(y.file===f.name)-(x.file===f.name)||!!x.trash-!!y.trash||(sameSong(y)-sameSong(x)));for(const t of a){if(seen.has(aud(t)))continue;seen.add(aud(t));try{if(await Check.call("same",{a:f,b:await Files.raw(t.id)}))return sameSong(t)?t:[...T.values()].find(x=>sameSong(x)&&aud(x)===aud(t))||t}catch(e){}}return null}
/* A folder can be picked by itself or as part of a larger one: "blues" and "Music/blues" can be the same folder on the iPhone.
   It counts as the same one if one path ends with the other and at least half of the songs the app has from there are in it */
function fitFolders(it){const by=new Map(),mine=new Map();for(const x of it)(by.get(x.p)||by.set(x.p,new Set()).get(x.p)).add(srcKey(x.f));for(const t of T.values())if(t.path||t.from){const h=origin(t);(mine.get(h)||mine.set(h,new Set()).get(h)).add(key(t))}
 const to=new Map();for(const[p,ks]of by){if(!p||mine.has(p))continue;let b=null;for(const[h,hs]of mine){if(!h||by.has(h)||!(h.endsWith("/"+p)||p.endsWith("/"+h)))continue;let n=0;for(const k of hs)if(ks.has(k))n++;if(n>=hs.size/2&&(!b||n>b.n))b={h,n}}if(b)to.set(p,b.h)}
 // New subfolders follow the folder they are in
 for(const p of by.keys())if(!to.has(p)&&!mine.has(p))for(let u=parent(p);u;u=parent(u))if(to.has(u)){to.set(p,to.get(u)+p.slice(u.length));break}
 for(const x of it)if(to.has(x.p))x.p=to.get(x.p)}
/* ---- Deleting and setting aside: one folder or the whole song ---- */
const inFiles=()=>tab==="folders"&&(!sub||sub.kind==="folders"),oneFolder=()=>inFiles()&&kv.get("delin","one")==="one";
const wide=(ts,one=oneFolder())=>one||!hasLn?ts:[...new Set(ts.flatMap(peers))];
function wideNote(ts,one=oneFolder()){if(!hasLn)return"";const o=new Set(ts.flatMap(peers));for(const t of ts)o.delete(t);if(!o.size)return"";return"\n"+(one?L("The same songs stay in your other folders."):L("Also removed from other folders: {f}",{f:[...new Set([...o].map(t=>t.path||L("No folder")))].slice(0,4).join(", ")}))}
// A place goes away but the song stays: playlists and file check results move on to another place
async function handOver(t){const a=peers(t).filter(p=>p!==t),o=a.find(p=>!p.aside)||a[0];if(!o)return;for(const l of lists)if(l.ids&&l.ids.includes(t.id)){l.ids=l.ids.includes(o.id)?l.ids.filter(i=>i!==t.id):l.ids.map(i=>i===t.id?o.id:i);await saveList(l)}Check.pairs=Check.pairs.map(p=>p.map(i=>i===t.id?o.id:i));kv.set("pairs",Check.pairs)}
