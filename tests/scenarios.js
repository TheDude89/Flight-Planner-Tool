const {chromium}=require('playwright');
const S=[
 ['A Flat 150ac, Dec overcast 11am',{day:'2026-12-10',time:'11:00',sky:'over',acres:150,terrain:'flat'},'auto'],
 ['B Flat 150ac, Dec clear noon',{day:'2026-12-10',time:'12:30',sky:'clear'},'auto'],
 ['C Flat 150ac, Dec heavy overcast 2:30',{day:'2026-12-10',time:'14:30',sky:'heavy'},'auto'],
 ['D Flat 150ac, Dec overcast 4:30',{day:'2026-12-10',time:'16:30',sky:'over'},'auto'],
 ['E Flat 150ac, Jul clear noon 92F',{day:'2027-07-15',time:'13:00',sky:'clear',temp:92},'auto'],
 ['F Pit 100ft, lidar',{day:'2026-12-10',time:'11:00',sky:'over',temp:35,terrain:'pit',relief:100},'lidar'],
 ['G Rolling 40ft, photo',{terrain:'rolling',relief:40},'photo'],
 ['H Mountain 150ft, photo',{terrain:'mountain',relief:150},'photo'],
 ['I Stockpile yard 40ft, photo',{terrain:'piles',relief:40},'photo'],
 ['J Corridor 5000x120, lidar',{terrain:'corridor',clen:5000,cwid:120,relief2:10},'lidar'],
 ['K Flat 10ac, photo',{terrain:'flat',relief:10,acres:10},'photo'],
 ['L Flat 150ac, wind 18 g24 from W',{acres:150,wind:18,gust:24,wdir:'W',lside:'0'},'photo'],
 ['M Heavy brush 150ac, lidar',{wind:6,gust:13,wdir:'',veg:'heavy'},'lidar'],
];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:900},timezoneId:'America/Boise'}); // crew time: scenario times are Idaho local
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+require('path').resolve(__dirname,'../src/flight-planner.html'));await p.click('#vField');await p.waitForTimeout(500);
const set=async(id,v)=>{await p.$eval('#'+id,(e,v)=>{if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input'))},String(v))};
for(const [name,inp,md] of S){for(const [k,v] of Object.entries(inp))await set(k,v);
 await p.click({auto:'#mAuto',photo:'#mPho',lidar:'#mLid'}[md]);await p.waitForTimeout(80);
 const kf=await p.$$eval('#kf b',a=>a.map(x=>x.textContent));
 const rows=await p.$$eval('#tbl tr',a=>Object.fromEntries(a.slice(1).map(r=>[r.cells[0].textContent,r.cells[1].textContent])));
 const rec=await p.$eval('#rec b',e=>e.textContent);const g=await p.$eval('#verdict b',e=>e.textContent);
 console.log(JSON.stringify({name,rec,grade:g,speed:kf[0],height:kf[1],overlap:kf[2],camera:kf[3],time:kf[4],last:kf[5],TF:rows['Terrain follow'],course:rows['Course angle'],fwd:rows['Forward overlap'],elev:rows['Elevation optimization'],margin:rows['Margin'],ret:rows['Return mode'],iso:rows['Aperture and ISO']}));}
console.log(errs.join('\n')||'no errors');await b.close();})();
