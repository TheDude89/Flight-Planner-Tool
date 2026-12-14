// Pre-flight tab: mocked NWS forecast, hourly grades, best window, 7-day outlook, Plan this window.
const {chromium}=require('playwright');
const NOW=new Date('2026-12-14T07:00:00-07:00');           // Monday 7 AM in Nampa
const day0=Date.parse('2026-12-14T00:00:00-07:00');
// one value per hour for 8 days, built from a rule
const series=(uom,fn)=>({uom,values:Array.from({length:192},(_,i)=>({validTime:new Date(day0+i*36e5).toISOString().replace('.000Z','+00:00')+'/PT1H',value:fn(Math.floor(i/24),i%24)}))});
const kmh=m=>m/0.621371,c=f=>(f-32)*5/9;
const grid={properties:{
  // day 0 calm; day 1 windy 11 AM-1 PM (a morning and an afternoon window); day 2 rain; day 3 gusty all day (marginal); day 4 10 °F; later calm
  windSpeed:series('wmoUnit:km_h-1',(d,h)=>kmh(d===1&&h>=11&&h<13?20:d===3?12:5)),
  windGust:series('wmoUnit:km_h-1',(d,h)=>kmh(d===1&&h>=11&&h<13?28:d===3?17:9)),
  windDirection:series('wmoUnit:degree_(angle)',()=>290),
  temperature:series('wmoUnit:degC',(d,h)=>c(d===4?10:35)),
  probabilityOfPrecipitation:series('wmoUnit:percent',(d)=>d===2?70:5),
  skyCover:series('wmoUnit:percent',()=>95),
  visibility:series('wmoUnit:m',()=>16000),
  weather:series('',(d)=>d===2?[{coverage:'likely',weather:'rain',intensity:null}]:[{coverage:null,weather:null}])}};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({timezoneId:'America/Boise',viewport:{width:1280,height:900}});const p=await ctx.newPage();
const errs=[],urls=[];p.on('pageerror',e=>errs.push(e.message));
await p.clock.install({time:NOW});
await p.route('https://api.weather.gov/**',r=>{const u=r.request().url();urls.push(u.replace('https://api.weather.gov',''));
  if(u.includes('/points/'))return r.fulfill({status:200,contentType:'application/geo+json',body:JSON.stringify({properties:{forecastGridData:'https://api.weather.gov/gridpoints/BOI/120,60'}})});
  r.fulfill({status:200,contentType:'application/geo+json',body:JSON.stringify(grid)})});
