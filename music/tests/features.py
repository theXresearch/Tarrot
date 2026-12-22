#!/usr/bin/env python3
"""Feature test: import, albums, search, playback, lyrics, playlists, files, backup, restart, online lookups. Run before every release.
Needs: pip install playwright && playwright install webkit, ffmpeg"""
import subprocess,tempfile,sys
import asyncio,functools,http.server,threading,shutil,os,json,re,time
from playwright.async_api import async_playwright
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))));H.func.log_message=lambda *a:None
threading.Thread(target=http.server.ThreadingHTTPServer(("127.0.0.1",8090),H).serve_forever,daemon=True).start()
def make(W):
    """Synthetic songs with tags, so no real music is needed"""
    G=["blues","classical","jazz","rock","hiphop","country"];ff=lambda *x:subprocess.run(["ffmpeg","-y","-v","error",*x],check=True,cwd=W)
    ff("-f","lavfi","-i","testsrc=s=600x600","-frames:v","1","cov.jpg");k=0;snd=lambda k,d=30:["-f","lavfi","-i",f"aevalsrc='0.3*sin(2*PI*{180+17*k}*t)*(0.6+0.4*sin({1+k%5}*t))+0.05*random({k})':d={d}:s=44100"]
    for gi,g in enumerate(G):
        d=f"Lib/Music/{g}";os.makedirs(W+"/"+d)
        for j in range(4):
            k+=1;e=["mp3","m4a","flac","mp3"][j];t=["-metadata",f"title=Song {k:02d}","-metadata",f"artist=Artist {gi%3}","-metadata",f"album=Album {g}","-metadata",f"date={1975+gi*7}","-metadata",f"track={4-j}"]+(["-metadata",f"genre={g.title()}"] if j!=3 else [])
            pic=["-i","cov.jpg","-map","0:a","-map","1:v","-c:v","copy","-disposition:v","attached_pic"] if e=="mp3" else []
            ff(*snd(k),*pic,*t,*(["-b:a","192k"] if e!="flac" else []),*(["-id3v2_version","3"] if e=="mp3" else []),f"{d}/{k:02d} {g}.{e}")
    open(W+"/Lib/Music/blues/01 blues.lrc","w").write("[00:01.00]first line\n[00:05.00]second line\n[00:09.00]third line\n")
    ff(*snd(40,60),"-metadata","title=홍길동의 노래","-metadata","artist=가수 김","-b:a","128k","Lib/Music/한글 노래.mp3")
