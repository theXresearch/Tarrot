// 곡 분석 워커: 10초 소리 -> 64밴드 mel -> CLAP(HTSAT) -> 512차원 특징. 모두 기기 안에서 실행.
// onnxruntime-web은 1.18.0 고정: 1.19부터는 4GB 공유 메모리를 잡으려 해서 iPhone에서 메모리 오류가 난다.
importScripts("ai/ort.wasm-core.min.js");
ort.env.wasm.wasmPaths=new URL("ai/",self.location.href).href;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
const SR=48000,N=1024,HOP=480,M=64,F=1001;let ses;
const win=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
const h2m=f=>f<1000?f*3/200:15+Math.log(f/1000)/(Math.log(6.4)/27),m2h=m=>m<15?m*200/3:1000*Math.exp((m-15)*Math.log(6.4)/27);
const fb=(()=>{const a=h2m(50),b=h2m(14000),p=Array.from({length:M+2},(_,i)=>m2h(a+(b-a)*i/(M+1))),r=[];for(let m=0;m<M;m++){const w=[];for(let k=0;k<=N/2;k++){const f=k*SR/N,v=Math.min((f-p[m])/(p[m+1]-p[m]),(p[m+2]-f)/(p[m+2]-p[m+1]));if(v>0)w.push([k,v*2/(p[m+2]-p[m])])}r.push(w)}return r})();
const cos=new Float64Array(N/2),sin=new Float64Array(N/2),rev=new Uint16Array(N);for(let i=0;i<N/2;i++){cos[i]=Math.cos(2*Math.PI*i/N);sin[i]=-Math.sin(2*Math.PI*i/N)}for(let i=0;i<N;i++){let r=0;for(let b=0;b<10;b++)if(i>>b&1)r|=512>>b;rev[i]=r}
function fft(re,im){for(let s=2;s<=N;s*=2){const h=s/2,st=N/s;for(let i=0;i<N;i+=s)for(let j=0,k=0;j<h;j++,k+=st){const a=i+j,b=a+h,x=re[b]*cos[k]-im[b]*sin[k],y=re[b]*sin[k]+im[b]*cos[k];re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}}
function mel(x){const L=480000,g=i=>{if(i<0)i=-i;if(i>=L)i=2*L-2-i;return x[i%x.length]};const o=new Float32Array(F*M),re=new Float64Array(N),im=new Float64Array(N);
 for(let t=0;t<F;t++){const s=t*HOP-N/2;im.fill(0);for(let i=0;i<N;i++)re[rev[i]]=g(s+i)*win[i];fft(re,im);for(let m=0;m<M;m++){let e=0;for(const[k,w]of fb[m])e+=(re[k]*re[k]+im[k]*im[k])*w;o[t*M+m]=10*Math.log10(Math.max(1e-10,e))}}return o}
function flux(o){const f=new Float32Array(F);for(let t=1;t<F;t++){let s=0;for(let m=0;m<M;m++){const d=Math.max(o[t*M+m],-40)-Math.max(o[(t-1)*M+m],-40);if(d>0)s+=d}f[t]=s}let a=0;for(const v of f)a+=v/F;for(let t=0;t<F;t++)f[t]-=a;return f}
function tempo(fs){let best=0,bl=0;for(let l=30;l<=109;l+=1){let s=0;for(const f of fs)for(const k of[1,2,4]){const L=l*k;let c=0;for(let t=L;t<F;t++)c+=f[t]*(f[t-L]+.5*(f[t-L+1]||0)+.5*f[t-L-1]||0);s+=c/(F-L)/k**.5}
 const bpm=6000/l,w=Math.exp(-.5*(Math.log2(bpm/115)/.8)**2);s*=w;if(s>best){best=s;bl=l}}return bl?Math.round(6000/bl):0}
onmessage=async e=>{const{id,clips}=e.data;try{if(!ses){const b=await(await fetch("ai/clap-audio-q.onnx")).arrayBuffer();ses=await ort.InferenceSession.create(b,{executionProviders:["wasm"]})}
 if(!clips)return postMessage({id,ok:true});const v=new Float32Array(512),fs=[];for(const x of clips){const o=mel(x);fs.push(flux(o));const r=await ses.run({input_features:new ort.Tensor("float32",o,[1,1,F,M])}),a=r.audio_embeds.data;let n=0;for(const q of a)n+=q*q;n=Math.sqrt(n);for(let i=0;i<512;i++)v[i]+=a[i]/n}
 let n=0;for(const q of v)n+=q*q;n=Math.sqrt(n);for(let i=0;i<512;i++)v[i]/=n;postMessage({id,v,bpm:tempo(fs)},[v.buffer])}catch(x){postMessage({id,err:String(x&&x.message||x)})}};
