// Pre-flight Auto: each day gets its own method by the field tab's rule (photos when they grade Good or better, or at least
// as well as lidar), and Plan carries that day's method to the field tab. Mocked forecast, 20-acre site: day 2 is windy
// 9 AM to 4 PM, so only low-sun edges are left; photos grade Poor there and Auto has to pick lidar.
const {chromium}=require('playwright'),path=require('path');
const NOW=new Date('2026-12-14T07:00:00-07:00');           // Monday 7 AM in Nampa
const day0=Date.parse('2026-12-14T00:00:00-07:00');
// one value per hour for 8 days, built from a rule
const series=(uom,fn)=>({uom,values:Array.from({length:192},(_,i)=>({validTime:new Date(day0+i*36e5).toISOString().replace('.000Z','+00:00')+'/PT1H',value:fn(Math.floor(i/24),i%24)}))});
const kmh=m=>m/0.621371,c=f=>(f-32)*5/9;
const grid={properties:{
  // day 0 calm; day 1 windy 11 AM-1 PM (a morning and an afternoon window); day 2 rain; day 3 gusty all day (marginal); day 4 10 °F; later calm
  windSpeed:series('wmoUnit:km_h-1',(d,h)=>kmh(d===1&&h>=9&&h<16?22:d===2?13:5)),
  windGust:series('wmoUnit:km_h-1',(d,h)=>kmh(d===1&&h>=9&&h<16?30:d===2?17:9)),
  windDirection:series('wmoUnit:degree_(angle)',()=>290),
  temperature:series('wmoUnit:degC',()=>c(40)),
  probabilityOfPrecipitation:series('wmoUnit:percent',()=>5),
  skyCover:series('wmoUnit:percent',()=>95),
  visibility:series('wmoUnit:m',()=>16000),
  weather:series('',(d)=>d===1?[{coverage:'areas',weather:'smoke',intensity:null}]:[{coverage:null,weather:null}])}};
(async()=>{const b=await chromium.launch(),fails=[],errs=[];
const p=await b.newPage({viewport:{width:1200,height:1000},timezoneId:'America/Boise'});p.on('pageerror',e=>errs.push(e.message));await p.clock.install({time:NOW});await p.route('https://api.weather.gov/**',r=>{const u=r.request().url();if(u.includes('/points/'))return r.fulfill({status:200,contentType:'application/geo+json',body:JSON.stringify({properties:{forecastGridData:'https://api.weather.gov/gridpoints/BOI/120,60'}})});r.fulfill({status:200,contentType:'application/geo+json',body:JSON.stringify(grid)})});
await p.goto('file://'+path.resolve(__dirname,'../src/flight-planner.html'));await p.clock.runFor(800);
await p.click('#vField');await p.fill('#acres','20');await p.waitForTimeout(200);await p.click('#vPre');await p.waitForTimeout(200);await p.click('text=Get forecast');await p.waitForSelector('#pOut button',{timeout:30000});
const ok=(c,m)=>{if(!c)fails.push(m)};const G=['Survey grade','Excellent','Good','Fair','Poor','Do not fly'],gi=t=>{const g=G.find(x=>t.includes(x));return g?G.indexOf(g)+1:7};
const heads=async()=>p.$$eval('#pOut button',a=>a.map(x=>x.querySelector('.ds b').innerText));
const H={};for(const m of ['photo','lidar','auto']){await p.selectOption('#pMd',m);await p.waitForTimeout(400);H[m]=await heads()}
ok(await p.$eval('#pMd',e=>e.options[0].text)==='Auto: best method each day','Auto option label');
H.auto.forEach((a,i)=>{const ph=H.photo[i],ld=H.lidar[i],pg=gi(ph),lg=gi(ld),pOk=!/No-go|Daylight/.test(ph),lOk=!/No-go|Daylight/.test(ld);
  const want=!lOk?'photo':!pOk?'lidar':pg<=3||pg<=lg?'photo':'lidar',got=/^LiDAR/.test(a)?'lidar':/^Photos/.test(a)?'photo':'none';
  if(pOk||lOk)ok(got===want,`day ${i+1}: Auto says "${a}" but photos "${ph}", lidar "${ld}" want ${want}`);
  console.log(`day ${i+1}`.padEnd(7),'auto:',a.padEnd(42),'| photo:',ph.padEnd(36),'| lidar:',ld)});
// Plan on each day carries that day's method to the field tab
for(let i=1;i<=H.auto.length;i++){if(/No-go|Daylight/.test(H.auto[i-1]))continue;await p.click(`#pOut button:nth-child(${i})`);await p.waitForTimeout(150);
  const why=await p.$eval('#pVer',e=>e.innerText);await p.click('#pPlan');await p.waitForTimeout(250);const rec=await p.$eval('#rec',e=>e.innerText);
  const want=/^LiDAR/.test(H.auto[i-1])?'lidar':'photogrammetry';ok(rec.toLowerCase().includes('fly '+want),`day ${i}: field tab says "${rec.split('\n')[0]}", want ${want}`);
  if(want==='lidar')ok(/Auto picked lidar/.test(why),`day ${i}: no reason given for lidar`);
  await p.click('#vPre');await p.waitForTimeout(250)}
ok(/^LiDAR/.test(H.auto[1]),'day 2 (windy midday) should be lidar: '+H.auto[1]);ok(/^Photos/.test(H.auto[0]),'day 1 (calm) should be photos: '+H.auto[0]);
console.log(fails.length?fails:'auto picks and plans each day right',errs.length?errs:'no errors');await b.close();process.exitCode=fails.length||errs.length?1:0})();
