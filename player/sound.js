"use strict";
/* 음량·이퀄라이저·밤 모드·소리 싱크.
   iPhone은 웹 앱이 음량을 바꾸는 것을 막으므로 Muxic의 Sound Studio와 같은 방법을 쓴다: 평소 재생기(m)는 그대로 시계와 잠금 화면을 맡고,
   조절이 필요할 때만 같은 파일을 하나 더(fx) 처리 회로에 틀고 m을 음소거한다. 화면이 꺼지면 iPhone이 회로를 멈출 수 있어 곧바로 m의 소리로 돌아간다. */
const Snd={ctx:null,fx:null,n:null,live:false,key:null,bad:null,ready:false,fix:0,at:0,off:0,seen:-1,last:0,ok:null,retry:0,
 need:()=>S.vol!==100||S.night||S.adelay!==0||S.eq.some(x=>x),
 quiet(){const n=800,b=new ArrayBuffer(44+n*2),d=new DataView(b),w=(o,s)=>[...s].forEach((c,i)=>d.setUint8(o+i,c.charCodeAt(0)));w(0,"RIFF");d.setUint32(4,36+n*2,true);w(8,"WAVEfmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,8000,true);d.setUint32(28,16000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);w(36,"data");d.setUint32(40,n*2,true);return URL.createObjectURL(new Blob([b],{type:"audio/wav"}))},
 build(){if(this.ctx)return;const c=this.ctx=new(self.AudioContext||self.webkitAudioContext)({latencyHint:"playback"}),g=(v=1)=>{const n=c.createGain();n.gain.value=v;return n},fx=this.fx=new Audio();fx.preload="auto";
  const N=this.n={pre:g(),vol:g(),dry:g(),wet:g(0),gate:g(0),comp:c.createDynamicsCompressor()};let p=N.pre;c.createMediaElementSource(fx).connect(p);N.eq=EQF.map(f=>{const b=c.createBiquadFilter();b.type="peaking";b.frequency.value=typeof f==="string"?parseInt(f)*1000:f;b.Q.value=Math.SQRT2;p.connect(b);p=b;return b});
  p.connect(N.vol);N.vol.connect(N.dry);N.vol.connect(N.wet);N.wet.connect(N.comp);N.dry.connect(N.gate);N.comp.connect(N.gate);N.gate.connect(c.destination);
  c.onstatechange=()=>this.sync();fx.onerror=()=>{if(this.key){this.bad=this.key;this.release()}};this.apply()},
 apply(){if(!this.ctx)return;const N=this.n,t=this.ctx.currentTime,set=(p,x)=>p.setTargetAtTime(x,t,.02),lim=S.night||S.vol>100;S.eq.forEach((g,i)=>{N.eq[i].gain.value=g});set(N.pre.gain,10**(-Math.max(0,...S.eq)/20));set(N.vol.gain,S.vol/100);set(N.dry.gain,lim?0:1);set(N.wet.gain,lim?1:0);const k=N.comp;k.threshold.value=S.night?-36:-6;k.ratio.value=S.night?5:12;k.knee.value=S.night?20:4;k.attack.value=.004;k.release.value=.25},
 // iPhone은 손가락으로 누른 순간에만 소리를 처음 켤 수 있다. 영상을 여는 순간 미리 풀어 두고, 안 쓰면 쉬게 한다
 unlock(){try{this.build()}catch(e){return}const c=this.ctx,fx=this.fx;if(c.state!=="running")c.resume().catch(()=>{});if(!this.ready){if(!this.key)fx.src=this.quiet();const p=fx.play();if(p)p.then(()=>{this.ready=true;if(!this.key)fx.pause();this.sync()}).catch(()=>{})}},
 mute(){const m=Play.m;if(!Play.v)return;const q=this.live||S.vol===0;if(m.muted!==q)m.muted=q},
 release(){if(this.live){this.live=false;if(this.n)this.n.gate.gain.value=0}this.mute()},
 sync(hard){const m=Play.m,fx=this.fx;if(!fx)return this.mute();
  if(!Play.v||!Play.url||!this.need()||document.hidden||m.paused||m.ended){this.release();if(this.key&&!fx.paused)fx.pause();if(!this.need()&&this.ready&&this.ctx.state==="running")this.ctx.suspend().catch(()=>{});return}
  if(this.key!==Play.url){this.release();this.key=Play.url;this.fix=0;this.seen=-1;fx.src=Play.url;hard=true}
  if(this.bad===this.key)return this.release();
  if(this.ctx.state!=="running"){this.release();if(Date.now()-this.retry>1000){this.retry=Date.now();this.ctx.resume().catch(()=>{})}return}
  if(fx.playbackRate!==m.playbackRate)fx.playbackRate=m.playbackRate;if(fx.paused){fx.play().catch(()=>{});return}if(fx.readyState<2||fx.seeking||m.seeking)return;
  const want=m.currentTime-S.adelay/1000,d=fx.currentTime-want,x=Math.abs(d),w=Date.now()-this.at,steady=Math.abs(d-this.last)<.12;this.last=d;
  // 고쳐도 늘 같은 만큼 어긋나 보이는 기기가 있다(위치를 앞당겨 알려 줌). 그때는 계속 옮기지 않고 받아들인다
  if(this.ok!==this.key&&this.fix>=3&&x>.05&&x<1.2&&steady&&w>1200)this.ok=this.key;const fine=this.ok===this.key&&x<1.2;
  if(!fine&&(hard||x>.25&&w>1200||x>.05&&x<=.25&&this.fix<4&&w>900)){if(x>.25)this.release();if(!hard&&x<.5)this.off=clamp(-.2,this.off-d*.7,.3);if(hard)this.fix=0;this.fix++;this.at=Date.now();fx.currentTime=Math.max(0,want+this.off);this.seen=-1;return}
  if(!this.live&&(x<=.25||fine)){if(this.seen>=0&&fx.currentTime>this.seen){this.live=true;this.n.gate.gain.value=1;this.mute()}this.seen=fx.currentTime}}};
