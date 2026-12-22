"use strict";
const GEN={"블루스": "Blues", "클래식": "Classical", "포크·컨트리": "Country", "디스코·댄스": "Dance", "힙합": "Hip-Hop", "재즈": "Jazz", "메탈": "Metal", "팝": "Pop", "레게": "Reggae", "록": "Rock"}; // genre names stored before 3.0
/* ---------- 시작 ---------- */
(async()=>{const ios=/iPhone|iPad|iPod/.test(navigator.userAgent),app=navigator.standalone||matchMedia("(display-mode:standalone)").matches;
 try{await DB.open();for(const t of await all("tracks")){if(t.ai&&t.ai.g)t.ai.g=GEN[t.ai.g]||t.ai.g;if(!t.trash)T.set(t.id,t);else Tr.set(t.id,t)}for(const t of[...Tr.values()])if(t.trash<Date.now()-30*864e5)purge(t);lists=(await all("lists")).sort((a,b)=>a.at-b.at)}catch(e){$("#m").innerHTML=`<div class="empty"><b>${L("Can't Open Storage")}</b>${L("X Music doesn't work in Safari Private Browsing.")}</div>`;return}
 $("#fbak").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f){shut();restore(f)}};aiRecover();head().catch(()=>{});if(!T.size)tab="songs";const boots=kv.get("boots",0),safe=boots>=2;kv.set("boots",boots+1);setTimeout(()=>kv.set("boots",0),25e3);if(safe){log("Started in safe mode");toast(L("Opened in safe mode"))}
 render();const s=kv.get("q",null);if(!safe&&s&&s.q){const id=s.q[s.i];P.q=s.q.filter(i=>T.has(i));base=[...P.q];P.i=P.q.indexOf(id);if(P.i>=0){curId=id;lazy=true;resume=kv.get("pos",0);meta();paint();setTimeout(()=>{if(lazy&&!running&&!Files.isOld(id))jump(P.i,false,resume)},2500)}}
 await Files.scan([...T.keys(),...Tr.keys()]);if(!safe)setTimeout(async()=>{await Files.convert();scanInfo()},6000);
 if(ios&&!app){const d=sheet(`<h3>${L("Add to Home Screen First")}</h3><p>${L("Safari and the Home Screen app keep separate storage. Import your music in the Home Screen app.")}</p><ol><li>${L("Tap Share in Safari")}</li><li>${L("Tap Add to Home Screen")}</li><li>${L("Open X Music from the Home Screen")}</li></ol><button class="btn">${L("OK")}</button>`);$(".btn",d).onclick=shut}
 if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{})})();
document.addEventListener("visibilitychange",()=>{if(document.hidden){kv.set("boots",0);if(!au.paused)log("Screen off");return}paint();tick();if(broken&&want&&curId){broken=false;log("Screen on, resuming");jump(P.i,true,holding?0:last)}});
// iOS가 상태 막대 높이만큼 화면을 짧게 잡으면 아래 여백이 두 번 들어가므로 하나를 뺀다
function fit(){const z=screen.width/innerWidth,gap=screen.height/z-innerHeight;document.documentElement.style.setProperty("--sb",navigator.standalone&&gap>20&&gap<110?"0px":"env(safe-area-inset-bottom)")}addEventListener("resize",fit);fit();
if("serviceWorker"in navigator&&navigator.serviceWorker.controller)navigator.serviceWorker.addEventListener("controllerchange",()=>{if(au.paused&&!importing)location.reload();else toast(L("Update ready. Close and reopen the app."))});
