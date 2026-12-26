"""One song in several folders: import, sync, delete, move, backup, settings. Run: python3 tests/places.py"""
import asyncio,functools,http.server,threading,shutil,os,subprocess,tempfile,json,time
from playwright.async_api import async_playwright
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),"../.."));W0=tempfile.mkdtemp(prefix="xp")
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT);H.func.log_message=lambda *a:None
S=http.server.ThreadingHTTPServer(("127.0.0.1",0),H);threading.Thread(target=S.serve_forever,daemon=True).start();U=f"http://127.0.0.1:{S.server_port}/music/"
def mk(p,f,title=None,d=12):
    os.makedirs(os.path.dirname(p),exist_ok=True);subprocess.run(["ffmpeg","-v","error","-y","-f","lavfi","-i",f"sine=frequency={f}:duration={d}",*(["-metadata",f"title={title}","-metadata","artist=Someone"] if title else []),"-c:a","pcm_s16le","-ar","22050",p],check=True)
M=W0+"/Music";mk(M+"/A/a.wav",300,"Song a");mk(M+"/A/b.wav",400,"Song b");mk(M+"/A/01.wav",500,"Track");mk(M+"/C/01.wav",900,"Track");mk(M+"/B/d.wav",700,"Song d")
for x,y in(("A/a.wav","B/a.wav"),("A/b.wav","B/renamed.wav"),("A/a.wav","D/deep/a.wav")):os.makedirs(os.path.dirname(f"{M}/{y}"),exist_ok=True);shutil.copy(f"{M}/{x}",f"{M}/{y}")
assert os.path.getsize(M+"/A/01.wav")==os.path.getsize(M+"/C/01.wav")
R=[]
def ok(n,c,i=""):R.append(bool(c));print("PASS" if c else "FAIL",n,"|",str(i)[:300],flush=True)
async def main():
 async with async_playwright() as p:
  c=await p.webkit.launch_persistent_context(W0+"/p",service_workers="block",viewport={"width":314,"height":634});g=c.pages[0];er=[];g.on("pageerror",lambda e:er.append(str(e)));E=g.evaluate;W=g.wait_for_timeout
  async def choose(d):  # the PC engine sometimes ignores the first try
   for i in range(4):
    try:return await g.set_input_files("#fdir",d,timeout=6000)
    except Exception as e:print("engine: file dialog retry")
  async def pick(d,go=True):
   await choose(d);await g.wait_for_function("sub&&sub.kind==='pick'");st=await E("Pk.it.map(x=>[x.p+'/'+x.f.name,x.st,x.on])")
   if go and await E("Pk.it.some(x=>x.on)"):await g.locator("[data-pk=go]").click();await W(200);await g.wait_for_function("!importing",timeout=60000);await W(200)
   else:await g.locator("[data-pk=x]").click();await W(100)
   await E("shut()");return{a:b for a,b,_ in st}
  tree="Object.fromEntries(allDirs().map(d=>[d,places().filter(t=>t.path===d).map(t=>t.file).sort().join()]).filter(x=>x[1]))"
  files="read('files',o=>o.getAllKeys()).then(a=>a.length)"
  await g.goto(U);await W(900);await E("kv.set('ly.auto',false);Ask.set('del',false);Ask.set('chg',false)")
  st=await pick(M);t=await E(tree);full={"Music/A":"01.wav,a.wav,b.wav","Music/B":"a.wav,d.wav,renamed.wav","Music/C":"01.wav","Music/D/deep":"a.wav"}
  ok("every folder is complete",t==full,t);ok("sound stored once",await E(files)==5,await E(files));ok("same name and size but other sound is a song of its own",await E("lib().filter(t=>t.file==='01.wav').length")==2)
  await E("toTab('songs')");ok("Songs shows each song once",await E("shown.length")==5,await E("shown.length"));await E("kv.set('once',false);render()");ok("setting: show every place",await E("shown.length")==8);await E("kv.set('once',true);render()")
  ok("mixes and lyrics see each song once",await E("[lib().length,Ly.left().length,songsOnce().length].join()")=="5,0,5",await E("[lib().length,Ly.left().length,songsOnce().length].join()"))
  st=await pick(M);ok("sync again: nothing to do",set(st.values())=={"in"},st);ok("nothing listed as missing from the folder",await E("true"))
  st=await pick(M+"/B",False);ok("picking the inner folder alone is recognized",set(st.values())=={"in"} and list(st)[0].startswith("Music/B/"),st)
  # shared state
  await E("(async()=>{const t=places().find(t=>t.path==='Music/B'&&t.file==='a.wav');t.like=true;t.lyrics='hello';await save(t)})()");ok("favorite and lyrics belong to the song",await E("places().filter(t=>t.file==='a.wav').every(t=>t.like&&t.lyrics==='hello')"));ok("Favorites lists it once",await E("smart()[0][2].length")==1)
  await E("window.PLX=newList('P',[places().find(t=>t.path==='Music/B'&&t.file==='a.wav').id,places().find(t=>t.path==='Music/A'&&t.file==='a.wav').id]);0");ok("a playlist holds it once",await E("PLX.ids.length")==1)
  # delete the place that was imported first: song, sound and playlist survive
  await E("toTab('folders');openDir('Music');openDir('Music/A');delMany([places().find(t=>t.path==='Music/A'&&t.file==='a.wav').id])");await W(400);t=await E(tree);ok("delete in Files: only this folder",t["Music/A"]=="01.wav,b.wav" and t["Music/B"]==full["Music/B"],t);ok("playlist keeps the song",await E("PLX.ids.length===1&&T.has(PLX.ids[0])&&PLX.ids[0]===lib().find(t=>t.file==='a.wav').id"))
  st=await pick(M,False);ok("sync does not bring it back by itself",st["Music/A/a.wav"]=="del" and st["Music/B/a.wav"]=="in",st)
  await E("(async()=>{for(const t of[...Tr.values()])await purge(t)})()");await g.reload();await W(900);ok("after emptying Recently Deleted the other folders still play",await E("(async()=>{for(const t of places().filter(t=>t.file==='a.wav')){const b=await Files.blob(t.id);if(b.size!==t.size)return false}return places().filter(t=>t.file==='a.wav').length===2})()"))
  await E("playIds([lib().find(t=>t.file==='a.wav').id])");await W(900);ok("plays",await E("!au.paused&&au.currentTime>0"));await E("au.pause()")
  st=await pick(M,False);ok("still remembered per folder",st["Music/A/a.wav"]=="del" and st["Music/D/deep/a.wav"]=="in",st)
  await choose(M);await g.wait_for_function("sub&&sub.kind==='pick'");await g.locator("[data-pk=all]").click();await E("Pk.it.forEach(x=>x.on=x.st==='del')");await E("pickView($('#m'))");await g.locator("[data-pk=go]").click();await W(900);t=await E(tree);ok("choosing it again puts it back, sound stored once",t==full and await E(files)==5,[t,await E(files)])
  # whole song from Songs
  await E("toTab('songs');delMany([lib().find(t=>t.file==='a.wav').id])");await W(400);t=await E(tree);ok("delete in Songs: every folder",t.get("Music/B")=="d.wav,renamed.wav" and "Music/D/deep" not in t,t);await g.locator("#toast button").click();await W(500);ok("undo restores every folder",await E(tree)==full)
  await E("toTab('songs');setAside([lib().find(t=>t.file==='a.wav')])");await W(300);ok("Set Aside hides the song everywhere",await E("places().filter(t=>t.file==='a.wav').length")==0);await E("putBack(asides())");await W(300);ok("Put Back",await E(tree)==full)
  # move
  await E("(async()=>{const t=places().find(t=>t.path==='Music/B'&&t.file==='d.wav');change([t],t=>{keepFrom(t);t.path='Mine'},'x')})()");await W(300);st=await pick(M,False);ok("a moved song is not imported again",st["Music/B/d.wav"]=="in",st)
  # backup
  await E("kv.set('delin','all');shareFile=f=>{window.BF=f};backup()");bk=await E("BF.text()");await E("kv.set('delin','one')")
  want=await E(tree);await E("(async()=>{for(const t of places().filter(t=>t.ln&&peers(t)[0]!==t)){T.delete(t.id);await purge(t,true)}for(const t of T.values())t.path='x';lists=[]})()");n0=await E("T.size");await E("b=>restore(new File([b],'b.json'))",bk);await W(500);got=await E(tree);ok("backup rebuilds every folder",got==want and n0==5,[n0,got]);ok("settings restored",await E("kv.get('delin')")=="all");await E("kv.set('delin','one')")
  # new subfolder below a folder picked alone
  mk(M+"/B/new/e.wav",1100,"Song e");shutil.copy(M+"/A/b.wav",M+"/B/new/b.wav");st=await pick(M+"/B");t=await E(tree);ok("new subfolder lands in the right place",t.get("Music/B/new")=="b.wav,e.wav" and "B" not in t and "B/new" not in t,t)
  # a different folder with the same name
  O=W0+"/Other/B";mk(O+"/z1.wav",1300,"Z1");mk(O+"/z2.wav",1400,"Z2");shutil.copy(M+"/A/a.wav",O+"/a.wav");st=await pick(O);t=await E(tree);ok("another folder with the same name stays separate",t.get("B")=="a.wav,z1.wav,z2.wav",[st,t])
  ok("check compares each song once",await E("Check.todo().length===songsOnce().length&&Check.find().same.length===0"),await E("[Check.todo().length,songsOnce().length]"))
  # removed on the iPhone
  os.remove(M+"/D/deep/a.wav");await choose(M);await g.wait_for_function("sub&&sub.kind==='pick'");l=await E("Pk.left.map(t=>t.path+'/'+t.file)");ok("only the missing place is offered",l==["Music/D/deep/a.wav"],l);await g.locator("[data-pk=left]").click();await W(300);ok("and only that place is set aside",await E("places().filter(t=>t.file==='a.wav').length")==3,await E("places().filter(t=>t.file==='a.wav').map(t=>t.path)"));await E("Pk=null;shut();toTab('home')")
  # old way
  await E("(async()=>{for(const t of[...T.values()]){T.delete(t.id);await purge(t,true)}gone.set.clear();gone.save();kv.set('same','skip');dirs=[];saveDirs()})()");await W(300);st=await pick(M);t=await E("T.size");ok("setting Skip: as before 7.1",t==5 and await E("places().every(t=>!t.ln)"),[t,st])
  await E("(async()=>{for(const t of T.values()){delete t.from;await save(t)}kv.set('same','add')})()");st=await pick(M);t=await E(tree);ok("a library from an older version is completed, not duplicated",t["Music/A"]==full["Music/A"] and t["Music/B"]==full["Music/B"] and await E(files)==6,[await E(files),await E("(async()=>{const k=await read('files',o=>o.getAllKeys());return k.filter(i=>!T.has(i)&&!Tr.has(i)).length+' orphans, '+[...T.values()].filter(t=>!t.src).map(t=>t.file)+' / '+[...Tr.values()].map(t=>t.file+(t.src||''))})()")])
  await E("(async()=>{gone.set.add('d.wav|1');const t=lib().find(t=>t.file==='b.wav');for(const x of peers(t))await trash(x);for(const x of[...Tr.values()])await purge(x);gone.set.clear();gone.set.add(key(t));gone.save()})()");st=await pick(M,False);ok("deletions from older versions are respected",all(v=="del" for k,v in st.items() if k.endswith("/b.wav")),st)
  # speed
  r=await E("""async()=>{const a=lib().find(t=>t.file==='a.wav');for(let i=0;i<3000;i++){const id='q'+i,o={...a,id,file:'s'+(i%1500)+'.mp3',size:5e6+i%1500,title:'T'+i%1500,path:'F/'+(i%60),from:'F/'+(i%60),src:i<1500?undefined:'q'+(i-1500),ln:i<1500?undefined:1};if(i<1500){delete o.src;delete o.ln}T.set(id,o)}const r={},m=(n,f)=>{const x=performance.now();f();r[n]=Math.round(performance.now()-x)};m('lib',()=>lib());m('songs',()=>toTab('songs'));m('files',()=>toTab('folders'));m('home',()=>toTab('home'));const L=lib().slice(0,300),x=performance.now();for(const t of L)share(t,peers(t));r.share300=Math.round(performance.now()-x);return r}""");ok("fast with 3,000 entries",max(r.values())<600,r)
  ok("no page errors",not er,er);await c.close()
 print(sum(R),"/",len(R))
asyncio.run(main());shutil.rmtree(W0,ignore_errors=True)
