// Generic (app-store) edition: fresh install with no NPA preset. Checks the welcome, the empty place list, that no
// NPA or Treasure Valley words show on screen, and that adding a place fills in airports and clears the sun warning.
const {chromium}=require('playwright');const serve=require('./serve');
(async()=>{const S=await serve();const b=await chromium.launch();const ctx=await b.newContext({timezoneId:'America/Denver'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.clock.install({time:new Date('2026-12-14T10:00:00-07:00')});
await p.route('https://api.weather.gov/**',r=>{const u=r.request().url();
  if(/points\//.test(u))return r.fulfill({contentType:'application/json',body:JSON.stringify({properties:{relativeLocation:{properties:{city:'Greeley',state:'CO'}},observationStations:'https://api.weather.gov/st',forecastGridData:'https://api.weather.gov/grid'}})});
  if(/\/st$/.test(u))return r.fulfill({contentType:'application/json',body:JSON.stringify({features:[{properties:{stationIdentifier:'KGXY',name:'Greeley-Weld County Airport'}}]})});
  return r.fulfill({contentType:'application/json',body:'{"properties":{}}'})});
await p.goto(S.url('src/flight-planner.html?edition=generic'));await p.waitForTimeout(400);
const vis=()=>p.evaluate(()=>{const c=document.body.cloneNode(true);c.querySelectorAll('select,script,style,[hidden]').forEach(e=>e.remove());return c.innerText});
const NPA=/\b(NPA|Nampa|Caldwell|Boise|Meridian|Eagle|Star|Middleton|Kuna|Notus|KMAN|KEUL|KBOI|Treasure Valley|Propeller|AeroPoint|M400|Matrice 400|Zenmuse L3|FlightHub)\b/g;
const scan=async(where)=>{const t=await vis(),hits=[...new Set(t.match(NPA)||[])];console.log(`${where}: NPA words on screen: ${hits.length?hits.join(', '):'none'}`);return hits.length};
console.log('header:',await p.$eval('#hdrSub',e=>e.textContent));
console.log('place list:',await p.$$eval('#pArea option',a=>a.map(o=>o.textContent).join(' | ')));
console.log('verdict:',(await p.$eval('#pVer',e=>e.innerText)).split('\n')[0]);
let bad=await scan('Pre-flight');
await p.click('#vField');await p.waitForTimeout(200);
console.log('equipment card open:',await p.$eval('#kitCard',e=>e.open),'| note:',(await p.$eval('#kitNote',e=>e.textContent)).slice(0,60));
console.log('airports:',JSON.stringify(await p.$$eval('#stn option',a=>a.map(o=>o.value))),'| place warning:',await p.evaluate(()=>[...document.querySelectorAll('#warn li')].some(l=>/No place set/.test(l.innerText))));
bad+=await scan('Field');
await p.click('#getMetar');await p.waitForTimeout(100);console.log('METAR with no place:',await p.$eval('#mStat',e=>e.textContent));
await p.click('#vPre');await p.fill('#pFind','greeley');await p.waitForTimeout(400);await p.keyboard.press('Enter');await p.waitForTimeout(500);
console.log('after adding:',await p.$eval('#pArea',e=>e.selectedOptions[0].textContent));
await p.click('#vField');await p.waitForTimeout(200);
const stn=await p.$$eval('#stn option',a=>a.map(o=>o.value).join(','));const warn=await p.evaluate(()=>[...document.querySelectorAll('#warn li')].some(l=>/No place set/.test(l.innerText)));
console.log('airports now:',stn,'| place warning:',warn);
const ok=!bad&&stn==='KGXY'&&!warn;console.log('checks:',ok?'yes':'NO');console.log(errs.length?errs.join('\n'):'no errors');await b.close();S.close()})();
