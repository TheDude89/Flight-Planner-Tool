// Find a town (Pre-flight): type a town, pick it from the offline US list, and the most-used places rise to the top of
// Saved places. Serves the repo over a local web server (the town list is a separate file); the weather service is mocked.
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'..');
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}
  r.writeHead(200,{'Content-Type':(f.endsWith('.html')?'text/html':'text/plain')+'; charset=utf-8'});fs.createReadStream(f).pipe(r)});
const results=[];const check=(name,ok,got)=>{results.push(ok);console.log(`${ok?'PASS':'FAIL'}  ${name}${ok?'':'  → '+got}`)};
srv.listen(0,async()=>{const port=srv.address().port,b=await chromium.launch(),errs=[];let nws=0;
 const page=async(edition)=>{const c=await b.newContext({timezoneId:'America/Boise'});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.clock.install({time:new Date('2026-12-14T10:00:00-07:00')});
  await p.route('https://api.weather.gov/**',r=>{const u=r.request().url();let m;nws++;
   if(m=u.match(/points\/([-\d.]+),([-\d.]+)$/))return r.fulfill({contentType:'application/json',body:JSON.stringify({properties:{relativeLocation:{properties:{city:'Somewhere Else',state:'ZZ'}},observationStations:`https://api.weather.gov/stations-for/${m[1]},${m[2]}`,forecastGridData:'https://api.weather.gov/grid/x'}})});
   if(u.includes('stations-for'))return r.fulfill({contentType:'application/json',body:JSON.stringify({features:[{properties:{stationIdentifier:'KGXY',name:'Greeley-Weld County Airport'}}]})});
   return r.fulfill({contentType:'application/json',body:JSON.stringify({properties:{}})})});
  await p.goto(`http://localhost:${port}/src/flight-planner.html${edition?'?edition='+edition:''}`);await p.waitForTimeout(400);return p};
 const opts=p=>p.$$eval('#pArea option',a=>a.map(o=>o.textContent).filter(t=>!t.startsWith('+')));
 const list=p=>p.$$eval('#pList li',a=>a.map(l=>l.innerText.replace(/\s+/g,' ').trim()));
 const type=async(p,t)=>{await p.fill('#pFind','');await p.type('#pFind',t,{delay:15});await p.waitForTimeout(250)};
 // fresh app-store install: nothing saved
 const g=await page('generic');
 await type(g,'gree');const L1=await list(g);
 check('Typing shows US towns with their state',L1.length>0&&L1.every(x=>/, [A-Z]{2} /.test(x+' ')),L1.join(' / '));
 await type(g,'greeley co');const L2=await list(g);
 check('Fresh install ranks by the phone time zone (Boise: an Idaho town first)',/, (ID|OR|NV|UT|WA|MT|WY) /.test((L1[0]||'')+' '),L1[0]);
 check('No distances shown before a place is saved',L1.every(x=>!/mi away/.test(x)),L1.join(' / '));
 check('"greeley co" narrows to Colorado',L2.length>0&&L2.every(x=>/, CO /.test(x+' '))&&/^Greeley, CO/.test(L2[0]),L2.join(' / '));
 await type(g,'Greeley, Colorado');const L2b=await list(g);check('"Greeley, Colorado" works too',/^Greeley, CO/.test(L2b[0]||''),L2b[0]);
 await g.keyboard.press('Enter');await g.waitForTimeout(500);
 check('Enter adds the top match as a saved place, named from the list',(await opts(g)).includes('Greeley, CO'),(await opts(g)).join(' | '));
 check('Its nearest airport comes from the weather service',(await g.$$eval('#stn option',a=>a.map(o=>o.value))).includes('KGXY'),'');
 check('Search box clears after picking',(await g.inputValue('#pFind'))===''&&await g.isHidden('#pList'),'');
 await type(g,'ft collins');const L3=await list(g);check('"Ft" finds Fort (Fort Collins, CO)',L3.some(x=>/^Fort Collins, CO/.test(x)),L3.join(' / '));
 await type(g,'mount vern wa');const L4=await list(g);check('Partial names work (Mount Vernon, WA)',L4.some(x=>/^Mount Vernon, WA/.test(x)),L4.join(' / '));
 await type(g,'zzqx');const L5=await list(g);check('No match says so',/No US town matches/.test(L5[0]||''),L5[0]);
 await type(g,'tampa');await g.keyboard.press('ArrowDown');await g.keyboard.press('ArrowDown');const sel=await g.$eval('#pList li[aria-selected=true]',l=>l.innerText.split('\n')[0]).catch(()=>'');
 await g.keyboard.press('Enter');await g.waitForTimeout(500);
 check('Arrow keys pick a different match',sel&&(await opts(g)).includes(sel),sel+' vs '+(await opts(g)).join(' | '));
 // picking a saved place from search does not add a duplicate
 const n0=(await opts(g)).length;await type(g,'greel');const L6=await list(g);
 check('Saved places show first, marked Saved',/Greeley, CO Saved/.test(L6[0]||''),L6.join(' / '));
 const calls=nws;await g.click('#pList li[data-i="0"]');await g.waitForTimeout(400);
 check('Picking a saved place selects it, no duplicate',(await opts(g)).length===n0&&(await g.$eval('#pArea',s=>s.selectedOptions[0].textContent))==='Greeley, CO',(await opts(g)).join(' | '));
 // most used rises to the top
 const pickSaved=async name=>{const v=await g.$$eval('#pArea option',(a,n)=>a.find(o=>o.textContent===n).value,name);await g.selectOption('#pArea',v);await g.waitForTimeout(150)};
 const second=(await opts(g))[1];for(let i=0;i<3;i++){await pickSaved(second);await pickSaved((await opts(g)).find(x=>x!==second))}
 await pickSaved(second);
 check('Most-used place moves to the top of Saved places',(await opts(g))[0]===second,(await opts(g)).join(' | '));
 await g.reload();await g.waitForTimeout(400);
 check('Order and places survive a reload',(await opts(g))[0]===second&&(await opts(g)).length===n0,(await opts(g)).join(' | '));
 // NPA: starter towns keep their order until used
 const n=await page();const o0=await opts(n);
 check("NPA's starter towns keep their usual order (Nampa first)",o0[0]==='Nampa'&&o0[1]==='Caldwell',o0.join(' | '));
 await type(n,'gree');const N1=await list(n);check('Nearest matches come first (from Nampa: Greenleaf, ID)',/^Greenleaf, ID/.test(N1[0]||''),N1.join(' / '));
 await type(n,'notus');const L7=await list(n);check('Saved NPA town found by search',/^Notus Saved/.test(L7[0]||''),L7.join(' / '));
 await type(n,'kuna');await n.keyboard.press('Enter');await n.waitForTimeout(300);await type(n,'kuna');await n.keyboard.press('Enter');await n.waitForTimeout(300);
 check('After using Kuna twice it is first',(await opts(n))[0]==='Kuna',(await opts(n)).join(' | '));
 await type(n,'star id');await n.keyboard.press('Enter');await n.waitForTimeout(300);
 check('Picking a town already saved (Star) selects it instead of adding a copy',(await opts(n)).filter(x=>/^Star/.test(x)).length===1,(await opts(n)).join(' | '));
 console.log(`\n${results.filter(x=>!x).length?results.filter(x=>!x).length+' check(s) failed':'All town checks passed'}`);
 console.log(errs.join('\n')||'no errors');await b.close();srv.close()});
