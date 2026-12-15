// Places: add a site from Find a town and by phone GPS, with the National Weather Service mocked. Checks the place
// is named, its nearest airports fill the field tab's airport list, sun times follow it, a place outside the US is
// refused, removing works, and everything survives a reload.
const {chromium}=require('playwright');const serve=require('./serve');
(async()=>{const S=await serve();const b=await chromium.launch();const ctx=await b.newContext({timezoneId:'America/Chicago',geolocation:{latitude:27.95,longitude:-82.46},permissions:['geolocation']});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.clock.install({time:new Date('2026-12-14T09:00:00-06:00')});
const PTS={'30.2672,-97.7431':['Austin','TX',[['KAUS','Austin-Bergstrom International Airport'],['KEDC','Austin Executive Airport'],['KATT','Austin Camp Mabry'],['TR123','Some mesonet']]],
  '27.9500,-82.4600':['Tampa','FL',[['KTPA','Tampa International Airport'],['KTPF','Peter O Knight Airport']]]};
await p.route('https://api.weather.gov/**',r=>{const u=r.request().url();let m;
  if(m=u.match(/points\/([-\d.]+),([-\d.]+)$/)){const k=Object.keys(PTS).find(x=>{const [a,c]=x.split(',');return Math.abs(a-m[1])<0.5&&Math.abs(c-m[2])<0.5}),v=PTS[k];if(!v)return r.fulfill({status:404,body:'{}'});
    return r.fulfill({contentType:'application/json',body:JSON.stringify({properties:{relativeLocation:{properties:{city:v[0],state:v[1]}},observationStations:`https://api.weather.gov/stations-for/${k}`,forecastGridData:`https://api.weather.gov/grid/${k}`}})})}
  if(m=u.match(/stations-for\/(.+)$/)){const v=PTS[m[1]];return r.fulfill({contentType:'application/json',body:JSON.stringify({features:v[2].map(([id,name])=>({properties:{stationIdentifier:id,name}}))})})}
  return r.fulfill({contentType:'application/json',body:JSON.stringify({properties:{}})})});
await p.goto(S.url('src/flight-planner.html'));await p.waitForTimeout(400);
const opts=async()=>p.$$eval('#pArea option',a=>a.map(o=>o.textContent));
console.log('starter places:',(await opts()).join(' | '));
const field=async()=>{await p.click('#vField');await p.waitForTimeout(150);const r={stn:await p.$$eval('#stn option',a=>a.map(o=>o.value).join(',')),hint:await p.$eval('#locHint',e=>e.textContent),
  light:await p.evaluate(()=>[...document.querySelectorAll('#warn li')].map(l=>l.innerText).find(t=>/Best light today/.test(t))||'')};await p.click('#vPre');await p.waitForTimeout(100);return r};
const f0=await field();console.log('Nampa: airports',f0.stn,'|',f0.light.slice(0,80));
// Find a town
await p.fill('#pFind','austin tx');await p.waitForTimeout(400);await p.keyboard.press('Enter');await p.waitForTimeout(500);
console.log('added:',await p.$eval('#pStat',e=>e.textContent),'| selected:',await p.$eval('#pArea',e=>e.selectedOptions[0].textContent));
const f1=await field();console.log('Austin: airports',f1.stn,'| hint:',f1.hint,'|',f1.light.slice(0,80));
console.log('no coordinate entry:',!(await p.$('#xyIn'))&&!(await opts()).some(o=>/coordinates/i.test(o)));
// phone GPS
await p.selectOption('#pArea','__gps');await p.waitForTimeout(600);
console.log('GPS:',await p.$eval('#pStat',e=>e.textContent),'| selected:',await p.$eval('#pArea',e=>e.selectedOptions[0].textContent));
const f2=await field();console.log('Tampa: airports',f2.stn);
// phone GPS outside the US is refused
await ctx.setGeolocation({latitude:51.5,longitude:-0.12});await p.evaluate(()=>navigator.geolocation.getCurrentPosition(()=>{},()=>{},{maximumAge:0}));await p.waitForTimeout(200);const nBefore=(await opts()).length;await p.selectOption('#pArea','__gps');await p.waitForTimeout(500);
var lon=await p.$eval('#pStat',e=>e.textContent);console.log('London by GPS:',lon.slice(0,70),'| places now',(await opts()).length-1);
await p.selectOption('#pArea',(await p.$$eval('#pArea option',a=>a.find(o=>o.textContent==='Tampa, FL').value)));await p.waitForTimeout(150);
// reload keeps places and the selection
await p.reload();await p.waitForTimeout(400);console.log('after reload:',(await opts()).slice(-3).join(' | '),'| selected:',await p.$eval('#pArea',e=>e.selectedOptions[0].textContent));
const f3=await field();console.log('after reload airports',f3.stn,'(same as Tampa:',f3.stn===f2.stn,')');
// remove
await p.click('#pRemove');await p.waitForTimeout(200);console.log('remove:',await p.$eval('#pStat',e=>e.textContent),'| selected now:',await p.$eval('#pArea',e=>e.selectedOptions[0].textContent));
const ok=/outside the US/.test(lon)&&!(await p.$('#xyIn'))&&f1.stn==='KAUS,KEDC,KATT'&&f2.stn==='KTPA,KTPF'&&f3.stn===f2.stn&&f0.light!==f1.light&&/Austin/.test(f1.hint);
console.log('checks:',ok?'yes':'NO');console.log(errs.length?errs.join('\n'):'no errors');await b.close();S.close()})();
