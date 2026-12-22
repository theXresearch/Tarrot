"use strict";
/* One-handed gestures. Down closes a sheet, the player or full screen. Left and right move between screens, go back, or change the song.
   Everything also has a button, so gestures can be switched off in Settings. */
const Gest={on:kv.get("gest",true),at:0,
 // Follows the finger along one axis. o: {ok(e)→mode or null, move(mode,d), end(mode,d,fast)}
 bind(el,o){let s=null;el.addEventListener("touchstart",e=>{s=null;if(!Gest.on||e.touches.length>1)return;const m=o.ok(e);if(m)s={x:e.touches[0].clientX,y:e.touches[0].clientY,t:Date.now(),m,ax:null}},{passive:true});
  el.addEventListener("touchmove",e=>{if(!s)return;const t=e.touches[0],dx=t.clientX-s.x,dy=t.clientY-s.y;if(!s.ax){if(Math.hypot(dx,dy)<10)return;s.ax=Math.abs(dx)>Math.abs(dy)*1.3?"x":"y";if(!s.m[s.ax]||s.ax==="y"&&(s.m.y==="down"?dy<0:s.m.y==="up"?dy>0:false)){s=null;return}if(lp){clearTimeout(lp.t);lp=null}}if(e.cancelable)e.preventDefault();s.d=s.ax==="x"?dx:dy;o.move(s.ax,s.d)},{passive:false});
  const end=c=>()=>{if(!s||!s.ax){s=null;return}Gest.at=Date.now();const v=Math.abs(s.d)/Math.max(1,Date.now()-s.t);o.end(s.ax,c?0:s.d,!c&&v>.5&&Math.abs(s.d)>30);s=null};el.addEventListener("touchend",end(false));el.addEventListener("touchcancel",end(true))},
 slide(el,css,done){if(matchMedia("(prefers-reduced-motion:reduce)").matches){el.style.transform="";el.style.transition="";done&&done();return}el.style.transition="transform .2s cubic-bezier(.2,.8,.2,1)";el.style.transform=css;setTimeout(()=>{done&&done();el.style.transition="";el.style.transform=""},200)}};
addEventListener("click",e=>{if(Date.now()-Gest.at<350){e.stopPropagation();e.preventDefault()}},true);
const noX=e=>e.target.closest("input,select,textarea,canvas,.strip,.shelf,.x,.eq,.dock,video");
/* Sheets */
{const b=$("#sh>div");Gest.bind(b,{ok:e=>e.target.closest("input[type=range],select,textarea,.eq,.lpv")||b.scrollTop>0?null:{y:"down"},move:(a,d)=>{b.style.transition="none";b.style.transform=`translateY(${Math.max(0,d)}px)`},end:(a,d,f)=>{if(d>110||f&&d>0)Gest.slide(b,"translateY(100%)",shut);else Gest.slide(b,"translateY(0)")}})}
/* Player */
{const n=$("#np"),st=$("#stage"),turned=()=>full()&&vd.videoWidth>vd.videoHeight&&innerWidth<innerHeight;
 Gest.bind(n,{ok:e=>{if(e.target.closest("input,.ft"))return null;if(full())return turned()?{x:1}:{y:"down"};const ly=e.target.closest("#lyr:not([hidden])");return{x:!!e.target.closest("#stage,.ti"),y:ly&&ly.scrollTop>0?null:"down"}},
  move:(a,d)=>{if(full())return;if(a==="y"){n.style.transition="none";n.style.transform=`translateY(${Math.max(0,d)}px)`}else{st.style.transition="none";st.style.transform=`translateX(${d*.6}px)`}},
  end:(a,d,f)=>{if(full()){if(turned()?d<-80||f&&d<0:d>80||f&&d>0)vFull(false);return}if(a==="y"){n.style.transition="";n.style.transform="";if(d>120||f&&d>0)closeNP();return}if(Math.abs(d)>90||f&&d)Gest.slide(st,`translateX(${d<0?-100:100}%)`,()=>swipeSong(d));else Gest.slide(st,"translateX(0)")}})}
// A swipe always changes the song. The previous button would go back to the start first
function swipeSong(d){if(d<0)return go(1);const j=peek(-1);if(j>=0)jump(j,true)}
/* Mini player */
{const m=$("#mini");Gest.bind(m,{ok:()=>({x:1,y:"up"}),move:(a,d)=>{const o=$(".open",m);o.style.transition="none";o.style.transform=a==="x"?`translateX(${d*.6}px)`:`translateY(${Math.max(-12,d*.2)}px)`},end:(a,d,f)=>{const o=$(".open",m);if(a==="y"){Gest.slide(o,"none");if(d<-40||f&&d<0)openNP();return}if(Math.abs(d)>70||f&&d)Gest.slide(o,`translateX(${d<0?-60:60}%)`,()=>swipeSong(d));else Gest.slide(o,"none")}})}
/* Screens: right goes back inside a list, otherwise left and right move to the neighboring screen */
function neighbor(d){const has=k=>k==="videos"?lib().some(isV):k==="albums"?lib().some(t=>t.album):true,o=["home","songs","videos","albums","artists","lists","folders","radio"].filter(k=>k===tab||has(k));return o[o.indexOf(tab)+d]}
{const m=$("#m"),h={ok:e=>noX(e)?null:{x:1},move:(a,d)=>{const can=sub?d>0:neighbor(d<0?1:-1);m.style.transition="none";m.style.transform=`translateX(${can?d*.5:d*.12}px)`},
  end:(a,d,f)=>{const go_=Math.abs(d)>80||f&&d;if(go_&&sub&&d>0)return Gest.slide(m,"translateX(60%)",back);const n=!sub&&go_&&neighbor(d<0?1:-1);if(!n)return Gest.slide(m,"translateX(0)");Gest.slide(m,`translateX(${d<0?-60:60}%)`,()=>toTab(n))}};Gest.bind(m,h)}