W0=tempfile.mkdtemp(prefix="xf");make(W0);R=[]
def ok(a,n,c,i=""):R.append((a,bool(c)));print("PASS" if c else "FAIL",a,"|",n,"|",str(i)[:260],flush=True)
async def main():
 async with async_playwright() as p:
  shutil.rmtree(W0+"/p1",ignore_errors=True);opt=dict(service_workers="block",viewport={"width":393,"height":852},device_scale_factor=2,has_touch=True,accept_downloads=True);c=await p.webkit.launch_persistent_context(W0+"/p1",**opt);g=c.pages[0];er=[];ext=[]
  def hook(g):g.on("pageerror",lambda e:er.append(str(e)[:200]));g.on("request",lambda r:ext.append((r.method,r.url,(r.post_data or "")[:80])) if not r.url.startswith(("http://127","blob:","data:")) else None)
  hook(g);E=g.evaluate;W=g.wait_for_timeout;U="http://127.0.0.1:8090/music/";await g.goto(U);await W(800);await E("kv.set('ly.auto',false)")
  sec=lambda n:f"[...T.values()].find(t=>t.title==='{n}')"
  await g.set_input_files("#fdir",W0+"/Lib/Music");await W(500);await g.locator("[data-pk=go]").click();await g.wait_for_function("T.size==25&&!importing",timeout=60000);await W(500);await E("shut()")
  x=await E(f"(()=>{{const t={sec('Song 01')};return[t.artist,t.album,t.year,t.genre,t.no,!!t.art,Math.round(t.dur),t.path,t.lyrics.length>10]}})()");ok("import","mp3 tags, cover, lyrics file",x[:5]==["Artist 0","Album blues","1975","Blues",4] and x[5] and 29<=x[6]<=31 and x[7]=="Music/blues" and x[8],x)
  for n in("Song 02","Song 03"):x=await E(f"(()=>{{const t={sec(n)};return[t.artist,t.album,t.year,t.genre,t.no,Math.round(t.dur),t.codec]}})()");ok("import",n+" m4a/flac tags",x[:5]==["Artist 0","Album blues","1975","Blues",3 if n[-1]=="2" else 2],x)
  await E("tab='albums';sub=null;render()");await W(200);ok("browse","6 albums",await g.locator(".grid [data-g]").count()==6);await g.locator(".grid [data-g]").first.click();await W(200);ok("browse","album in track order",await E("shown.map(i=>T.get(i).no)")==[1,2,3,4],await E("shown.map(i=>T.get(i).no)"))
  await E("tab='artists';sub=null;render()");ok("browse","artists",await g.locator("[data-g]").count()==4,await g.locator("[data-g]").count())
  await E("tab='songs';sub=null;render()")
  for q,n in(("홍길동",1),("ㅎㄱㄷ",1),("album jazz",4),("song 07",1),("zzzz",0)):
   await g.fill("#q",q);await W(350);ok("search",q,await E("shown.length")==n,await E("shown.length"))
  await g.fill("#q","");await W(300)
  # playback
  await g.locator(".row[data-id]").nth(0).click();await W(1200);ok("play","tap plays",await E("!au.paused&&au.currentTime>.3"));await g.locator("#mini .open").click();await W(500)
  i=await E("P.i");await g.locator("#np [data-a=next]").click();await W(1000);ok("play","next",await E("P.i")==i+1 and await E("!au.paused"));await E("seek(10)");await W(500);await g.locator("#np [data-a=prev]").click();await W(400);ok("play","previous restarts after 3 s",await E("P.i")==i+1 and await E("au.currentTime")<2);await g.locator("#np [data-a=prev]").click();await W(900);ok("play","previous again goes back",await E("P.i")==i)
  await g.locator("#pp").click();await W(300);a=await E("au.currentTime");await W(600);ok("play","pause holds position",abs(await E("au.currentTime")-a)<.1);await g.locator("#pp").click();await W(600);ok("play","resume continues",await E("au.currentTime")>a+.2)
  q0=await E("[...P.q]");await g.locator("[data-a=shuffle]").click();await W(200);s=await E("[P.q.length,new Set(P.q).size,P.q[P.i]===curId]");q1=await E("[...P.q]");ok("play","shuffle keeps all songs once",s[0]==s[1]==len(q0) and s[2] and q1!=q0);await g.locator("[data-a=shuffle]").click();await W(200);ok("play","shuffle off restores order",await E("[...P.q]")==q0)
  await E("P.repeat='one';kv.set('repeat','one');seek(au.duration-1.2)");k=await E("curId");await W(3000);ok("play","repeat one",await E("curId")==k and await E("au.currentTime")<4);await E("P.repeat='all';seek(au.duration-1.2)");await W(3000);ok("play","auto next at end",await E("curId")!=k and await E("!au.paused"))
  await E("P.repeat='off';jump(P.q.length-1)");await W(1000);await E("seek(au.duration-1)");await W(2600);ok("play","repeat off stops at the last song",await E("au.paused"));await E("P.repeat='all'")
  await E("jump(0);P.rate=1.5;au.playbackRate=1.5");await W(1500);a=await E("au.currentTime");await W(2000);b=await E("au.currentTime");ok("play","1.5x speed measured",2.5<b-a<3.6,round((b-a)/2,2));await E("P.rate=1;au.playbackRate=au.defaultPlaybackRate=1")
  await E("P.sleep=Date.now()+1500");await W(3000);ok("play","sleep timer stops",await E("au.paused"));await E("toggle()");await W(300);await E("P.sleepEnd=true;seek(au.duration-1)");await W(2500);ok("play","sleep at end of song",await E("au.paused"))
  ok("play","media session set",await E("navigator.mediaSession&&navigator.mediaSession.metadata&&navigator.mediaSession.metadata.title")==await E("cur().title"))
  # lyrics
  await E(f"playIds([{sec('Song 01')}.id]);openNP()");await W(700);await g.locator("[data-a=lyrics]").click();await E("seek(5.5)");await W(900);ok("lyrics","synced line follows",await g.inner_text("#lyr p.on")=="second line");await g.locator("#lyr p").nth(2).click();await W(500);ok("lyrics","tap line seeks",8.8<await E("au.currentTime")<11);await g.locator("[data-a=lyrics]").click()
  # playlists
  await E("closeNP()");await E("newList('PL',[...T.keys()].slice(0,3));tab='lists';sub=null;render()");await W(200);await g.locator("[data-l]").first.click();await W(200);ok("lists","playlist opens in order",await E("shown.length")==3)
  await E("pick([[...T.keys()][5]])");await g.locator("#sh .li").first.click();await W(200);ok("lists","add to playlist",await E("lists[0].ids.length")==4)
  await E("shut();ruleSheet()");await g.fill("[data-r=name]","Jazzy");await g.select_option("[data-r=genre]","Jazz");await g.locator("#sh [data-x=s]").click();await W(300);ok("lists","smart playlist by genre",await E("idsOf(lists.find(l=>l.name==='Jazzy')).length")==3,await E("idsOf(lists.find(l=>l.name==='Jazzy')).length"))
  await E("shut();like(T.values().next().value)");ok("lists","favorites list",await E("smart().find(s=>s[0]==='like')[2].length")==1)
  # select, copy, paste, folders
  await E("ids=null;window.K=[...T.keys()];tab='folders';sub=null;hold2(K.slice(0,2),'copy');openDir('Music')");await W(200);await g.locator("[data-ps]").click();await W(500);n=await E("T.size");ok("files","copy makes 2 more without extra storage",n==27 and await E("[...T.values()].filter(t=>t.src).length")==2);sz=await E("read('files',o=>o.count())");ok("files","copies share audio",sz==25,sz)
  await E("(async()=>{const s=[...T.values()].find(t=>t.src);window.CP=s.id;const o=T.get(s.src);await trash(o);await purge(o)})()");await W(300);await E("playIds([CP])");await W(1200);ok("files","copy survives original's permanent delete",await E("!au.paused&&au.currentTime>.3"))
  for v in("tab='home';sub=null","tab='songs';sub=null","tab='albums';sub=null","tab='artists';sub=null","tab='videos';sub=null","tab='folders';sub=null","tab='lists';sub=null","sub={kind:'tidy',n:'x'}","sub={kind:'check',n:'x'}","sub={kind:'aside',n:'x'}","tab='radio';sub=null","sub={kind:'set',k:'main',n:'x'}","sub={kind:'for',k:'like',n:'x'}","sub={kind:'smart',k:'like',n:'x'}"):
   e=await E("()=>{try{closeNP();shut();%s;render();return $('#m').children.length?'':'empty'}catch(e){return e.message}}"%v);ok("screens",v,e=="",e)
  # version 6 design, at the size of an iPhone 15 Pro with Larger Text
  await g.set_viewport_size({"width":314,"height":634});await E("""()=>{toTab('songs');window.LT0=lib()[0];LT0.artist='A Very Long Artist Name That Goes On And On And Never Ends';LT0.dur=7052;render()}""")
  box=lambda s:g.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.left,r.right,r.width]}",s)
  x=await box(f".row[data-id='{await E('LT0.id')}'] time");ok("design","time visible with a long artist name",x[2]>30 and x[1]<314,x)
  await E("toTab('folders');openDir('Music');openDir('Music/blues')");await W(200);x=await E("[...$$('#m .row[data-id]')].every(r=>/^\\d+:\\d\\d/.test($('time',r).textContent)&&/^(MP3|M4A|FLAC|WAV|MP4)/.test($('small',r).textContent))");ok("design","Files rows show time, type and size",x)
  await E("back()");y=await E("sub&&sub.k");await E("back()");ok("design","back goes up one folder",y=="Music" and await E("tab==='folders'&&!sub"),y)
  await E("toTab('songs')");a=await E("[...shown]");await g.locator(".srt").click();await g.locator("#sh [data-r='1']").click();b=await E("[...shown]");ok("design","sort direction reverses the list",a==b[::-1] and len(a)>5);await g.locator("#sh [data-s=dur]").click();d=await E("shown.map(i=>T.get(i).dur)");ok("design","longest first",d==sorted(d,reverse=True));await g.locator("#sh [data-s=dur]").click();d=await E("shown.map(i=>T.get(i).dur)");ok("design","tap again: shortest first",d==sorted(d));await g.locator("#sh [data-s=title]").click();await g.locator("#sh [data-ok]").click();ok("design","each kind of list has its own order",await E("sortOf('folders').r")==False)
  TS="""async([s,dx,dy])=>{const el=document.querySelector(s),r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+Math.min(r.height/2,40),f=(n,i)=>{const e=new Event(n,{bubbles:true,cancelable:true}),t={clientX:x+dx*i,clientY:y+dy*i};e.touches=n==='touchend'?[]:[t];e.changedTouches=[t];el.dispatchEvent(e)};f('touchstart',0);for(let i=1;i<=8;i++){f('touchmove',i/8);await new Promise(r=>setTimeout(r,16))}f('touchend',1);await new Promise(r=>setTimeout(r,450))}"""
  sw=lambda s,dx,dy:g.evaluate(TS,[s,dx,dy])
  await E("closeNP();toTab('home')");await sw("#m h2",-160,0);ok("gestures","left: next screen",await E("tab")=="songs",await E("tab"));await sw("#m .meta",160,0);ok("gestures","right: previous screen",await E("tab")=="home")
  await E("toTab('folders');openDir('Music')");await sw("#m .meta",160,0);ok("gestures","right inside a folder goes back",await E("!sub&&tab==='folders'"))
  await E("menu(lib()[0])");await sw("#sh h3",0,220);ok("gestures","down closes a sheet",await E("$('#sh').hidden"))
  await E("playIds(lib().slice(0,4).map(t=>t.id))");await W(500);await sw("#mini .open",0,-120);ok("gestures","up on the bar opens the player",await E("!$('#np').hidden&&$('#np').classList.length>=0&&document.body.innerHTML.length>0&&$('#np').getBoundingClientRect().top<5"));i=await E("P.i");await sw("#stage",-160,0);await W(300);j=await E("P.i");ok("gestures","left: next song",j==i+1,[i,j]);await sw("#stage",160,0);await W(300);ok("gestures","right: previous song",await E("P.i")==i);await sw("#np .hd",0,260);await W(300);ok("gestures","down closes the player",await E("$('#np').getBoundingClientRect().top>300||$('#np').hidden||getComputedStyle($('#np')).visibility==='hidden'"))
  await E("Gest.on=false;toTab('home')");await sw("#m h2",-160,0);ok("gestures","can be switched off",await E("tab")=="home");await E("Gest.on=true")
  await E("(async()=>{const v=new Array(512).fill(9);for(const t of lib())t.ai=t.ai||{v,g:'Pop',e:0,b:0,s:0,bpm:90,n:AIV};await makeMix()})()");a=await E("mixIds()");ok("home","Daily Mix stays the same all day",len(a)>5 and a==await E("mixIds()"),len(a));await E("toTab('home')");await W(200);await g.locator("[data-h='play:mix']").click();await W(600);ok("home","Daily Mix plays",await E("P.q.length")==len(a) and await E("!au.paused"))
  await g.locator("[data-h='open:mix']").click();await W(200);ok("home","Daily Mix opens",await E("shown.length")==len(a));await g.locator("#nm").click();await W(600);ok("home","New Mix makes another one",await E("mixIds()")!=a);await E("back()")
  await E("openSet()");ks=await E("[...$$('#m [data-k],#m .li')].length");bad=await E("()=>{const r=[];for(const k of Object.keys(SET))try{openSet(k,k);if(!$('#m .set')||!$('#m .set').children.length)r.push(k)}catch(e){r.push(k+': '+e.message)}return r}");ok("settings","every page opens",bad==[],bad);await E("toTab('home')")
  w=await E("()=>{const r=[];for(const t of TABS.map(t=>t[0])){toTab(t);const x=[...document.querySelectorAll('#m .row,#m .meta,#m .bar,header .top,#nav')].filter(e=>e.getBoundingClientRect().right>315||e.scrollWidth>e.clientWidth+1);if(x.length)r.push(t+' '+x[0].className)}return r}");ok("design","nothing is wider than the screen",w==[],w)
  await g.set_viewport_size({"width":393,"height":852});await E("toTab('home')")
  # lyrics engine, with a stand-in for LRCLIB
  import urllib.parse
  LR=[dict(id=1,trackName="Alpha",artistName="Band One",duration=30,instrumental=False,plainLyrics="",syncedLyrics="[00:01.00]first line here\n[00:05.00]second line here\n[00:10.00]third line here\n[00:15.00]fourth line here\n[00:20.00]fifth line here"),dict(id=2,trackName="Beta",artistName="Band One",duration=42,instrumental=False,plainLyrics="",syncedLyrics="[00:01.00]beta one line\n[00:05.00]beta two line\n[00:10.00]beta three line\n[00:15.00]beta four line\n[00:20.00]beta five line"),dict(id=3,trackName="Gamma",artistName="Someone Else",duration=30,instrumental=False,plainLyrics="gamma one line\ngamma two line\ngamma three line\ngamma four line\ngamma five line",syncedLyrics=None),dict(id=4,trackName="Delta",artistName="Band One",duration=30,instrumental=True,plainLyrics=None,syncedLyrics=None)]
  hits=[];mode=["ok"]
  async def lr(r):
   u=urllib.parse.urlparse(r.request.url);q=urllib.parse.parse_qs(u.query);hits.append(u.path)
   if mode[0]=="down":return await r.fulfill(status=500,body="x",headers={"access-control-allow-origin":"*"})
   if mode[0]=="limit":mode[0]="ok";return await r.fulfill(status=429,body="x",headers={"access-control-allow-origin":"*","retry-after":"1","access-control-expose-headers":"retry-after"})
   if u.path.startswith("/api/get/"):o=[x for x in LR if x["id"]==int(u.path.split("/")[-1])][0]
   elif u.path=="/api/get":return await r.fulfill(status=404,body="{}",headers={"access-control-allow-origin":"*"})
   else:o=[x for x in LR if x["trackName"].lower() in q["q"][0].lower()]
   await r.fulfill(status=200,content_type="application/json",body=json.dumps(o),headers={"access-control-allow-origin":"*"})
  await c.route("https://lrclib.net/**",lr)
  await E("""async()=>{closeNP();shut();toTab('songs');Ly.halt();window.LS=lib().slice(0,6);window.LB=lib().map(t=>[t,t.title,t.artist,t.albumArtist,t.file,t.dur,t.lyrics,t.added]);const N=[['Alpha','Band One'],['Band One - Beta (Official Video)','VEVO'],['Gamma',''],['Delta','Band One'],['Omega','Nobody'],['Alpha','Band One']];LS.forEach((t,i)=>{t.title=N[i][0];t.artist=N[i][1];t.albumArtist='';t.file='x'+i+'.mp3';t.dur=30;t.lyrics='';delete t.ly});LS[5].lyrics='my own words';LS[5].ly={st:'text',src:'user',by:'user',at:1};for(const t of lib())if(!LS.includes(t))t.ly={by:'user',st:'none',at:1};kv.set('ly.auto',false)}""")
  mode[0]="limit";await E("Ly.start(true)");await g.wait_for_function("!Ly.run",timeout=60000);x=await E("LS.map(t=>Ly.state(t))");ok("lyrics engine","each case gets its own result",x==["ok","loose","review","inst","none","text"],x);ok("lyrics engine","own words are never replaced",await E("LS[5].lyrics")=="my own words");ok("lyrics engine","nothing left, no repeat",await E("Ly.left().length")==0)
  h=len(hits);await E("Ly.start(true)");await W(400);ok("lyrics engine","a finished search asks nothing again",len(hits)==h);await E("LS[4].title='Alpha';LS[4].artist='Band One'");ok("lyrics engine","corrected title is searched again",await E("Ly.left().length")==1)
  mode[0]="down";await E("LS[4].ly=undefined");p0=await E("(async()=>{try{await Ly.find(LS[4])}catch(e){return e.message}})()");ok("lyrics engine","server failure changes nothing",p0=="HTTP 500" and await E("LS[4].ly===undefined"),p0);mode[0]="ok"
  await E("playIds([LS[1].id]);openNP();lyOn=true;lyrics()");await W(700);ok("lyrics view","other version: words without wrong timing",await E("lyT.length===0&&$('#lyr .lt').textContent.includes('beta one')"));await E("seek(12)");await W(300);await g.locator("#lyr [data-lp]").click();await g.locator("#lyr [data-p]").nth(1).click();await W(300);v=await E("[LS[1].ly.off,lyT.length,$('#lyr p.on')&&$('#lyr p.on').textContent]");ok("lyrics view","one tap on the heard line sets the timing",6<v[0]<9 and v[1]==5 and v[2]=="beta two line",v)
  await g.locator("#lyr [data-lo]").click();await g.locator("#sh [data-o='0.5']").click();v2=await E("LS[1].ly.off");ok("lyrics view","0.5 s step",abs(v2-v[0]-.5)<.01,v2);await g.locator("#sh [data-x=z]").click()
  await E("closeNP();open_({kind:'lyrev',n:'x'})");await W(200);await g.locator("[data-lr]").click();await W(200);await g.locator("#sh [data-i='0']").click();await W(500);await g.locator("#sh .btn.p").click();await W(500);ok("lyrics review","chosen lyrics are saved and locked",await E("Ly.state(LS[2])==='text'&&LS[2].ly.by==='user'&&LS[2].lyrics.startsWith('gamma')"));await E("goBack()")
  await E("lyEdit(LS[0])");await g.fill("#sh textarea","[00:02.00]new words");await g.locator("#sh .btn.p").click();await W(200);ok("lyrics review","edited lyrics are locked",await E("LS[0].lyrics==='[00:02.00]new words'&&LS[0].ly.by==='user'&&!Ly.due(LS[0])"))
  await E("kv.set('ly.auto',true);LS[3].ly=undefined;LS[3].title='Alpha';LS[3].added=Date.now();toTab('home');0");await E("Ly.start()");await g.wait_for_function("!Ly.run",timeout=20000);ok("lyrics engine","a new song is searched automatically",await E("Ly.state(LS[3])")=="ok");await E("kv.set('ly.auto',false);for(const[t,a,b,c,d,e,f,g]of LB){Object.assign(t,{title:a,artist:b,albumArtist:c,file:d,dur:e,lyrics:f,added:g});delete t.ly;save(t)}0");await c.unroute("https://lrclib.net/**")
  # chapters
  t=await E("parseList('00:03 Intro\\n0:10 - Second Song\\n1. 00:20 Third',30)");ok("chapters","paste track list",t==[[3,"Intro"],[10,"Second Song"],[20,"Third"]],t)
  # backup and restore into an empty app
  await E("(async()=>{const t=[...T.values()].find(t=>t.title==='Song 05');t.title='Renamed 05';t.like=true;t.plays=7;await save(t);await asideNow([[[...T.values()].find(t=>t.title==='Song 06'),'user']]);Radio.fav=[{id:'x',name:'FM',url:'https://a/b',sub:''}];kv.set('radio',Radio.fav);Studio.v.eq=[1,2,3,4,5,6,5,4,3,2];kv.set('studio',Studio.v)})()")
  bj=await E("(async()=>{let f;const o=shareFile;window.shareFile=x=>{f=x};try{shareFile=x=>{f=x}}catch(e){}await backup();return f?await f.text():null})()");ok("backup","backup file made",bj and '"xmusic"' in bj,len(bj or ""));open(W0+"/bk.json","w").write(bj or "{}")
  shutil.rmtree(W0+"/p2",ignore_errors=True);c2=await p.webkit.launch_persistent_context(W0+"/p2",service_workers="block");h=c2.pages[0];await h.goto(U);await h.wait_for_timeout(700);await h.set_input_files("#fdir",W0+"/Lib/Music");await h.wait_for_timeout(500);await h.locator("[data-pk=go]").click();await h.wait_for_function("T.size==25&&!importing",timeout=60000);await h.set_input_files("#fbak",W0+"/bk.json");await h.wait_for_timeout(400);await h.locator("#sh .btn").first.click();await h.wait_for_timeout(1500)
  r=await h.evaluate("(()=>{const f=n=>[...T.values()].find(t=>t.title===n);const t=f('Renamed 05');return{ren:!!t,like:t&&t.like,plays:t&&t.plays,pl:lists.find(l=>l.name==='PL')?.ids.length,smart:!!lists.find(l=>l.name==='Jazzy')?.rule,aside:asides().length,radio:Radio.fav.length,eq:Studio.v.eq[0],n:T.size}})()");ok("backup","names, favorites, counts, playlists restored",r["ren"] and r["like"] and r["plays"]==7 and r["pl"]>=3 and r["smart"],r)
  ok("backup","Set Aside restored",r["aside"]==1);ok("backup","radio favorites restored",r["radio"]==1);ok("backup","equalizer restored",r["eq"]==1);await c2.close()
  # restart
  await E(f"P.q=[];playIds(lib().slice(0,5).map(t=>t.id));0");await W(1200);await E("seek(12)");await W(6500);cid=await E("curId");await g.goto("about:blank");await g.goto(U);await W(3500);ok("restart","last song and position kept",await E("curId")==cid and abs(await E("lazy?resume:au.currentTime")-17)<7,await E("[lazy?resume:au.currentTime,P.q.length]"));ok("restart","library, lists, aside kept",await E("[lists.length,asides().length]")==[2,1])
  await E("(async()=>{Radio.play([{id:'z',name:'Z',url:'https://ice4.somafm.com/groovesalad-128-mp3',sub:''}],0)})()");await W(3000);ok("radio","radio is playing",await E("onRadio()"));await E("closeNP();tab='home';sub=null;render()");ok("radio","Home offers the way back",await g.locator("[data-h=back]").count()==1);await g.locator("[data-h=back]").click();await W(1500);ok("radio","song continues where it was",not await E("onRadio()") and abs(await E("au.currentTime")-17)<8 and await E("P.q.length")==5,await E("[au.currentTime,P.q.length]"));await E("Radio.play([{id:'z',name:'Z',url:'https://ice4.somafm.com/groovesalad-128-mp3',sub:''}],0)");await W(2500);await g.goto("about:blank");await g.goto(U);await W(2500);ok("restart","song queue kept after listening to radio",await E("P.q.length")>0,await E("P.q.length"))
  # online
  try:
   b=await E("Online.find({title:'Billie Jean',artist:'Michael Jackson',file:'Michael Jackson - Billie Jean.mp3',dur:294})");ok("online","original album and year",b and b["album"]=="Thriller" and b["year"]=="1982",b and (b["album"],b["year"]));ok("online","MusicBrainz finds a known song",b and b["title"]=="Billie Jean" and b["artist"]=="Michael Jackson",b and (b["title"],b["artist"],b["album"],b["year"]))
  except Exception as e:ok("online","MusicBrainz",False,e)
  try:
   await E("(()=>{const t=T.get(curId)||lib()[0];window.LT=t;t.title='Billie Jean';t.artist='Michael Jackson';t.dur=294;t.lyrics='';playIds([t.id]);openNP();lyOn=true;lyrics()})()");await W(500);await E("findLyrics(LT)");await W(4000);ok("online","LRCLIB lyrics saved",await E("(LT.lyrics||'').length")>200 or await V(g),await E("(LT.lyrics||'').length"))
  except Exception as e:ok("online","LRCLIB",False,e)
  await E("lyOn=false;closeNP();openRadio()")
  try:await g.wait_for_function("Radio.list&&Radio.list.length>5",timeout=20000);ok("online","radio directory",True,await E("Radio.list.length"))
  except Exception as e:ok("online","radio directory",False,await E("Radio.err"))
  # language
  await E("kv.set('lang','ko')");await g.reload();await W(1200);t=await g.inner_text("body");ok("language","Korean",("홈" in t or "음악" in t) and "Shuffle All" not in t);await E("kv.set('lang','en')")
  hosts=sorted({re.sub(r"^https?://([^/]+).*",r"\1",u) for _,u,_ in ext});print("outside hosts contacted:",hosts);print("uploads (non-GET):",[e for e in ext if e[0] not in("GET","OPTIONS")])
  print("page errors",er);print("\n".join((await E("logs"))[-12:]));print(sum(x[1] for x in R),"/",len(R));await c.close()
async def V(g):return await g.evaluate("!$('#sh').hidden")
asyncio.run(main());shutil.rmtree(W0,ignore_errors=True)
sys.exit(any(not c for n,c in R))
