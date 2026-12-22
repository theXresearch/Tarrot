"use strict";
/* Song info from MusicBrainz (CC0 data) and covers from the Cover Art Archive.
   Only song and artist names are sent. Nothing is changed until the user approves it. MusicBrainz allows one request per second. */
const Online={last:0,
 async get(u){const w=Online.last+1100-Date.now();Online.last=Date.now()+Math.max(0,w);if(w>0)await nap(w);for(let i=0;;i++){const r=await fetch(u,{headers:{Accept:"application/json"}});if(r.ok)return r.json();if(r.status!==503||i>=4)throw new Error("HTTP "+r.status);await nap(1500*(i+1));Online.last=Date.now()}},
 clean:s=>s.normalize("NFKC").replace(/\[[^\]]*\]|\([^)]*\)|\{[^}]*\}|【[^】]*】/g," ").replace(/[(\[{].*$/," ").replace(/\b(official|audio|video|music video|lyrics?|with lyrics|hd|hq|4k|live|remaster(ed)?|mv|m\/v)\b/gi," ").replace(/[\u3131-\u318e\uac00-\ud7a3]+/g," ").replace(/\b(19|20)\d\d\b/g," ").replace(/\s+/g," ").replace(/^[\s\-|,.&]+|[\s\-|,.&]+$/g,"").trim(),
 raw:s=>s.normalize("NFKC").replace(/\[[^\]]*\]|\([^)]*\)/g," ").replace(/\s+/g," ").trim(),
 pairs(t){const o=[],add=(a,b)=>{if(a&&b&&!o.some(x=>x[0]===a&&x[1]===b))o.push([a,b])};const base=t.file.replace(/\.[^.]+$/,""),m=base.split(/\s+-\s+/);for(const f of[Online.clean,Online.raw]){if(m.length>=2){const a=f(m[0]),b=f(m.slice(1).join(" "));add(b,a);add(a,b)}if(t.artist)add(f(t.title),f(t.artist))}const all=Online.clean(base)||Online.raw(base);if(!o.length&&all)o.push([all,""]);return o.slice(0,4)},
 norm:s=>s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu,""),
 // Best match, or null. The length must agree within 10 seconds unless both names match exactly
 async find(t){const q=s=>'"'+s.replace(/["\\]/g," ")+'"',N=Online.norm;let best=null,first="9999";for(const[ti,ar]of Online.pairs(t)){const lu=ar?`recording:${q(ti)} AND artist:${q(ar)}`:`recording:${q(ti)}`;
   // Second pass, only if the first found no studio album: ask for studio albums alone
   for(const only of[""," AND primarytype:album AND status:official AND NOT secondarytype:(compilation OR live OR remix OR soundtrack)"]){if(only&&(!ar||!best||best.rk===0))break;const r=await Online.get("https://musicbrainz.org/ws/2/recording?fmt=json&limit=100&query="+encodeURIComponent(lu+only));
   for(const x of r.recordings||[]){const artist=(x["artist-credit"]||[]).map(a=>a.name+(a.joinphrase||"")).join(""),d=x.length&&t.dur?Math.abs(x.length/1000-t.dur):99,nt=N(x.title)===N(ti),na=ar&&(N(artist)===N(ar)||(x["artist-credit"]||[]).some(a=>N(a.name)===N(ar)));if(d>10&&!(nt&&na)||!nt&&!na||!ar&&!(nt&&d<=4))continue;
    const VA="89ad4ac3-39f7-470e-963a-56509c546377",G=y=>y["release-group"]||{},va=y=>(y["artist-credit"]||[]).some(a=>(a.artist||{}).id===VA||a.name==="Various Artists"),studio=y=>G(y)["primary-type"]==="Album"&&!(G(y)["secondary-types"]||[]).length&&!va(y);
    // Rank releases: official studio album of the artist, then single or EP, then anything else, oldest first
    const rk=y=>(y.status==="Official"?0:4)+(studio(y)?0:["Single","EP"].includes(G(y)["primary-type"])&&!va(y)?1:va(y)?3:2),rel=(x.releases||[]).filter(y=>y.title).sort((a,b)=>rk(a)-rk(b)||String(a.date||"9999").localeCompare(String(b.date||"9999")))[0],alt=/\b(live|karaoke|remix|demo|instrumental|cover|rehearsal)\b/i.test((x.disambiguation||"")+" "+(nt?"":x.title)),s=(nt?3:0)+(na?3:0)+(d<=3?3:d<=10?1.5:0)+(rel?1:0)-(alt?2:0),y0=x["first-release-date"]||rel&&rel.date||"9999";if(nt&&na&&!alt&&y0<first)first=y0;
    const r1=rel?rk(rel):9;if(!best||s>best.s&&!(best.rk===0&&r1)||only&&r1===0&&best.rk&&nt&&na&&!alt||s===best.s&&(r1<best.rk||r1===best.rk&&y0<best.y0))best={s,rk:r1,y0,mbid:x.id,title:x.title,artist,album:rel?rel.title:"",year:y0.slice(0,4),rg:rel&&G(rel).id||"",d}}
   }if(best&&best.s>=9)break}if(best){const y=first<best.y0?first:best.y0;best.year=y==="9999"?"":y.slice(0,4)}return best&&best.s>=6?best:null},
 async cover(rg){if(!rg)return null;const r=await fetch(`https://coverartarchive.org/release-group/${rg}/front-500`);return r.ok?r.blob():null}};
