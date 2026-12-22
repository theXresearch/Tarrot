"use strict";
const VER="3.0";
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const I={note:'<svg viewBox="0 0 24 24"><path d="M9 4v10.6A3.5 3.5 0 1 0 11 18V8h7V4z"/></svg>',play:'<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg>',next:'<svg viewBox="0 0 24 24"><path d="M4 5v14l10-7zm11 0h3v14h-3z"/></svg>',prev:'<svg viewBox="0 0 24 24"><path d="M20 5v14l-10-7zM6 5h3v14H6z"/></svg>',
shuffle:'<svg viewBox="0 0 24 24"><path d="M16 3l5 4-5 4V8h-2.5l-7 10H3v-2h2.500l7-10H16zM3 6h3.500l2.200 3.100-1.200 1.800L5.500 8H3zm9.500 8.900 1.100 1.100H16v-3l5 4-5 4v-3h-3.400l-1.500-1.500z"/></svg>',rep:'<svg viewBox="0 0 24 24"><path d="M7 7h9v3l5-4-5-4v3H5v7h2zm10 10H8v-3l-5 4 5 4v-3h11v-7h-2z"/></svg>',rep1:'<svg viewBox="0 0 24 24"><path d="M7 7h9v3l5-4-5-4v3H5v7h2zm10 10H8v-3l-5 4 5 4v-3h11v-7h-2zM11 9h2v6h-1.600v-4.300H10V9.500z"/></svg>',
heart:'<svg viewBox="0 0 24 24"><path d="M12 21 3.600 12.600a5.300 5.300 0 0 1 7.500-7.500l.9.9.9-.9a5.300 5.300 0 0 1 7.500 7.500zm0-2.800 7-7a3.300 3.300 0 0 0-4.700-4.700L12 8.800 9.700 6.500A3.300 3.300 0 0 0 5 11.200z"/></svg>',heartOn:'<svg viewBox="0 0 24 24"><path d="M12 21 3.600 12.600a5.300 5.300 0 0 1 7.500-7.500l.9.9.9-.9a5.300 5.300 0 0 1 7.500 7.500z"/></svg>',more:'<svg viewBox="0 0 24 24"><path d="M5 10h4v4H5zm5 0h4v4h-4zm5 0h4v4h-4z"/></svg>',
disc:'<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>',man:'<svg viewBox="0 0 24 24"><path d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 20c0-4 4-6 8-6s8 2 8 6z"/></svg>',dir:'<svg viewBox="0 0 24 24"><path d="M3 5h7l2 2h9v12H3z"/></svg>',home:'<svg viewBox="0 0 24 24"><path d="M12 3.500 3 11h2.500v9h5v-6h3v6h5v-9H21z"/></svg>',list:'<svg viewBox="0 0 24 24"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h10v2H4z"/></svg>'};
/* ---------- 공통 ---------- */
const fmt=s=>{s=Math.max(0,Math.floor(s||0));const h=s/3600|0,m=(s%3600)/60|0;return(h?h+":"+String(m).padStart(2,"0"):m)+":"+String(s%60).padStart(2,"0")};
const mb=n=>n>1e9?(n/1e9).toFixed(1)+" GB":Math.round(n/1e6)+" MB";
const cmp=new Intl.Collator([lang,"en","ko"],{numeric:true,sensitivity:"base"}).compare;
let tt,undoTill=0;function toast(s){if(Date.now()<undoTill&&!$("#toast").hidden)return; // never hide a visible Undo
 const e=$("#toast");e.textContent=s;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,3000)}
function sheet(html){$("#sh>div").innerHTML=html;$("#sh>div").scrollTop=0;$("#sh").hidden=false;return $("#sh>div")}
const shut=()=>{$("#sh").hidden=true};$("#sh").onclick=e=>{if(e.target.id==="sh")shut()};
function ask(title,val,cb){const d=sheet(`<h3>${esc(title)}</h3><input type="text" value="${esc(val)}"><button class="btn p">${L("Save")}</button><button class="btn">${L("Cancel")}</button>`);const i=$("input",d);i.focus();const b=$$(".btn",d);b[0].onclick=()=>{const v=i.value.trim();if(v){shut();cb(v)}};b[1].onclick=shut}
function sure(title,msg,yes,cb){const d=sheet(`<h3>${esc(title)}</h3><p>${esc(msg)}</p><button class="btn d">${esc(yes)}</button><button class="btn">${L("Cancel")}</button>`);const b=$$(".btn",d);b[0].onclick=()=>{shut();cb()};b[1].onclick=shut}
const artC=new Map();async function art(k){if(!k)return"";if(artC.has(k))return artC.get(k);const v=await get("art",k).catch(()=>"")||"";if(artC.size>300)artC.delete(artC.keys().next().value);artC.set(k,v);return v}
const artIO=new IntersectionObserver(es=>es.forEach(async e=>{if(!e.isIntersecting)return;artIO.unobserve(e.target);paintArt(e.target,e.target.dataset.k)}),{rootMargin:"300px"});
async function paintArt(el,k,ic=I.note){el.dataset.k=k||"";const v=await art(k);if(el.dataset.k!==(k||""))return;el.style.backgroundImage=v?`url("${v}")`:"";if(v)el.innerHTML="";else if(!el.firstElementChild)el.innerHTML=ic}