await p.goto('file://'+require('path').resolve(__dirname,'../src/flight-planner.html'));await p.clock.runFor(800);
console.log('opens on Pre-flight:',await p.$eval('#pre',e=>!e.hidden),'| main hidden:',await p.$eval('main',e=>e.hidden),'| switch order:',await p.$$eval('.hdr-r .seg:first-child button',a=>a.map(b=>b.textContent+(b.getAttribute('aria-pressed')==='true'?'*':'')).join(' | ')));
await p.click('#vField');await p.clock.runFor(200);
const fieldBefore=await p.$eval('#verdict b',e=>e.textContent);
await p.click('#vPre');await p.clock.runFor(800);
console.log('requests:',urls.join(' | '));
console.log('main hidden:',await p.$eval('main',e=>e.hidden),'| pre shown:',await p.$eval('#pre',e=>!e.hidden));
console.log('status:',await p.$eval('#pStat',e=>e.textContent));
console.log('job:',await p.$eval('#pJob',e=>e.textContent));
const rows=await p.$$eval('#pOut button',a=>a.map(x=>x.querySelector('.dn').innerText.replace('\n',' ')+' | '+x.querySelector('.ds').textContent));
console.log('outlook rows:',rows.length);rows.forEach(r=>console.log('  '+r));
console.log('verdict:',await p.$eval('#pVer',e=>e.innerText.replace(/\n/g,' / ')));
for(const i of [1,2,3,4]){await p.click(`#pOut button:nth-child(${i+1})`);console.log(`day ${i}:`,await p.$eval('#pVer b',e=>e.textContent))}
await p.fill('#pNeed','6');await p.click('#pOut button:nth-child(2)');console.log('day 1, 6 hr window:',await p.$eval('#pVer',e=>e.innerText.replace(/\n/g,' / ')));
await p.fill('#pNeed','');
await p.click('#pOut button:nth-child(2)');
const hrs=await p.$$eval('#pTbl tbody tr',a=>a.map(r=>r.cells[0].textContent+' '+r.cells[1].textContent+' '+r.cells[2].textContent+'/'+r.cells[3].textContent));
console.log('day 1 hours:',hrs.join(', '));
await p.screenshot({path:process.env.SHOT||'/tmp/preflight.png',fullPage:true});
console.log('day 1 verdict:',await p.$eval('#pVer',e=>e.innerText.replace(/\n/g,' / ')));
// lidar: low sun and twilight are marginal (RGB still needs light), never no-go
await p.selectOption('#pMd','lidar');
console.log('lidar day 1 hours:',(await p.$$eval('#pTbl tbody tr',a=>a.map(r=>r.cells[0].textContent+' '+r.cells[1].textContent+(/RGB/.test(r.cells[8].textContent)?' (RGB dark)':'')))).join(', '));
console.log('lidar job:',await p.$eval('#pJob',e=>e.textContent));
await p.selectOption('#pMd','auto');
// phone: stacked rows, no sideways scroll
await p.setViewportSize({width:390,height:844});
console.log('phone: table wider than screen?',await p.$eval('#pTbl',e=>e.scrollWidth>e.parentElement.clientWidth),'| row 1:',await p.$eval('#pTbl tbody tr:nth-child(2)',e=>e.innerText.replace(/\n/g,' / ')));
await p.screenshot({path:(process.env.SHOT||'/tmp/preflight.png').replace('.png','-phone.png'),fullPage:true});
await p.setViewportSize({width:1280,height:900});
await p.click('#pPlan');await p.clock.runFor(200);
console.log('after Plan: field shown:',await p.$eval('main',e=>!e.hidden),'| day',await p.$eval('#day',e=>e.value),'time',await p.$eval('#time',e=>e.value),'wind',await p.$eval('#wind',e=>e.value),'gust',await p.$eval('#gust',e=>e.value),'temp',await p.$eval('#temp',e=>e.value),'dir',await p.$eval('#wdir',e=>e.value),'sky',await p.$eval('#sky',e=>e.value));
console.log('mStat:',await p.$eval('#mStat',e=>e.textContent));
console.log('field verdict before/after:',fieldBefore,'→',await p.$eval('#verdict b',e=>e.textContent));
// field "when" box after Plan follows the forecast (Sun Dec 20: fog until noon, calm after; window opens at 12 PM)
await p.evaluate(()=>{const f=JSON.parse(localStorage.getItem('fspFc'));f.hrs.forEach(h=>{const d=new Date(h.t);if(d.getDate()===20){h.w=3;h.g=5;h.wx=d.getHours()<12?['fog']:[]}});localStorage.setItem('fspFc',JSON.stringify(f))});
await p.reload();await p.clock.runFor(300);const mon=(await p.$$eval('#pOut button',a=>a.map(x=>x.dataset.k))).indexOf('2026-12-20');await p.click(`#pOut button:nth-child(${mon+1})`);
console.log('Sun 20 with fog until noon:',await p.$eval('#pVer b',e=>e.textContent));
const preRange=await p.$eval('#pVer b',e=>e.textContent.split('take off ')[1]);const preBest=await p.$eval('#pVer p',e=>e.textContent.match(/Take off at (\d+(?::\d\d)? [AP]M)/)[1]);
await p.click('#pPlan');await p.clock.runFor(200);
const fRange=await p.$eval('#when tbody tr td:last-child',e=>e.textContent),fBest=await p.$eval('#when b',e=>e.textContent.replace(/^(Good start|Best start today): /,''));
const norm=x=>x.replace(/:00/g,'').replace(/\s*[–-]\s*/,'–').trim();
console.log('  Pre-flight vs field: range',preRange,'|',fRange,'| best',preBest,'|',fBest,'| match:',norm(preRange)===norm(fRange)&&norm(preBest)===norm(fBest)?'yes':'NO');
console.log('  field time:',await p.$eval('#time',e=>e.value),'| when:',await p.$eval('#when',e=>e.innerText.split('\n').filter(Boolean).slice(0,4).join(' / ')));
console.log('  when footnote:',await p.$eval('#when p:last-child',e=>e.textContent.slice(0,200)));
await p.fill('#wind','5');console.log('  after typing wind:',await p.$eval('#when p:last-child',e=>/forecast hour by hour/.test(e.textContent)?'still using forecast':'back to constant weather'));
// ground right now: snow is no-go every day; water is marginal for photos, no-go for lidar; Plan carries it to the field tab
await p.click('#vPre');await p.click('#pOut button:nth-child(1)');
await p.check('input[name=pGround][value=snow]');
console.log('snow:',(await p.$$eval('#pOut button',a=>a.map(x=>x.querySelectorAll('.ds')[0].textContent+' / '+(x.querySelectorAll('.ds')[1].textContent)))).join(' | '),'| hint:',await p.$eval('#pGHint',e=>e.textContent));
await p.check('input[name=pGround][value=wet]');
console.log('wet, photos:',await p.$eval('#pVer b',e=>e.textContent),'|',await p.$eval('#pTbl tbody tr:nth-child(3) td.why',e=>e.textContent));
await p.selectOption('#pMd','lidar');console.log('wet, lidar:',await p.$eval('#pVer b',e=>e.textContent));await p.selectOption('#pMd','auto');
const wetPre=await p.$eval('#pVer b',e=>e.textContent.split(':')[0]);
await p.click('#pPlan');console.log('  field chips after Plan: wet',await p.$eval('#wet',e=>e.checked),'snow',await p.$eval('#snow',e=>e.checked));
{const fv=await p.$eval('#verdict b',e=>e.textContent.split(':')[0]),tl=await p.$eval('#when .tl i[title*="'+await p.$eval('#time',e=>{const[h,m]=e.value.split(':');return ((+h%12)||12)+':'+m})+'"]',e=>e.title.split(': ')[1].replace(' for the whole flight',''));
 console.log('  same grade everywhere (puddles):',wetPre,'|',fv,'|',tl,'->',wetPre===fv&&fv===tl?'yes':'NO')}
