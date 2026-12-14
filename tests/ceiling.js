// Low cloud or low visibility at the airport is a recommendation, never a stop: clouds on site can differ (Colten, Dec 14).
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+require('path').resolve(__dirname,'../src/flight-planner.html'));await p.click('#vField');await p.waitForTimeout(300);
const set=async(id,v)=>{await p.$eval('#'+id,(e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))},String(v))};
await set('day','2026-12-10');await set('time','11:00');
for(const c of ['OVC003','OVC006','OVC009','BKN015','1/2SM FG OVC002','2SM BR BKN008']){await set('metar',`KMAN 101753Z 32006KT ${/SM/.test(c)?'':'10SM '}${c} 02/M01 A3012`);await p.waitForTimeout(150);
 const v=await p.$eval('#verdict b',e=>e.textContent);const w=await p.evaluate(()=>[...document.querySelectorAll('li')].map(e=>e.innerText).filter(t=>/ceiling|Visibility/i.test(t)).join(' | '));
 if(/Do not fly/.test(v))errs.push(c+' stopped the flight');console.log(c,'→',v,'\n   ',w||'(no ceiling note)')}
console.log(errs.length?errs:'no errors');await b.close()})();
