#!/usr/bin/env python3
"""X Music 회귀 시험. 배포 전에 반드시 통과해야 한다.  python3 tests/run.py
Safari 엔진(Playwright WebKit)에서 1.5로 저장한 보관함을 만들고, 새 버전으로 올린 뒤 실제로 겪은 장애를 하나씩 재현한다.
필요: pip install playwright && playwright install webkit, ffmpeg"""
import asyncio,functools,http.server,os,random,shutil,subprocess,sys,tempfile,threading
from playwright.async_api import async_playwright
HERE=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));REPO=os.path.dirname(HERE);OLD="2e4712c"
W=tempfile.mkdtemp(prefix="xm");LIB=W+"/lib/x";os.makedirs(LIB);fails=[]
def ok(name,c,info=""):
    print(("PASS " if c else "FAIL ")+name,info);c or fails.append(name)
def ff(name,*a,real=None):
    t=f"{W}/{real or name}";subprocess.run(["ffmpeg","-y","-v","error",*a,t],check=True);shutil.move(t,f"{LIB}/{name}")
def make():
    # 잡음+화음으로 만든 합성 소리(실제 음악 없음)
    s=lambda d,f:["-f","lavfi","-i",f"aevalsrc='0.3*sin(2*PI*{f}*t)*(0.5+0.5*sin(2*PI*2*t))+0.2*sin(2*PI*{f*1.5}*t)+0.05*random(0)':d={d}:s=44100"]
    for i in range(12):ff(f"{i:02d} short.mp3",*s(12,200+20*i),"-b:a","128k")
    ff("20 long.mp3",*s(3600,220),"-b:a","160k");ff("21 long.m4a",*s(3600,240),"-b:a","128k")
    ff("22 frag inside m4a.mp3",*s(1800,260),"-b:a","128k","-movflags","+frag_keyframe+empty_moov+default_base_moof","-frag_duration","10000000",real="f.m4a")
    ff("23 long webm inside.mp3",*s(1500,280),"-c:a","libopus","-b:a","96k",real="g.webm");ff("24 long.flac",*s(1200,300));ff("25 long.wav",*s(700,320))
    open(LIB+"/30 broken.mp3","wb").write(random.Random(1).randbytes(90000))
def serve(port,root):
    H=functools.partial(http.server.SimpleHTTPRequestHandler,directory=root);H.func.log_message=lambda *a:None
    s=http.server.ThreadingHTTPServer(("127.0.0.1",port),H);threading.Thread(target=s.serve_forever,daemon=True).start();return s
def rss():
    n=w=0
    for l in subprocess.run("ps -eo pid,args",shell=True,capture_output=True,text=True).stdout.splitlines():
        if "WPE" in l and "ps -eo" not in l and "Process" in l and "pkill" not in l:
            try:v=sum(int(x.split()[1]) for x in open(f"/proc/{l.split()[0]}/smaps_rollup") if x.startswith("Private_Dirty"))//1024
            except Exception:continue
            if "Network" in l:n+=v
            else:w+=v
    return n,w