await p.click('#vPre');await p.check('input[name=pGround][value=frost]');await p.selectOption('#pMd','photo');
console.log('frost, Thu 10 F:',await p.$eval('#pOut button:nth-child(5) .ds',e=>e.textContent),'| Sat 35 F:',await p.$eval('#pOut button:nth-child(6) .ds',e=>e.textContent));
await p.click('#pOut button:nth-child(6)');await p.click('#pPlan');console.log('  field frost box after Plan:',await p.$eval('#frost',e=>e.checked));await p.click('#vPre');await p.selectOption('#pMd','auto');
await p.click('#vPre');await p.check('input[name=pGround][value=snow]');
await p.clock.runFor(36*36e5);await p.click('#vPre');console.log('next day hint:',await p.$eval('#pGHint',e=>e.textContent));
await p.check('input[name=pGround][value=dry]');console.log('dry again:',await p.$eval('#pVer b',e=>e.textContent));
// offline: shows last download
await p.unroute('https://api.weather.gov/**');await p.route('https://api.weather.gov/**',r=>r.abort());
await p.click('#vPre');await p.selectOption('#pArea','kuna');await p.clock.runFor(800);
console.log('offline status:',await p.$eval('#pStat',e=>e.textContent),'| rows still shown:',(await p.$$('#pOut button')).length);
// reload keeps the view and the saved forecast
await p.reload();await p.clock.runFor(500);console.log('after reload: view pre:',await p.$eval('#pre',e=>!e.hidden),'| area',await p.$eval('#pArea',e=>e.value),'| rows',(await p.$$('#pOut button')).length);
console.log(errs.join('\n')||'no errors');await b.close()})();
