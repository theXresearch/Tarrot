/* File check worker. Everything here is measured from the file itself, never from its name or size alone.
   scan : walks the container, hashes only the audio data, finds missing or damaged parts
   sound: ITU-R BS.1770-4 loudness, EBU R128 loudness range, sample peak, frequency limit, waveform, Chromaprint fingerprint
   match: compares fingerprints */
import create from "./vendor/chromaprint.js";
const MB=1<<20,rd=async(b,a,n)=>new Uint8Array(await b.slice(a,a+n).arrayBuffer()),str=(x,i,n)=>String.fromCharCode(...x.subarray(i,i+n)),u32=(x,i)=>((x[i]<<24)|(x[i+1]<<16)|(x[i+2]<<8)|x[i+3])>>>0,le=(x,i)=>(x[i]|x[i+1]<<8|x[i+2]<<16|x[i+3]<<24)>>>0;
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
// SHA-256 of 1 MB blocks, then SHA-256 of those, so memory stays at 1 MB for any file size
async function hash(b,ranges){const h=[];let buf=new Uint8Array(MB),n=0;const put=async()=>{h.push(new Uint8Array(await crypto.subtle.digest("SHA-256",buf.subarray(0,n))));n=0};
 for(const[a,z]of ranges)for(let p=a;p<z;){const x=await rd(b,p,Math.min(MB-n,z-p));if(!x.length)break;buf.set(x,n);n+=x.length;p+=x.length;if(n===MB)await put()}
 if(n||!h.length)await put();const all=new Uint8Array(h.length*32);h.forEach((x,i)=>all.set(x,i*32));return hex(await crypto.subtle.digest("SHA-256",all)).slice(0,40)}
const KB1=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],KB2=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
function frame(x,i){if(x[i]!==255||(x[i+1]&0xe6)!==0xe2)return null;const v=x[i+1]>>3&3,r=x[i+2]>>4,s=x[i+2]>>2&3;if(v===1||!r||r===15||s===3)return null;const hz=[44100,48000,32000][s]/(v===3?1:v===2?2:4),k=(v===3?KB1:KB2)[r];return{n:((v===3?144:72)*k*1000/hz|0)+(x[i+2]>>1&1),hz,sp:v===3?1152:576,v,mono:x[i+3]>>6===3}}
async function mp3(b){let a=0,z=b.size;for(let k=0;k<4;k++){const h=await rd(b,a,10);if(str(h,0,3)!=="ID3")break;a+=10+(h[6]<<21|h[7]<<14|h[8]<<7|h[9])+(h[5]&16?10:0)}
 for(let k=0;k<4;k++){const e=await rd(b,Math.max(a,z-128),128);if(e.length===128&&str(e,0,3)==="TAG"){z-=128;continue}const t=await rd(b,Math.max(a,z-32),32);if(str(t,0,8)==="APETAGEX"){z-=le(t,12)+(le(t,20)>>>31?32:0);continue}break}
 const W=2*MB;let off=a,x=await rd(b,off,W),i=0,fr=0,sec=0,declF=0,declB=0,bad=0,run=0,first=-1,body=0,end=a,hz=0;const gaps=[],need=async n=>{if(i+n>x.length&&off+x.length<z){off+=i;i=0;x=await rd(b,off,Math.min(W,z-off))}return i+n<=x.length};
 while(await need(4)){const f=frame(x,i);let ok=!!f&&(!hz||f.hz===hz);if(ok&&off+i+f.n+4<=z){await need(f.n+4);const g=frame(x,i+f.n);ok=!!g&&g.hz===f.hz||run>3&&!g&&off+i+f.n+4>z-2000}
  if(!ok){bad++;i++;run=0;continue}
  if(bad){if(first>=0&&bad>1500)gaps.push([Math.round(sec),bad]);bad=0}
  if(first<0){first=off+i;hz=f.hz;const s=i+4+(f.v===3?(f.mono?17:32):(f.mono?9:17)),t=str(x,s,4);if(t==="Xing"||t==="Info"){const fl=u32(x,s+4);let p=s+8;if(fl&1){declF=u32(x,p);p+=4}if(fl&2)declB=u32(x,p);body=off+i+f.n;i+=f.n;run++;continue}}
  fr++;sec+=f.sp/f.hz;run++;i+=f.n;end=Math.min(z,off+i)}
 if(first<0||fr<8)return null;const o={range:[[body||first,end]],sec,hz,gaps};const real=end-first;if(declF&&fr<declF*.97)o.part=fr/declF;else if(declB&&real<declB*.97)o.part=real/declB;return o}
