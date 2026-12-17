// Send feedback: dialog, context, offline queue, retry without duplicates, artifact fallback; plus the Apps Script relay in a Node shim.
const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),vm=require('vm');
const fails=[],ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails.push(m)};
(async()=>{
// ---- relay.gs
{const props={APP_KEY:'k',REPO:'o/r',GITHUB_TOKEN:'t'},cache={},calls=[];let code=201;
 const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>{cache[k]=v}})},
  LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
  UrlFetchApp:{fetch:(u,o)=>{calls.push({u,o});return {getResponseCode:()=>code,getContentText:()=>JSON.stringify({number:41+calls.length})}}},
  ContentService:{MimeType:{JSON:'j'},createTextOutput:t=>({setMimeType:()=>t})}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'../feedback/relay.gs'),'utf8'),ctx);
 const post=o=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(o)}}));
 ok(post({key:'x',note:'hi'}).error==='bad key','relay: wrong key refused');
 ok(post({key:'k',note:'  '}).error==='empty','relay: empty note refused');
 const r=post({key:'k',id:'a1',kind:'wrong',name:'Kyle',note:'Wind @colten wrong #3\nmore',context:'Tab: Field ```x```',at:'2026-12-17T10:00:00Z'});
 const p=JSON.parse(calls[0].o.payload);
 ok(r.ok&&r.number===42,'relay: files an issue and returns its number');
 ok(calls[0].u==='https://api.github.com/repos/o/r/issues'&&calls[0].o.headers.Authorization==='Bearer t','relay: posts to the feedback repo with the token');
 ok(p.title==="[Something's wrong] Wind @\u200bcolten wrong #\u200b3"&&p.labels.join()==="feedback,Something's wrong",'relay: title, kind label, mentions neutralised');
 ok(/Kyle/.test(p.body)&&/<details>/.test(p.body)&&!/```x```/.test(p.body),'relay: name and screen context in the body');
 const d=post({key:'k',id:'a1',note:'Wind'});ok(d.ok&&d.number===42&&d.duplicate&&calls.length===1,'relay: a retried note is filed once');
 code=500;ok(post({key:'k',id:'b2',note:'x'}).error==='github 500','relay: GitHub failure reported, not cached');code=201;
 ok(post({key:'k',id:'b2',note:'x'}).ok&&calls.length===3,'relay: the failed note goes through on retry');
 ok(post({key:'k',note:'y'.repeat(9000)})&&JSON.parse(calls[3].o.payload).body.length<5200,'relay: long notes capped');}
// ---- planner
const b=await chromium.launch(),errs=[];
const page=async()=>{const p=await b.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+path.resolve(__dirname,'../src/flight-planner.html'));await p.waitForTimeout(300);return p};
let p=await page();
await p.evaluate(()=>{FEEDBACK.url=''});await p.click('#fbBtn');ok(await p.isVisible('#fb'),'dialog opens from the header button');
ok(/isn't connected yet/.test(await p.textContent('#fbMsg'))&&await p.isVisible('#fbCopy'),'not connected: says so and offers Copy note');
await p.keyboard.press('Escape');ok(!(await p.isVisible('#fb')),'Escape closes it');
// connect to a mock relay
const got=[];let online=false;
await p.route('https://relay.test/**',async r=>{if(!online)return r.abort('internetdisconnected');const n=JSON.parse(r.request().postData());got.push(n);
 await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(n.key==='kk'?{ok:true,number:got.length}:{ok:false,error:'bad key'})})});
await p.evaluate(()=>{FEEDBACK.url='https://relay.test/exec';FEEDBACK.key='kk'});
// field tab with a site, then send offline
await p.click('#vField');await p.waitForTimeout(200);
await p.$eval('#metar',e=>{e.value='KMAN 101753Z 32012KT 10SM CLR 02/M01 A3012';e.dispatchEvent(new Event('input'))});await p.waitForTimeout(200);
await p.click('#fbBtn');ok(!(await p.isVisible('#fbCopy')),'connected: Copy note hidden');
await p.click('#fbSend');ok(/Write your note/.test(await p.textContent('#fbMsg')),'empty note is not sent');
await p.check('input[name=fbK][value=confusing]');await p.fill('#fbNote','Margin box is confusing');await p.fill('#fbName','Kyle');
const prev=await p.textContent('#fbPrev');ok(/Tab: Field/.test(prev)&&/Settings:/.test(prev)&&/Verdict:/.test(prev)&&/## Pre-flight/.test(prev),'preview shows tab, verdict, settings, pre-flight');
await p.click('#fbSend');await p.waitForTimeout(300);
ok(/No signal/.test(await p.textContent('#fbMsg'))&&got.length===0,'offline: note kept on the device');
ok((await p.textContent('#fbBtn')).includes('1'),'button shows 1 waiting');
const q=await p.evaluate(()=>JSON.parse(localStorage.fspFb));ok(q.length===1&&q[0].kind==='confusing'&&q[0].name==='Kyle'&&/32012KT|Inputs:/.test(q[0].context),'queued note has kind, name, context');
await p.keyboard.press('Escape');
online=true;await p.evaluate(()=>dispatchEvent(new Event('online')));await p.waitForTimeout(400);
ok(got.length===1&&got[0].note==='Margin box is confusing'&&got[0].key==='kk','back online: queued note sends by itself');
ok((await p.evaluate(()=>localStorage.fspFb))==='[]'&&(await p.textContent('#fbBtn'))==='Send feedback','queue empties, badge clears');
// online send, without context
await p.click('#fbBtn');ok(await p.inputValue('#fbName')==='Kyle','name remembered');
await p.fill('#fbNote','Flew 14 min, all good');await p.uncheck('#fbCtx');await p.click('#fbSend');await p.waitForTimeout(300);
ok(got.length===2&&got[1].context===''&&/Sent/.test(await p.textContent('#fbMsg')),'online: sends straight away; context can be left out');
await p.waitForTimeout(2000);ok(!(await p.isVisible('#fb')),'dialog closes after sending');
// a note queued with a bad key is dropped, not retried forever
await p.evaluate(()=>{FEEDBACK.key='nope'});await p.click('#fbBtn');await p.fill('#fbNote','x');await p.click('#fbSend');await p.waitForTimeout(300);
ok((await p.evaluate(()=>localStorage.fspFb))==='[]','refused note is dropped from the queue');
// pre-flight context
await p.evaluate(()=>{FEEDBACK.key='kk'});await p.keyboard.press('Escape');await p.click('#vPre');await p.click('#fbBtn');
ok(/Tab: Pre-flight/.test(await p.textContent('#fbPrev')),'pre-flight tab reported');
// phone width: header still fits
await p.setViewportSize({width:375,height:800});await p.keyboard.press('Escape');await p.waitForTimeout(100);
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=375),'no sideways scroll at phone width');
await p.screenshot({path:path.join(require('os').tmpdir(),'fb-phone.png')});
ok(!errs.length,'no page errors '+errs.join('; '));
await b.close();console.log(fails.length?fails.length+' FAILED':'all feedback checks pass');process.exitCode=fails.length?1:0})();
