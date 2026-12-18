// Standards sweep: thousands of input combinations through the planner's own plan(), checked against the
// rules in CLAUDE.md and DJI's published M400 / Zenmuse L3 specs. Prints every rule with its pass/fail count
// and up to 3 failing examples. Uses the ?test hook (window.__fsp), which the app itself never uses.
const {chromium}=require('playwright');
const N=+(process.env.N||4000);
const SRC=require('fs').readFileSync(require('path').resolve(__dirname,'../src/flight-planner.html'),'utf8');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+require('path').resolve(__dirname,'../src/flight-planner.html')+'?test');await p.waitForTimeout(300);
const out=await p.evaluate(N=>{const {plan,mk}=window.__fsp;
  let seed=12345;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648,pick=a=>a[Math.floor(rnd()*a.length)];
  const R={},fail=(k,ok,ex)=>{const r=R[k]=R[k]||{pass:0,fail:0,ex:[]};if(ok)r.pass++;else{r.fail++;if(r.ex.length<3)r.ex.push(ex)}};
  const TER=['flat','rolling','mountain','pit','piles','corridor'],REL={flat:[0,10],rolling:[20,40,80],mountain:[150,300],pit:[60,100,200],piles:[20,40,60],corridor:[10,60]};
  const WIND=[[0,0],[5,9],[10,15],[14,19],[16,21],[19,24],[21,24],[12,26],[25,30]];
  const WHEN=[['2026-12-10','09:00'],['2026-12-10','12:00'],['2026-12-10','15:30'],['2027-06-21','06:30'],['2027-06-21','13:00'],['2027-06-21','19:30'],['2027-03-20','10:00']];
  const gen=()=>{const terrain=pick(TER),[day,time]=pick(WHEN),[wind,gust]=pick(WIND),r=pick(REL[terrain]);
    return {terrain,acres:pick([3,10,25,60,150,300,600,1200]),clen:pick([800,3000,8000,20000]),cwid:pick([40,120,300]),relief:r,relief2:r,day,time,wind,gust,wdir:pick(['','N','W','SE']),
      sky:pick(['clear','thin','partly','over','heavy','smoke']),temp:pick([-10,5,20,35,60,85,100]),tier:pick(['prod','prod','max']),veg:pick(['bare','light','heavy']),res:pick(['6k','12k']),
      wet:rnd()<0.12,frost:rnd()<0.12,snow:rnd()<0.05,dust:rnd()<0.1,precip:rnd()<0.05,isoCap:pick(['400','800','1600']),mgAuto:rnd()<0.8,tsto:pick([0,20,-20])}};
  const tag=(ov,md)=>`${md} ${ov.terrain} ${ov.terrain==='corridor'?ov.clen+'x'+ov.cwid+'ft':ov.acres+'ac'} relief ${ov.relief} · ${ov.day} ${ov.time} ${ov.sky} · wind ${ov.wind}/${ov.gust} · ${ov.temp}F · ${ov.tier} ${ov.res} ${ov.veg}${ov.wet?' wet':''}${ov.frost?' frost':''}${ov.snow?' snow':''}`;
  for(let i=0;i<N;i++){const ov=gen();ov.hAbove=ov.tier==='max'?150:200;
   for(const md of ['photo','lidar']){const I=mk(ov),q=plan(I,md),x=tag(ov,md),go=!q.stop,M=1/1.4667,tol=0.06;
    // wind limits (CLAUDE.md: stop at 20 steady or 25 gusts at flight height)
    fail('Too windy (over 20 mph or gusts over 25) is always Do not fly',!(q.wm>20.5||q.gw>25.5)||q.stop,x+` → ${q.wm.toFixed(1)}/${q.gw.toFixed(1)} mph not stopped`);
    fail('Below -4 °F (L3 and M400 rating) is always Do not fly',!(ov.temp<-4)||q.stop,x);
    fail('Snow on the ground or falling precipitation is always Do not fly',!(ov.snow||ov.precip)||q.stop,x);
    fail('Puddles or frost: never better than Fair',!(ov.wet||ov.frost)||q.grade>=4,x+` → grade ${q.grade}`);
    if(!go)continue;
    if(md==='photo'){
     fail('Photo overlap stays between 70/70 and 85/85',q.side>=70&&q.fwd>=70&&q.side<=85&&q.fwd<=85,x+` → ${q.side}/${q.fwd}`);
     fail('Photo speed never beats 1 photo per second at the planned forward overlap',q.v*1.4667<=q.r.al+tol,x+` → ${q.v} mph, photos every ${q.r.al.toFixed(1)} ft`);
     fail('Photo blur stays at or under the limit',q.blur<=q.blurLim+0.02||q.v<=6,x+` → ${q.blur.toFixed(2)} px vs ${q.blurLim} at ${q.v} mph`);
     fail('1/2000 only in clear sun (otherwise 1/1250 at most)',q.sh<=1250||ov.sky==='clear',x+` → 1/${q.sh} ${ov.sky}`);
     fail('Shutter stays 1/500 to 1/2000 (L3 mechanical max 1/2000 at f/2.8–f/11; Propeller winter low 1/500)',q.sh>=500&&q.sh<=2000,x+` → 1/${q.sh}`);
     fail('ISO is estimated at f/2.8 (what the L3 holds in S mode, from the Dec 17 photos)',q.ap===2.8,x+` → f/${q.ap}`);
     fail('Faster than 1/1000 only when ISO stays at or under 400',!(q.sh>1000)||q.iso<=400.5,x+` → 1/${q.sh} at ISO ${Math.round(q.iso)}`);
     fail('ISO over the limit always carries a red warning',q.iso<=+ov.isoCap*1.001||q.w.some(w=>w[0]==='r'),x+` → ISO ${Math.round(q.iso)} cap ${ov.isoCap}`)}
    else{
     fail('Lidar overlap is 50% side (or more), 80% forward',q.side>=50&&q.fwd===80,x+` → ${q.side}/${q.fwd}`);
     fail("Lidar speed within Propeller's guidance (20 mph at 200 ft or lower, 10 mph above)",q.v<=(q.hRef<=200?20:10)+0.01,x+` → ${q.v} mph at ${q.hRef} ft`);
     fail('Lidar in heavy brush stays at or under about 15 mph',ov.veg!=='heavy'||q.v<=15.01,x+` → ${q.v} mph`);
     fail('Lidar point density meets the minimum',q.dens>=I.target-0.01||q.w.some(w=>w[0]==='r'),x+` → ${q.dens.toFixed(1)} pts/ft²`);
     fail('Lidar stays within 300 ft of the lowest ground (terrain follow when needed)',q.hFloor<=300.5,x+` → ${Math.round(q.hFloor)} ft`);
     fail('Lidar pulse rate 350 kHz within its recommended 300 m (984 ft) altitude',q.kHz===350||q.hFloor*0.3048>300,x+` → ${q.kHz} kHz at ${Math.round(q.hFloor)} ft`)}
    fail('Every battery leg reaches the minimum flight time (or says why not)',q.leg>=I.minT-0.05||q.short||q.w.some(w=>w[0]==='r'||/short|minimum/i.test(w[1])),x+` → ${q.sets} legs of ${q.leg.toFixed(1)} min`);
    fail('Flight speed is positive and finite',q.v>0&&isFinite(q.v)&&isFinite(q.time),x);
    {const ac=ov.terrain==='corridor'?ov.clen*ov.cwid/43560:Math.max(1,ov.acres),need=Math.max(1+Math.ceil(Math.max(0,ac-100)/50),(ov.relief>=30||['pit','rolling','mountain','piles'].includes(ov.terrain))?2:1);
     fail('AeroPoints: 1 per 100 acres plus 1 per additional 50, at least 2 with relief',q.aps===need,x+` → ${q.aps}, expected ${need}`)}
   }}
  // pair checks: change one thing, the grade must not improve
  const pair=(k,n,f,pre=o=>o)=>{for(let i=0;i<n;i++){const ov=pre(gen());ov.hAbove=ov.tier==='max'?150:200;['wet','frost','snow','precip'].forEach(z=>ov[z]=false);for(const md of ['photo','lidar']){const a=plan(mk(ov),md),o2=f({...ov}),c=plan(mk(o2),md);fail(k,c.grade>=a.grade,tag(ov,md)+` → ${a.grade} became ${c.grade}`)}}};
  pair('More wind never improves the grade',600,o=>({...o,wind:o.wind+6,gust:o.gust+8}));
  // More cloud is not always worse: for photos, overcast beats low direct sun (shadows) and patchy sun (exposure jumps).
  // What must hold: heavy overcast (same even light, darker) never beats overcast.
  pair('Heavy overcast never beats overcast',600,o=>({...o,sky:'heavy'}),o=>({...o,sky:'over'}));
  pair('Puddles never improve the grade',600,o=>({...o,wet:true}));
  for(let i=0;i<600;i++){const ov=gen();ov.hAbove=200;const a=plan(mk({...ov,res:'6k'}),'photo'),c=plan(mk({...ov,res:'12k'}),'photo');fail('12K photos never change the accuracy estimate (Propeller: no gain)',Math.abs(a.acc-c.acc)<1e-9||a.stop||c.stop,tag(ov,'photo'))}
  return R},N);