async function mp4(b){let p=0,moov=false,brand=false;const r=[];let part=0;while(p+8<=b.size){const h=await rd(b,p,16);let n=u32(h,0),hd=8;const k=str(h,4,4);if(!/^[\w\s©-]{4}$/.test(k))break;if(n===1){n=u32(h,8)*2**32+u32(h,12);hd=16}if(!n)n=b.size-p;if(n<hd)break;if(k==="moov")moov=true;if(k==="ftyp")brand=true;if(p+n>b.size)part=(b.size-p)/n;if(k==="mdat")r.push([p+hd,Math.min(b.size,p+n)]);p+=n}
 if(!r.length)return{none:1};return{range:r,part:part||undefined,noindex:!moov||undefined}}
async function flac(b){let p=4,md5="",tot=0,hz=0;for(let k=0;k<200;k++){const h=await rd(b,p,38);const n=h[1]<<16|h[2]<<8|h[3];if((h[0]&127)===0){hz=h[14]<<12|h[15]<<4|h[16]>>4;tot=(h[17]&15)*2**32+u32(h,18);md5=hex(h.slice(22,38))}p+=4+n;if(h[0]&128)break}
 return{range:[[p,b.size]],id:/[1-9a-f]/.test(md5)?"flac"+md5+tot:"",sec:hz?tot/hz:0,decl:1}}
