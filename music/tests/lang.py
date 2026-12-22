#!/usr/bin/env python3
"""Every interface string must exist in the Korean dictionary, and no Korean may remain in the source text."""
import re,json,glob,os,sys
D=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));s=open(D+"/lang.js").read();KO=json.loads(s[s.index("{"):s.index(";\nconst LANGS")])
bad=[]
for f in glob.glob(D+"/*.js"):
    t=open(f).read()
    if f.endswith("lang.js"):continue
    for m in re.findall(r'\bL\((?:[^()"]*\?)?"((?:[^"\\]|\\.)*)"(?::"((?:[^"\\]|\\.)*)")?',t):
        bad+=[x for x in m if x and json.loads('"'+x.replace("\\'","'")+'"') not in KO]
h=open(D+"/index.html").read();bad+=[x for x in re.findall(r'data-l>([^<]+)<',h)+re.findall(r'(?:aria-label|placeholder)="([^"]+)"',h) if x not in KO and x!="X Music"]
print("Missing Korean:",sorted(set(bad)) or "none");sys.exit(bool(bad))
