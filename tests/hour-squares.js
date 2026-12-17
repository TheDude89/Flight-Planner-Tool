// Pre-flight hour squares and the hour table use the field model's grade for each hour, so they agree with the day's
// takeoff window (no "Marginal" square inside an Excellent window). Uses the live NWS forecast for Nampa.
const {chromium}=require('playwright'),path=require('path');(async()=>{const b=await chromium.launch(),fails=[],errs=[];
const p=await b.newPage({viewport:{width:1200,height:1000},timezoneId:'America/Boise'});p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+path.resolve(__dirname,'../src/flight-planner.html'));await p.waitForTimeout(300);
await p.click('text=Get forecast');await p.waitForSelector('#pOut button',{timeout:30000});
const G=['Survey grade','Excellent','Good','Fair','Poor','Do not fly'];
for(const md of ['lidar','photo']){await p.selectOption('#pMd',md);await p.waitForTimeout(300);
 const n=(await p.$$('#pOut button')).length;
 for(let i=1;i<=n;i++){await p.click(`#pOut button:nth-child(${i})`);await p.waitForTimeout(120);
  const head=await p.$eval(`#pOut button:nth-child(${i}) .ds b`,e=>e.innerText),sq=await p.$$eval(`#pOut button:nth-child(${i}) .hs i`,a=>a.map(e=>e.title.replace(/^\S+ [AP]M /,'')));
  const tb=await p.$$eval('#pTbl tbody tr',r=>r.map(x=>({c:x.querySelector('.cl').innerText.trim(),win:x.classList.contains('inw'),past:x.classList.contains('past')})));
  if(sq.join()!==tb.map(x=>x.c).join())fails.push(`${md} day ${i}: squares and table differ`);
  tb.forEach((x,k)=>{if(x.past)return;if(x.c==='Marginal'&&k>0&&k<tb.length-1)fails.push(`${md} day ${i}: a daytime hour still says Marginal`);});
  if(md==='lidar'&&tb.some(x=>!x.past&&x.c==='Do not fly')&&!/No-go|no-go/.test(head+await p.$eval(`#pOut button:nth-child(${i})`,e=>e.innerText)))fails.push(`lidar day ${i}: Do not fly hour with no no-go weather`);
  console.log(md.padEnd(5),head.padEnd(40),sq.join(', '))}}
console.log(fails.length?fails:'squares match the grades',errs.length?errs:'no errors');await b.close();process.exitCode=fails.length||errs.length?1:0})();
