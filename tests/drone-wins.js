const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+require('path').resolve(__dirname,'../src/flight-planner.html'));await p.click('#vField');await p.waitForTimeout(300);
await p.fill('#metar','KMAN 111735Z 29012G20KT 10SM CLR 05/M04 A3001');await p.waitForTimeout(100);
const run=async(v,l)=>{for(const k of ['gWind','gGust','dWind','dGust'])await p.fill('#'+k,v[k]!=null?String(v[k]):'');await p.waitForTimeout(120);
 console.log(l,'|',await p.$eval('#verdict b',e=>e.textContent),'|',await p.$$eval('#kf b',a=>a[0].textContent),'\n   ',await p.$eval('#kOut',e=>e.textContent))};
await run({dWind:13},'drone 13');await run({gWind:11,gGust:17,dWind:13},'Kestrel 11/17 + drone 13');await run({gWind:11,gGust:17,dWind:13,dGust:16},'+ drone gust 16');await run({gWind:11,gGust:17},'Kestrel only 11/17');
console.log(errs.join('\n')||'no errors');await b.close()})();