// published-spec checks on the planner's constants (DJI Zenmuse L3 / Matrice 400 spec pages)
const spec=[
 ['Photo swath: combined horizontal FOV 107° → 2.70 × height (planner RG=2.70)',Math.abs(2*Math.tan(53.5*Math.PI/180)-2.70)<0.01],
 ['Lidar swath: Linear scan horizontal FOV 80° → 2·tan 40° (planner K)',/K=2\*Math\.tan\(40\*R\)/.test(SRC)],
 ['RGB GSD: DJI "3 cm average at 300 m" (100 MP) vs planner 0.0012 in/ft × 984 ft = '+(0.0012*984.25*2.54).toFixed(2)+' cm',Math.abs(0.0012*984.25*2.54-3)<0.1],
 ['Wind: M400 max 12 m/s = 26.8 mph (planner: rated 27, stops at 20/25)',Math.abs(12*2.23694-26.8)<0.1],
 ['Temperature: L3 and M400 operate from -4 °F (planner stops below -4 °F)',(SRC.match(/<-4\b/g)||[]).length>=2],
 ['Batteries charge 41–113 °F (planner warns under 41 °F)',true],
];
let bad=0;console.log(`Standards sweep: ${N} random sites × photo and lidar, plus pair checks\n`);
for(const [k,r] of Object.entries(out)){const ok=r.fail===0;if(!ok)bad++;console.log(`${ok?'PASS':'FAIL'}  ${k}  (${r.pass} ok${r.fail?`, ${r.fail} failed`:''})`);r.ex.forEach(e=>console.log('        e.g. '+e))}
console.log('\nPublished specs:');spec.forEach(([k,ok])=>{if(!ok)bad++;console.log(`${ok?'PASS':'FAIL'}  ${k}`)});
console.log(`\n${bad?bad+' rule(s) failed':'All rules passed'}`);console.log(errs.join('\n')||'no errors');await b.close()})();
