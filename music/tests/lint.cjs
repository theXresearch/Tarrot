// Needs: npm i eslint@9 globals (anywhere on NODE_PATH)
const {Linter}=require("eslint"),g=require("globals"),fs=require("fs"),D=require("path").dirname(__dirname);
const h=fs.readFileSync(D+"/index.html","utf8"),fs_=[...h.matchAll(/<script src="([\w-]+\.js)/g)].map(m=>m[1]);
let src="",map=[];for(const f of fs_){const t=fs.readFileSync(D+"/"+f,"utf8").replace(/^"use strict";/,"");const a=src.split("\n").length;src+=t+"\n";map.push([a,f])}
const where=l=>{let r=map[0];for(const m of map)if(m[0]<=l)r=m;return r[1]+":"+(l-r[0]+1)};
const run=(s,gl,type)=>new Linter().verify(s,[{languageOptions:{ecmaVersion:2024,sourceType:type,globals:gl},rules:{"no-undef":2,"no-dupe-keys":2,"no-const-assign":2,"no-unreachable":2,"no-dupe-else-if":2,"no-self-assign":2,"no-redeclare":2,"no-func-assign":2,"use-isnan":2,"valid-typeof":2,"no-unsafe-finally":2}}]);
const OK=/'(readTags|decodeText|chosung|parseLrc)' is not defined|already defined as a built-in/;let n=0;for(const m of run(src,{...g.browser,MM:"readonly"},"script")){if(OK.test(m.message))continue;n++;console.log(where(m.line),m.message)}
for(const f of["check-worker.js","store-worker.js","ai-worker.js","sw.js"])for(const m of run(fs.readFileSync(D+"/"+f,"utf8"),{...g.worker,...g.serviceworker,ort:"readonly"},f==="check-worker.js"?"module":"script")){if(OK.test(m.message))continue;n++;console.log(f+":"+m.line,m.message)}
console.log(fs_.length,"files,",n,"problems");process.exit(n?1:0)