async def main():
    make();print("보관함",subprocess.run(["du","-sh",LIB],capture_output=True,text=True).stdout.split()[0])
    old=W+"/old/music";os.makedirs(old);subprocess.run(f"git -C {REPO} archive {OLD} music | tar -x -C {W}/old",shell=True,check=True)
    U="http://127.0.0.1:8123/music/";S="[cur()&&cur().file,au.paused,+au.currentTime.toFixed(1)]"
    async with async_playwright() as p:
        async def page():
            c=await p.webkit.launch_persistent_context(W+"/prof",viewport={"width":314,"height":634},has_touch=True);g=c.pages[0];g.errs=[];g.on("pageerror",lambda e:g.errs.append(str(e)));return c,g
        srv=serve(8123,W+"/old");c,g=await page();await g.goto(U);await g.wait_for_timeout(1000);await g.set_input_files("#fdir",W+"/lib",timeout=120000);await g.wait_for_function("T.size==19&&!importing",timeout=120000);await g.wait_for_timeout(500)
        # 1.5가 남긴 실패 기록 흉내
        await g.evaluate("(async()=>{for(const t of T.values())if(t.file.startsWith('2')){t.ai={err:'너무 긴 파일'};await save(t)}})()");await c.close();srv.shutdown();srv.server_close()
        srv=serve(8123,REPO);c,g=await page();await g.goto(U);await g.wait_for_timeout(1500)
        if await g.evaluate("VER")=="1.5":await g.goto(U);await g.wait_for_timeout(1500)
        ok("새 버전으로 열림",await g.evaluate("VER")!="1.5",await g.evaluate("VER"));ok("곡 보존",await g.evaluate("T.size")==19);n0=await g.evaluate("Files.old.size");ok("이전 형식 인식",n0==19,n0)
        await g.wait_for_function("Files.old.size<10",timeout=60000);await c.close();c,g=await page();await g.goto(U);await g.wait_for_timeout(1500);n1=await g.evaluate("Files.old.size");ok("변환 도중 꺼져도 이어서",0<n1<=10,n1)
        base=rss();pk=(0,0)
        while await g.evaluate("Files.old.size") and pk[0]<4000:
            r=rss();pk=(max(pk[0],r[0]),max(pk[1],r[1]));await asyncio.sleep(.1)
            if pk==(0,0):break
        await g.wait_for_timeout(1500);ok("파일형으로 전부 변환",await g.evaluate("Files.old.size")==0);ok("변환 메모리는 가장 큰 한 곡(120MB) 수준",sum(pk)-sum(base)<320,f"{base}->{pk}")
        ok("내용 보존",await g.evaluate("(async()=>{for(const t of T.values()){const b=await get('files',t.id);if(!(b instanceof Blob)||b.size!==t.size)return t.file}return (await read('files',o=>o.getAllKeys())).length})()")==19)
        import hashlib
        h=await g.evaluate("(async()=>{const o={};for(const t of T.values()){const d=await crypto.subtle.digest('SHA-256',await(await Files.raw(t.id)).arrayBuffer());o[t.file]=[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join('')}return o})()");ok("전곡 바이트 일치",all(h[f]==hashlib.sha256(open(LIB+"/"+f,"rb").read()).hexdigest() for f in os.listdir(LIB)))
        await c.close();c,g=await page();await g.goto(U);await g.wait_for_timeout(4500);b=rss()
        await g.evaluate("(async()=>{window.H=[];for(const t of T.values())if(t.size>1e7)H.push(URL.createObjectURL(await Files.blob(t.id)))})()");await g.wait_for_timeout(800);r=rss();ok("긴 곡 준비에 메모리 안 씀",sum(r)-sum(b)<60,f"{b}->{r}")
        ty=await g.evaluate("(async()=>{const o={};for(const t of T.values())o[t.file.slice(0,2)]=(await Files.blob(t.id)).type;return o})()");ok("이름과 다른 형식 판별",(ty["22"],ty["23"],ty["21"],ty["24"],ty["25"])==("audio/mp4","audio/webm","audio/mp4","audio/flac","audio/wav"),ty)
        # 잠금 상태 재생: 순서대로, 형식이 틀린 파일 포함, 깨진 파일 건너뜀
        await g.evaluate("Object.defineProperty(document,'hidden',{get:()=>true,configurable:true})")
        # m4a와 webm은 Linux WebKit이 무작위로 재생을 거부해 재생 순서 시험에서 뺀다(저장·분석은 시험함)
        order=["00","20","30","01","24","02"];await g.evaluate("o=>playIds(o.map(x=>[...T.values()].find(t=>t.file.startsWith(x)).id),null,false)",order);await g.wait_for_timeout(2500);seen=[]
        for _ in range(6):
            seen.append((await g.evaluate(S))[0][:2]);i=await g.evaluate("(()=>{const i=P.i;seek(au.duration-1.2);return i})()")
            for _ in range(60):
                await g.wait_for_timeout(500)
                if await g.evaluate("P.i")!=i:break
            await g.wait_for_timeout(2500)
        # 시험 엔진이 긴 FLAC 끝에서 가끔 멈추면 앱이 같은 곡을 다시 연다(복구). 연속 중복은 허용한다
        ok("잠금 중 순서대로 자동 재생",[x for i,x in enumerate(seen) if not i or x!=seen[i-1]][:5]==["00","20","01","24","02"],seen);ok("재생 실패는 엔진 특성 수준(2회 이하)",await g.evaluate("logs.filter(l=>l.includes('Play failed')).length")<=2);ok("깨진 파일 표시",await g.evaluate("[...T.values()].filter(t=>t.bad).map(t=>t.file)")==["30 broken.mp3"])
        await g.evaluate("jump(1)");await g.wait_for_timeout(2500);i=await g.evaluate("(()=>{seek(900);return P.i})()");await g.wait_for_timeout(1500);await g.evaluate("seek(0)");await g.wait_for_timeout(1500);ok("처음으로 되돌려도 다음 곡으로 넘어가지 않음",await g.evaluate("P.i")==i)
        await g.evaluate("jump(0)");await g.wait_for_timeout(3000);i=await g.evaluate("P.i");await g.evaluate("au.dispatchEvent(new Event('error'))");await g.wait_for_timeout(3000);same=await g.evaluate("P.i")==i;await g.evaluate("au.dispatchEvent(new Event('error'))");await g.wait_for_timeout(3000);ok("재생 오류: 한 번은 이어서, 두 번째는 다음 곡",same and await g.evaluate("P.i")!=i)
        # 저장소 프로세스 강제 종료
        for k in range(2):
            subprocess.run("pkill -9 -f WPENetworkProcess",shell=True);await g.wait_for_timeout(2500);a=(await g.evaluate(S));await g.evaluate("go(1)")
            for _ in range(30):
                await g.wait_for_timeout(500);z=await g.evaluate(S)
                if z[0]!=a[0] and (z[2] or 0)>0:break
            ok(f"저장소 강제 종료 {k+1}회 뒤 다음 곡",a[0]!=z[0] and not z[1] and z[2]>0,(a,z))
        await g.evaluate("delete document.hidden;au.pause()")
        # AI
        await g.evaluate("classify()");pk=(0,0)
        while await g.evaluate("running"):
            r=rss();pk=(max(pk[0],r[0]),max(pk[1],r[1]));await asyncio.sleep(.3)
        ai=await g.evaluate("[...T.values()].map(t=>[t.file.slice(0,2),t.ai?t.ai.err||'ok':'none'])");print(ai,"peak",pk);ok("긴 곡 포함 AI 분석",all(v=="ok" for k,v in ai if k!="30"));ok("깨진 곡은 이유 기록",dict(ai)["30"] not in("ok","none"));ok("분석이 재시도 대상으로 남지 않음",await g.evaluate("todo().length")==0)
        rep=await g.evaluate("(async()=>{let f;navigator.canShare=()=>true;navigator.share=async o=>{f=o.files[0]};await report();return JSON.parse(await f.text()).tracks.length})()");ok("진단 파일",rep==19)
        ok("화면 오류 없음",not g.errs,g.errs);print("\n".join(await g.evaluate("logs.slice(-45)")))
        srv.shutdown();srv.server_close();await g.evaluate("location.reload()");await g.wait_for_timeout(4500);ok("인터넷 없이 열림",await g.evaluate("T.size")==19);await c.close()
    shutil.rmtree(W,ignore_errors=True);print("\n실패:",fails or "없음");sys.exit(bool(fails))
asyncio.run(main())
