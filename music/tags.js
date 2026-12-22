// 음악 파일 태그 읽기 (ID3v1/v2, MP4, FLAC). 외부 라이브러리 없음.
(function(g){
const L1=new TextDecoder("latin1"),U8=new TextDecoder("utf-8",{fatal:true}),KR=new TextDecoder("euc-kr",{fatal:true});
const td=(d,b)=>{try{return d.decode(b)}catch(e){return null}};
const HAN=/[\uac00-\ud7a3]/;
const clean=s=>(s||"").replace(/\0+$/,"").split("\0").filter(Boolean).join(", ").trim();
// 옛 한글 MP3는 CP949 글자를 Latin-1로 표시해 깨져 보인다
function legacy(b){if(!b.some(x=>x>=128))return L1.decode(b);const u=td(U8,b);if(u!==null)return u;const k=td(KR,b);if(k!==null&&HAN.test(k))return k;return L1.decode(b)}
function repair(s){if(!s||!/[\u0080-\u00ff]/.test(s)||/[^\u0000-\u00ff]/.test(s))return s;const k=legacy(Uint8Array.from(s,c=>c.charCodeAt(0)));return HAN.test(k)?k:s}
function text(enc,b){let s;
 if(enc===1||enc===2){let le=enc===1;if(b[0]===0xff&&b[1]===0xfe){le=true;b=b.subarray(2)}else if(b[0]===0xfe&&b[1]===0xff){le=false;b=b.subarray(2)}
  s=new TextDecoder(le?"utf-16le":"utf-16be").decode(b);s=s.replace(/\ufeff/g,"")}
 else if(enc===3)s=new TextDecoder().decode(b);else s=legacy(b);
 return repair(s)}
const read=async(f,a,n)=>new Uint8Array(await f.slice(a,a+n).arrayBuffer());
const syn=(b,i)=>(b[i]&127)<<21|(b[i+1]&127)<<14|(b[i+2]&127)<<7|b[i+3]&127;
const u32=(b,i)=>((b[i]<<24)|(b[i+1]<<16)|(b[i+2]<<8)|b[i+3])>>>0;
const str=(b,i,n)=>L1.decode(b.subarray(i,i+n));
function zero(b,i,enc){if(enc===1||enc===2){for(;i+1<b.length;i+=2)if(!b[i]&&!b[i+1])return[i,i+2]}else for(;i<b.length;i++)if(!b[i])return[i,i+1];return[b.length,b.length]}
function unsync(b){const o=new Uint8Array(b.length);let n=0;for(let i=0;i<b.length;i++){o[n++]=b[i];if(b[i]===255&&b[i+1]===0)i++}return o.subarray(0,n)}
const G=["Blues","Classic Rock","Country","Dance","Disco","Funk","Grunge","Hip-Hop","Jazz","Metal","New Age","Oldies","Other","Pop","R&B","Rap","Reggae","Rock","Techno","Industrial","Alternative","Ska","Death Metal","Pranks","Soundtrack","Euro-Techno","Ambient","Trip-Hop","Vocal","Jazz+Funk","Fusion","Trance","Classical","Instrumental"];
const genre=s=>{const m=/^\(?(\d+)\)?(.*)$/.exec(s||"");return m?(m[2].trim()||G[+m[1]]||""):s};
async function id3(f,o){const h=await read(f,0,10);if(str(h,0,3)!=="ID3")return 0;
 const v=h[3],size=syn(h,6);let b=await read(f,10,Math.min(size,24e6));if(h[5]&128&&v<4)b=unsync(b);
 let i=0;if(h[5]&64&&v>2)i=v===4?syn(b,0):u32(b,0)+4;
 const M={TIT2:"title",TT2:"title",TPE1:"artist",TP1:"artist",TPE2:"albumArtist",TP2:"albumArtist",TALB:"album",TAL:"album",TCON:"genre",TCO:"genre",TYER:"year",TDRC:"year",TYE:"year",TRCK:"no",TRK:"no"};
 const hl=v===2?6:10;
 while(i+hl<=b.length&&b[i]){const id=str(b,i,v===2?3:4);const n=v===2?b[i+3]<<16|b[i+4]<<8|b[i+5]:v===4?syn(b,i+4):u32(b,i+4);
  const fl=v===2?0:b[i+9];let d=b.subarray(i+hl,i+hl+n);i+=hl+n;if(!n||d.length<n)break;
  if(v===4){if(fl&12)continue;if(fl&1)d=d.subarray(4);if(fl&2)d=unsync(d)}
  if(M[id]){const s=clean(text(d[0],d.subarray(1)));if(s&&!o[M[id]])o[M[id]]=s}
  else if(id==="USLT"||id==="ULT"){const z=zero(d,4,d[0]);const s=text(d[0],d.subarray(z[1])).replace(/\0/g,"").trim();if(s)o.lyrics=s}
  else if((id==="APIC"||id==="PIC")&&!o.pic){let p,mime;if(id==="PIC"){mime=str(d,1,3)==="PNG"?"image/png":"image/jpeg";p=5}else{const z=zero(d,1,0);mime=str(d,1,z[0]-1);p=z[1]+1}
   const z=zero(d,p,d[0]);if(d.length-z[1]>100)o.pic=new Blob([d.slice(z[1])],{type:mime.includes("/")?mime:"image/jpeg"})}}
 return 10+size}
async function mp3dur(f,off,o){const b=await read(f,off,8192);
 for(let i=0;i+200<b.length;i++){if(b[i]!==255||(b[i+1]&0xe0)!==0xe0)continue;
  const ver=b[i+1]>>3&3,lay=b[i+1]>>1&3,br=b[i+2]>>4,sr=b[i+2]>>2&3;if(ver===1||lay!==1||!br||br===15||sr===3)continue;
  const v1=ver===3,rate=[44100,48000,32000][sr]/(v1?1:ver===2?2:4),spf=v1?1152:576;
  const kb=(v1?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160])[br];
  const mono=(b[i+3]>>6)===3,x=i+4+(v1?(mono?17:32):(mono?9:17)),t=str(b,x,4);
  if((t==="Xing"||t==="Info")&&b[x+7]&1){o.dur=u32(b,x+8)*spf/rate;return}
  if(str(b,i+36,4)==="VBRI"){o.dur=u32(b,i+50)*spf/rate;return}
  o.dur=(f.size-off-i)*8/(kb*1000);return}}
async function id3v1(f,o){const b=await read(f,Math.max(0,f.size-128),128);if(str(b,0,3)!=="TAG")return;
 const s=(a,n)=>{let d=b.subarray(a,a+n),z=d.indexOf(0);if(z>=0)d=d.subarray(0,z);return legacy(d).trim()};
 o.title=o.title||s(3,30);o.artist=o.artist||s(33,30);o.album=o.album||s(63,30);o.genre=o.genre||G[b[127]]||""}
async function mp4(f,o){let p=0;
 while(p+8<=f.size){const h=await read(f,p,16);let n=u32(h,0),hd=8;const t=str(h,4,4);if(n===1){n=u32(h,8)*2**32+u32(h,12);hd=16}if(!n)n=f.size-p;if(n<8)return;
  if(t==="moov"){if(n>40e6)return;atoms(await read(f,p+hd,n-hd),o,"");return}p+=n}}
function atoms(b,o,path){let i=0;while(i+8<=b.length){const n=u32(b,i),t=str(b,i+4,4);if(n<8||i+n>b.length)break;const d=b.subarray(i+8,i+n);i+=n;
 if(t==="mvhd"){const v=d[0];const ts=u32(d,v?20:12),du=v?u32(d,24)*2**32+u32(d,28):u32(d,16);if(ts)o.dur=du/ts}
 else if(t==="udta"||t==="ilst")atoms(d,o,t);else if(t==="meta")atoms(d.subarray(4),o,t);
 else if(path==="ilst"){const v=d.subarray(16,u32(d,0));const M={"©nam":"title","©ART":"artist","aART":"albumArtist","©alb":"album","©gen":"genre","©day":"year","©lyr":"lyrics"};
  if(M[t])o[M[t]]=repair(new TextDecoder().decode(v)).trim();else if(t==="trkn")o.no=String(v[3]||"");else if(t==="gnre")o.genre=G[v[1]-1]||"";
  else if(t==="covr"&&v.length>100)o.pic=new Blob([v.slice()],{type:v[0]===137?"image/png":"image/jpeg"})}}}
async function flac(f,o,off){let p=off+4;for(;;){const h=await read(f,p,4);if(h.length<4)return;const t=h[0]&127,n=h[1]<<16|h[2]<<8|h[3];
 if(t===0){const d=await read(f,p+4,n);const sr=d[10]<<12|d[11]<<4|d[12]>>4;const tot=(d[13]&15)*2**32+u32(d,14);if(sr)o.dur=tot/sr}
 else if(t===4){const d=await read(f,p+4,n),dv=new DataView(d.buffer);let i=4+dv.getUint32(0,true),c=dv.getUint32(i,true);i+=4;
  const M={TITLE:"title",ARTIST:"artist",ALBUMARTIST:"albumArtist",ALBUM:"album",GENRE:"genre",DATE:"year",TRACKNUMBER:"no",LYRICS:"lyrics",UNSYNCEDLYRICS:"lyrics"};
  while(c--&&i+4<=d.length){const l=dv.getUint32(i,true);const s=new TextDecoder().decode(d.subarray(i+4,i+4+l));i+=4+l;const e=s.indexOf("="),k=M[s.slice(0,e).toUpperCase()];if(k&&!o[k])o[k]=repair(s.slice(e+1)).trim()}}
 else if(t===6&&!o.pic&&n<24e6){const d=await read(f,p+4,n);let i=4;const ml=u32(d,i),mime=str(d,i+4,ml);i+=4+ml;i+=4+u32(d,i)+16;const l=u32(d,i);o.pic=new Blob([d.slice(i+4,i+4+l)],{type:mime||"image/jpeg"})}
 if(h[0]&128)return;p+=4+n}}
g.readTags=async function(f){const o={};try{
 const off=await id3(f,o);const h=await read(f,off,12);
 if(str(h,0,4)==="fLaC")await flac(f,o,off);
 else if(str(h,4,4)==="ftyp")await mp4(f,o);
 else if(off||/\.mp3$/i.test(f.name)&&!(h[0]===0x1a&&h[1]===0x45)&&str(h,0,4)!=="OggS"&&str(h,0,4)!=="RIFF"){await mp3dur(f,off,o);await id3v1(f,o)}
 }catch(e){o.err=String(e)}
 if(o.genre)o.genre=genre(o.genre);if(o.year)o.year=o.year.slice(0,4);if(o.no)o.no=parseInt(o.no)||0;return o};
const CH="ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
g.chosung=s=>Array.from(s,c=>{const n=c.charCodeAt(0)-0xac00;return n>=0&&n<11172?CH[n/588|0]:c}).join("");
g.parseLrc=s=>{const r=[],of=/\[offset:\s*([+-]?\d+)\s*\]/i.exec(s),sh=of?-of[1]/1000:0;for(const l of s.split(/\r?\n/)){const m=[...l.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];if(!m.length)continue;const t=l.replace(/\[[^\]]*\]|<\d+:\d+(?:[.:]\d+)?>/g,"").trim();for(const x of m)r.push([+x[1]*60+parseFloat(x[2].replace(":","."))+sh,t])}return r.sort((a,b)=>a[0]-b[0])};
g.decodeText=b=>{b=new Uint8Array(b);if(b[0]===255&&b[1]===254||b[0]===254&&b[1]===255)return text(1,b);return legacy(b).replace(/^\ufeff/,"")};
})(self);
