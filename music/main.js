"use strict";
/* ---------- 시작 ---------- */
(async()=>{const ios=/iPhone|iPad|iPod/.test(navigator.userAgent),app=navigator.standalone||matchMedia("(display-mode:standalone)").matches;
 try{await DB.open();for(const t of await all("tracks")){if(!t.trash)T.set(t.id,t);else Tr.set(t.id,t)}for(const t of[...Tr.values()])if(t.trash<Date.now()-30*864e5)purge(t);lists=(await all("lists")).sort((a,b)=>a.at-b.at)}catch(e){$("#m").innerHTML=`<div class="empty"><b>저장소를 열 수 없습니다</b>Safari의 Private 모드에서는 쓸 수 없습니다.</div>`;return}
 $("#fbak").onchange=e=>{const f=e.target.files[0];e.target.value="";if(f){shut();restore(f)}};aiRecover();head().catch(()=>{});if(!T.size)tab="songs";const boots=kv.get("boots",0),safe=boots>=2;kv.set("boots",boots+1);setTimeout(()=>kv.set("boots",0),25e3);if(safe){log("안전 모드로 시작");toast("안전 모드로 열었습니다")}
 render();const s=kv.get("q",null);if(!safe&&s&&s.q){const id=s.q[s.i];P.q=s.q.filter(i=>T.has(i));base=[...P.q];P.i=P.q.indexOf(id);if(P.i>=0){curId=id;lazy=true;resume=kv.get("pos",0);meta();paint();setTimeout(()=>{if(lazy&&!running&&!Files.isOld(id))jump(P.i,false,resume)},2500)}}
 await Files.scan([...T.keys(),...Tr.keys()]);if(!safe)setTimeout(()=>Files.convert(),3000);
 if(ios&&!app){const d=sheet(`<h3>먼저 홈 화면에 추가하세요</h3><p>Safari와 홈 화면 앱은 저장 공간이 다릅니다. 음악은 꼭 홈 화면 앱에서 가져와야 합니다.</p><ol><li>Safari의 Share 버튼을 누릅니다</li><li>Add to Home Screen을 누릅니다</li><li>홈 화면의 X Music을 엽니다</li></ol><button class="btn">알겠습니다</button>`);$(".btn",d).onclick=shut}
 if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{})})();
document.addEventListener("visibilitychange",()=>{if(document.hidden){kv.set("boots",0);if(!au.paused)log("화면 꺼짐");return}paint();tick();if(broken&&want&&curId){broken=false;log("화면을 켜서 다시 재생");jump(P.i,true,holding?0:last)}});
// iOS가 상태 막대 높이만큼 화면을 짧게 잡으면 아래 여백이 두 번 들어가므로 하나를 뺀다
function fit(){const z=screen.width/innerWidth,gap=screen.height/z-innerHeight;document.documentElement.style.setProperty("--sb",navigator.standalone&&gap>20&&gap<110?"0px":"env(safe-area-inset-bottom)")}addEventListener("resize",fit);fit();
if("serviceWorker"in navigator&&navigator.serviceWorker.controller)navigator.serviceWorker.addEventListener("controllerchange",()=>{if(au.paused&&!importing)location.reload();else toast("새 버전이 있습니다. 앱을 닫았다 다시 여세요")});