async function wav(b){const h=await rd(b,0,65536);let i=12,bps=0;while(i+8<h.length){const k=str(h,i,4),n=le(h,i+4);if(k==="fmt ")bps=le(h,i+16);if(k==="data"){const s=i+8,l=Math.min(n,b.size-s);return{range:[[s,s+l]],sec:bps?l/bps:0,part:n<4294967295&&l<n*.97?l/n:undefined}}i+=8+n+(n&1)}return null}
async function scan({blob:b,type}){const f={"audio/mpeg":mp3,"audio/mp4":mp4,"audio/flac":flac,"audio/wav":wav}[type];let r=null;if(f)r=await f(b);const o={h:"",sec:r&&r.sec||0,decl:r&&r.decl||0,part:r&&r.part||0,gaps:r&&r.gaps||[],noindex:r&&r.noindex||0};o.h=r&&r.id||(await hash(b,r&&r.range||[[0,b.size]]));return o}
async function same({a,b}){if(a.size!==b.size)return false;for(let p=0;p<a.size;p+=MB){const[x,y]=await Promise.all([rd(a,p,MB),rd(b,p,MB)]);if(x.length!==y.length)return false;for(let i=0;i<x.length;i++)if(x[i]!==y[i])return false}return true}
/* ---- Sound ---- */
let S=null,CP=null;
function kfilt(fs){const f=(f0,Q,G)=>{const K=Math.tan(Math.PI*f0/fs),a0=1+K/Q+K*K,a1=2*(K*K-1)/a0,a2=(1-K/Q+K*K)/a0;if(G===undefined)return[1,-2,1,a1,a2];const V=10**(G/20),B=V**.4996667741545416;return[(V+B*K/Q+K*K)/a0,2*(K*K-V)/a0,(V-B*K/Q+K*K)/a0,a1,a2]};return[f(1681.974450955533,.7071752369554196,3.999843853973347),f(38.13547087602444,.5003270373238773)]}
async function begin({rate}){if(!CP)CP=await create();const ctx=CP._chromaprint_new(1);CP._chromaprint_start(ctx,rate,1);const hop=Math.round(rate/10);
 S={rate,hop,ctx,k:kfilt(rate),st:[new Float64Array(8),new Float64Array(8)],e:[],en:0,ea:0,pk:0,wp:0,wv:[],n:0,fpn:0,F:4096,spec:new Float64Array(2048),sn:0,next:0,buf:new Float32Array(4096),bn:0};return 1}
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}for(let l=2;l<=n;l<<=1){const w=-2*Math.PI/l,h=l>>1;for(let k=0;k<h;k++){const c=Math.cos(w*k),s=Math.sin(w*k);for(let i=k;i<n;i+=l){const j=i+h,x=re[j]*c-im[j]*s,y=re[j]*s+im[j]*c;re[j]=re[i]-x;im[j]=im[i]-y;re[i]+=x;im[i]+=y}}}}
async function pcm({L,R}){const s=S,n=L.length,ch=R?[L,R]:[L],w=R?1:2; // mono plays in both ears
 for(let i=0;i<n;i++){let p=0;for(let c=0;c<ch.length;c++){const x=ch[c][i],z=s.st[c],[a,b]=s.k,y=a[0]*x+a[1]*z[0]+a[2]*z[1]-a[3]*z[2]-a[4]*z[3];z[1]=z[0];z[0]=x;z[3]=z[2];z[2]=y;const v=y-2*z[4]+z[5]-b[3]*z[6]-b[4]*z[7];z[5]=z[4];z[4]=y;z[7]=z[6];z[6]=v;s.ea+=v*v*w;const q=x<0?-x:x;if(q>p)p=q}if(p>s.wp)s.wp=p;if(++s.en===s.hop){s.e.push(s.ea/s.hop);s.wv.push(s.wp);if(s.wp>s.pk)s.pk=s.wp;s.ea=0;s.en=0;s.wp=0}}
 const F=s.F;for(let o=0;o+F<=n;o+=Math.max(F,s.rate/2|0)){const re=new Float64Array(F),im=new Float64Array(F);for(let i=0;i<F;i++)re[i]=(R?(L[o+i]+R[o+i])/2:L[o+i])*(.5-.5*Math.cos(2*Math.PI*i/F));fft(re,im);for(let i=0;i<F/2;i++)s.spec[i]+=(re[i]*re[i]+im[i]*im[i])*16/F/F;s.sn++}
 if(s.fpn<s.rate*120){const m=Math.min(n,s.rate*120-s.fpn),p=CP._malloc(m*2),q=p>>1,H=CP.HEAP16;for(let i=0;i<m;i++){const v=R?(L[i]+R[i])/2:L[i];H[q+i]=Math.max(-32768,Math.min(32767,Math.round(v*32767)))}CP._chromaprint_feed(s.ctx,p,m);CP._free(p);s.fpn+=m}
 s.n+=n;return 1}
const LU=e=>-.691+10*Math.log10(e);
function gated(b,rel){const a=b.filter(e=>LU(e)>-70);if(!a.length)return[-Infinity,[]];const m=a.reduce((x,y)=>x+y,0)/a.length,g=a.filter(e=>LU(e)>LU(m)+rel);return[LU(g.reduce((x,y)=>x+y,0)/g.length),g]}
async function end(){const s=S;S=null;let fp=new Int32Array(0);try{CP._chromaprint_finish(s.ctx);const z=CP._malloc(4),d=CP._malloc(4);if(CP._chromaprint_get_raw_fingerprint(s.ctx,d,z)){const n=CP.HEAP32[z>>2],p=CP.HEAP32[d>>2];fp=CP.HEAP32.slice(p>>2,(p>>2)+n);CP._free(p)}CP._free(z);CP._free(d)}finally{CP._chromaprint_free(s.ctx)}
 const win=(k,st)=>{const o=[];for(let i=0;i+k<=s.e.length;i+=st){let v=0;for(let j=0;j<k;j++)v+=s.e[i+j];o.push(v/k)}return o},[I]=gated(win(4,1),-10),[,g]=gated(win(30,1),-20),q=g.map(LU).sort((a,b)=>a-b),pc=p=>q[Math.min(q.length-1,Math.round((q.length-1)*p))];
 let hf=0;for(let i=s.spec.length-1;i>0;i--)if(10*Math.log10(s.spec[i]/Math.max(1,s.sn)+1e-30)>-105){hf=i*s.rate/s.F;break}
 const N=Math.min(600,s.wv.length),w=new Uint8Array(N);for(let i=0;i<N;i++){let m=0;for(let j=Math.floor(i*s.wv.length/N);j<Math.max(Math.floor(i*s.wv.length/N)+1,Math.floor((i+1)*s.wv.length/N));j++)m=Math.max(m,s.wv[j]);w[i]=Math.min(255,Math.round(m*255))}
 let quiet=0,q0=0;for(const v of s.wv){if(v<.001)quiet=Math.max(quiet,++q0);else q0=0}
 return{sec:s.n/s.rate,lufs:isFinite(I)?+I.toFixed(1):-99,lra:q.length?+(pc(.95)-pc(.1)).toFixed(1):0,peak:+(20*Math.log10(s.pk||1e-6)).toFixed(1),hf:Math.round(hf/100)*100,quiet:quiet/10,wave:w,fp}}
