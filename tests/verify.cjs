/* Run with Node.js 20 or later. Only synthetic inputs, no network or writes. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const modules=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
const sandbox=vm.createContext({TextEncoder,TextDecoder,crypto:require('node:crypto').webcrypto,atob,btoa});
vm.runInContext('globalThis.window=globalThis',sandbox);
for(const marker of ['const Redact =','window.detectSensitive = function','const Enterprise=']){
 const src=modules.find(m=>m.includes(marker));assert(src,marker);
 vm.runInContext(src,sandbox);
}
const {Redact,Enterprise}=vm.runInContext('({Redact,Enterprise})',sandbox);
function run(text,mode='ai',rules=[],disabled=[],manual=[],style='label'){
 const items=Redact.find(text,rules,manual,null,mode);
 const enabled=Object.fromEntries(Redact.types.map(t=>[t,!disabled.includes(t)]));
 const res=Redact.mask(text,items,enabled,new Map(),style),d={text,mode};
 const a=Enterprise.audit(d,items,res);
 return {items,res,a,d};
}
let n=0;
function expect(text,output){
 const x=run(text);assert.equal(x.res.out,output);assert.equal(x.a.blocked,false);n++;
}
expect('甲方：远岚装备科技有限公司（以下简称“远岚装备”）与乙方青岚机电有限公司（以下简称“青岚机电”）合作。','甲方：【企业1】（以下简称“【企业1】”）与乙方【企业2】（以下简称“【企业2】”）合作。');
expect('甲方：远岚装备（青海）有限公司；远岚装备负责安装。','甲方：【企业1】；【企业1】负责安装。');
expect('合同编号：鲁矿字[2026]第034号，招标底价：￥18.30万元。','合同编号：【合同1】，招标底价：【金额1】。');
expect('银行账号：6222080012345678901 2025年5月','银行账号：【账号1】 【时间1】');
expect('账号：6222080012345678901，13800000000','账号：【账号1】，【电话1】');
expect('财务账号：6222080012345678901 1200万元','财务账号：【账号1】 【金额1】');
expect('账号：6222-0800-1234-5678-901；账号：6222080012345678901','账号：【账号1】；账号：【账号1】');
expect('公司全称\t公司简称\t矿石品位（g/t）\t合同编号\t员工姓名\t工号\t月薪\n青岚科技有限公司\t青岚科技\t2.48\tMA-203\t丁小宁\tE020\t27000','公司全称\t公司简称\t矿石品位（g/t）\t合同编号\t员工姓名\t工号\t月薪\n【企业1】\t【企业1】\t【品位1】\t【合同1】\t【人员1】\t【工号1】\t【金额1】');
for(const repl of ['6222080012345678901','6222 0800 1234\n5678 901','6222\n0800\n1234\n5678\n901','62\n22\n08\n00\n12\n34\n56\n78\n90','６２２２·０８００·１２３４·５６７８·９０１','青岚科技有限公司','矿区信息：北海一号','账号：６２２２０８００１２３４５６７８９０１']){
 const x=run('甲方：青岚科技有限公司；预算：70000。敏感项。','ai',[{term:'敏感项',repl}]);
 assert.equal(x.a.blocked,true,repl);n++;
}
for(const mode of ['strict','ai']){
 const x=run(Redact.demo,mode,[],['account']);
 assert(x.a.blocked&&x.a.preserved>0);
 const report=Enterprise.report(x.d,x.a);
 assert(!report.includes('6222')&&!report.includes('智造科技'));n++;
}
console.log(n+' end-to-end rule checks passed');
const samples=['6222080012345678901','6222022219993333','110100202301345678','00123456789012'];
let total=0,bad=0,multi=0;
const errors=[];
for(const sample of samples)for(const mode of ['normal','ai','strict'])for(const sep of ['\n','\n  ','\r\n','\r\n\t','\n-','-\n','\n·','·','-',' ','.','—','、','\u200b','　','\u00a0','\u202f','•','_','/','，'])for(let i=1;i<sample.length;i++) {
 total++;
 const text='甲方：星辉科技有限公司。收款账号：'+sample.slice(0,i)+sep+sample.slice(i)+'（对公）',r=run(text,mode);
 if(r.res.out!==(mode==='ai'?'甲方：【企业1】。收款账号：【账号1】（对公）':'甲方：【公司1】。收款账号：【账号1】（对公）')){
   if(/\d/.test(r.res.out.replace(/【[^】]+】/g,''))){bad++;errors.push(JSON.stringify([mode,text,r.res.out,r.a.blocked]));}
   else multi++;
 }
}
console.log({total,bad,multi});console.log(errors.slice(0,12).join('\n'));
assert.equal(bad+multi,0);
(async()=>{
 const pw='test-password-'+Date.now(),m=Enterprise.mapping(run(Redact.demo).items);
 const box=await Enterprise.encrypt(m,pw);
 assert(!JSON.stringify(box).includes('澄海'));
 await assert.rejects(Enterprise.decrypt(box,pw+'x'));
 assert.deepEqual(await Enterprise.decrypt(box,pw),m);
 console.log('Mapping round trip and wrong-password check passed');
})().catch(e=>{console.error(e);process.exitCode=1});
