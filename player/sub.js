"use strict";
/* 자막: SRT · VTT · SMI · ASS/SSA. 한글 옛 자막(EUC-KR)도 저절로 알아본다 */
const Sub={cues:[],i:-1,shown:"",
 text(buf){const u=new Uint8Array(buf);if(u[0]===255&&u[1]===254)return new TextDecoder("utf-16le").decode(u);if(u[0]===254&&u[1]===255)return new TextDecoder("utf-16be").decode(u);try{return new TextDecoder("utf-8",{fatal:true}).decode(u)}catch(e){return new TextDecoder("euc-kr").decode(u)}},
 clean:s=>s.replace(/<br\s*\/?>/gi,"\n").replace(/<[^>]*>/g,"").replace(/&nbsp;?/gi," ").replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&amp;/gi,"&").split("\n").map(x=>x.trim()).filter(Boolean).join("\n"),
 time(s){const p=s.trim().replace(",",".").split(":").map(Number);return p.reduce((a,x)=>a*60+x,0)},
 parse(t){t=t.replace(/^\ufeff/,"").replace(/\r\n?/g,"\n");let c=[];
  if(/<sync\s/i.test(t)){const by={};for(const m of t.matchAll(/<sync\s+start\s*=\s*["']?(-?\d+)[^>]*>([\s\S]*?)(?=<sync\s|<\/body|$)/gi)){const parts=m[2].split(/(?=<p[\s>])/i).filter(x=>/^<p/i.test(x)),use=parts.length?parts:[m[2]];for(const p of use){const k=(/^<p[^>]*class\s*=\s*["']?([\w-]+)/i.exec(p)||[,"-"])[1].toUpperCase();(by[k]=by[k]||[]).push([m[1]/1000,this.clean(p.replace(/\n/g," "))])}}
   const ks=Object.keys(by),l=by[ks.find(k=>/KR|KO/.test(k))||ks[0]]||[];l.sort((a,b)=>a[0]-b[0]).forEach(([s,x],i)=>{if(x)c.push({s,e:l[i+1]?l[i+1][0]:s+5,t:x})})}
  else if(/^\s*Dialogue:/m.test(t)){const f=(/\[Events\][\s\S]*?^Format:(.*)$/mi.exec(t)||[,"Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text"])[1].split(",").map(x=>x.trim().toLowerCase());for(const m of t.matchAll(/^\s*Dialogue:(.*)$/gm)){const p=m[1].split(","),g=n=>p[f.indexOf(n)],x=p.slice(f.indexOf("text")).join(",");if(/\\p[1-9]/.test(x))continue;c.push({s:this.time(g("start")),e:this.time(g("end")),t:this.clean(x.replace(/\{[^}]*\}/g,"").replace(/\\n/gi,"\n").replace(/\\h/g," "))})}}
  else for(const b of t.split(/\n\s*\n/)){const m=/((?:\d+:)?\d+:\d+[.,]\d+)\s*-->\s*((?:\d+:)?\d+:\d+[.,]\d+)[^\n]*\n?([\s\S]*)/.exec(b);if(m)c.push({s:this.time(m[1]),e:this.time(m[2]),t:this.clean(m[3])})}
  return c.filter(x=>x.t&&x.e>x.s&&isFinite(x.s)).sort((a,b)=>a.s-b.s)},
 async read(f){if(f.size>2e7)throw new Error("큼");const c=this.parse(this.text(await f.arrayBuffer()));if(!c.length)throw new Error("없음");return{name:f.name.normalize("NFC"),cues:c}},
 async load(id){this.cues=[];this.name="";this.draw("");try{const s=await DB.get("s",id);if(s&&Play.v&&Play.v.id===id){this.cues=s.cues;this.name=s.name}}catch(e){}},
 at(t){let lo=0,hi=this.cues.length;while(lo<hi){const m=lo+hi>>1;this.cues[m].s<=t?lo=m+1:hi=m}const o=[];for(let i=Math.max(0,lo-8);i<lo;i++)if(this.cues[i].e>t)o.push(this.cues[i].t);return o.join("\n")},
 tick(){if(!Play.v)return;this.draw(S.subOn&&this.cues.length?this.at(Play.m.currentTime-(Play.v.sd||0)/1000):"")},
 draw(s){if(s===this.shown)return;this.shown=s;const e=$("#sub");e.innerHTML=s?`<span>${esc(s).replace(/\n/g,"<br>")}</span>`:""},
 style(){const e=$("#sub").style;e.setProperty("--fs",S.subSize/100);e.bottom=S.subPos+"%";e.color={white:"#fff",yellow:"#ffe04a",green:"#8dff9a"}[S.subCol];e.fontWeight=S.subBold?800:600;$("#sub").className=S.subBg}};
setInterval(()=>Sub.tick(),100);