/* ---- Fingerprint comparison: lowest share of differing bits over all alignments up to 15 s apart ---- */
const pop=v=>{v-=v>>>1&0x55555555;v=(v&0x33333333)+(v>>>2&0x33333333);return(v+(v>>>4)&0x0f0f0f0f)*0x01010101>>>24};
function dist(a,b){const M=120;let best=1,at=0;const D=(o,st)=>{const s=Math.max(0,-o),e=Math.min(a.length,b.length-o),n=e-s;if(n<80)return 1;let d=0,c=0;for(let i=s;i<e;i+=st){d+=pop(a[i]^b[i+o]);c++}return d/c/32};for(let o=-M;o<=M;o++){const d=D(o,7);if(d<best){best=d;at=o}}if(best<.36){let b2=1;for(let o=at-1;o<=at+1;o++)b2=Math.min(b2,D(o,1));best=b2}return best}
/* Index search, the way AcoustID does it: songs that share fingerprint values at the same time offset are compared in full, all others are not.
   Measured on 67 songs in 6 re-encoded or trimmed versions: every match kept, 0.2% of unrelated pairs left to compare. Only pairs with a fresh song are checked. */
function match({items}){const a=items,N=a.length,B=1<<20,st=new Uint32Array(B+1),r=[];let tot=0;for(const x of a){tot+=x.fp.length;for(const v of x.fp)st[(v>>>12)+1]++}for(let i=0;i<B;i++)st[i+1]+=st[i];
 const at=st.slice(0,B),song=new Uint32Array(tot),pos=new Uint16Array(tot),cap=Math.max(200,N);a.forEach((x,s)=>x.fp.forEach((v,i)=>{const k=at[v>>>12]++;song[k]=s;pos[k]=i}));
 const O=121,W=2*O+3,vote=new Uint16Array(N*W);for(let i=0;i<N;i++){const x=a[i];if(!x.fresh)continue;const hit=[];for(let p=0;p<x.fp.length;p++){const b=x.fp[p]>>>12,e=st[b+1];if(e-st[b]>cap)continue;for(let k=st[b];k<e;k++){const j=song[k],y=a[j];if(j===i||y.fresh&&j<i||Math.abs(y.sec-x.sec)>20||x.h===y.h)continue;const o=pos[k]-p;if(o<-O||o>O)continue;const c=j*W+o+O+1;if(!vote[c]++)hit.push(c)}}
  const seen=new Set();for(const c of hit){const j=c/W|0;if(!seen.has(j)&&vote[c-1]+vote[c]+vote[c+1]>=Math.max(3,Math.min(x.fp.length,a[j].fp.length)*.01)){seen.add(j);const d=dist(x.fp,a[j].fp);if(d<.25)r.push([x.id,a[j].id,+d.toFixed(3)])}}for(const c of hit)vote[c]=0}return r}
const J={scan,same,begin,pcm,end,match};let q=Promise.resolve();
onmessage=e=>{const{n,k,...m}=e.data;q=q.then(async()=>{try{postMessage({n,r:await J[k](m)})}catch(x){postMessage({n,e:x&&(x.message||x.name)||"error"})}})};
