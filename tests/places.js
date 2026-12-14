// Places: add a site by typed coordinates and by phone GPS, with the National Weather Service mocked. Checks the place
// is named, its nearest airports fill the field tab's airport list, sun times follow it, a place outside the US is
// refused, removing works, and everything survives a reload.
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({timezoneId:'America/Chicago',geolocation:{latitude:27.95,longitude:-82.46},permissions:['geolocation']});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.clock.install({time:new Date('2026-12-14T09:00:00-06:00')});
const PTS={'30.2672,-97.7431':['Austin','TX',[['KAUS','Austin-Bergstrom International Airport'],['KEDC','Austin Executive Airport'],['KATT','Austin Camp Mabry'],['TR123','Some mesonet']]],
  '27.9500,-82.4600':['Tampa','FL',[['KTPA','Tampa International Airport'],['KTPF','Peter O Knight Airport']]]};
await p.route('https://api.weather.gov/**',r=>{const u=r.request().url();let m;
  if(m=u.match(/points\/([-\d.]+),([-\d.]+)$/)){const k=`${(+m[1]).toFixed(4)},${(+m[2]).toFixed(4)}`,v=PTS[k];if(!v)return r.fulfill({status:404,body:'{}'});
    return r.fulfill({contentType:'application/json',body:JSON.stringify({properties:{relativeLocation:{properties:{city:v[0],state:v[1]}},observationStations:`https://api.weather.gov/stations-for/${k}`,forecastGridData:`https://api.weather.gov/grid/${k}`}})})}
  if(m=u.match(/stations-for\/(.+)$/)){const v=PTS[m[1]];return r.fulfill({contentType:'application/json',body:JSON.stringify({features:v[2].map(([id,name])=>({properties:{stationIdentifier:id,name}}))})})}
  return r.fulfill({contentType:'application/json',body:JSON.stringify({properties:{}})})});
await p.goto('file://'+require('path').resolve(__dirname,'../src/flight-planner.html'));await p.waitForTimeout(400);
const opts=async()=>p.$$eval('#pArea option',a=>a.map(o=>o.textContent));
console.log('starter places:',(await opts()).join(' | '));
const field=async()=>{await p.click('#vField');await p.waitForTimeout(150);const r={stn:await p.$$eval('#stn option',a=>a.map(o=>o.value).join(',')),hint:await p.$eval('#locHint',e=>e.textContent),
  light:await p.evaluate(()=>[...document.querySelectorAll('#warn li')].map(l=>l.innerText).find(t=>/Best light today/.test(t))||'')};await p.click('#vPre');await p.waitForTimeout(100);return r};
const f0=await field();console.log('Nampa: airports',f0.stn,'|',f0.light.slice(0,80));
// typed coordinates
await p.selectOption('#pArea','__xy');console.log('coordinate box shown:',!(await p.$eval('#xyRow',e=>e.hidden)));
await p.fill('#xyIn','30.2672, -97.7431');await p.click('#xyAdd');await p.waitForTimeout(400);
console.log('added:',await p.$eval('#pStat',e=>e.textContent),'| selected:',await p.$eval('#pArea',e=>e.selectedOptions[0].textContent));
const f1=await field();console.log('Austin: airports',f1.stn,'| hint:',f1.hint,'|',f1.light.slice(0,80));
// outside the US
await p.selectOption('#pArea','__xy');await p.fill('#xyIn','51.5, -0.12');await p.click('#xyAdd');await p.waitForTimeout(200);
console.log('London:',await p.$eval('#pStat',e=>e.textContent).then(t=>t.slice(0,70)),'| places now',(await opts()).length-2);
await p.fill('#xyIn','not a place');await p.click('#xyAdd');await p.waitForTimeout(100);console.log('bad input:',await p.$eval('#pStat',e=>e.textContent).then(t=>t.slice(0,60)));
// phone GPS
await p.selectOption('#pArea','__gps');await p.waitForTimeout(600);
console.log('GPS:',await p.$eval('#pStat',e=>e.textContent),'| selected:',await p.$eval('#pArea',e=>e.selectedOptions[0].textContent));
const f2=await field();console.log('Tampa: airports',f2.stn);
// reload keeps places and the selection
await p.reload();await p.waitForTimeout(400);console.log('after reload:',(await opts()).slice(-4).join(' | '),'| selected:',await p.$eval('#pArea',e=>e.selectedOptions[0].textContent));
const f3=await field();console.log('after reload airports',f3.stn,'(same as Tampa:',f3.stn===f2.stn,')');
// remove
await p.click('#pRemove');await p.waitForTimeout(200);console.log('remove:',await p.$eval('#pStat',e=>e.textContent),'| selected now:',await p.$eval('#pArea',e=>e.selectedOptions[0].textContent));
const ok=f1.stn==='KAUS,KEDC,KATT'&&f2.stn==='KTPA,KTPF'&&f3.stn===f2.stn&&f0.light!==f1.light&&/Austin/.test(f1.hint);
console.log('checks:',ok?'yes':'NO');console.log(errs.length?errs.join('\n'):'no errors');await b.close()})();
