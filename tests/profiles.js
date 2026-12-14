// Profile sweep: every drone / payload / app combination through plan(), checked against that kit's own published
// limits, plus a check that brand names (Propeller, FlightHub 2, L3, M400, TB100, AeroPoints, lidar) only appear in
// plans that use them. The default kit (M400 + L3, FlightHub 2, Propeller) is covered by tests/standards.js.
const {chromium}=require('playwright');
const N=+(process.env.N||300);
(async()=>{const b=await chromium.launch();const p=await b.newPage({timezoneId:'America/Boise'});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+require('path').resolve(__dirname,'../src/flight-planner.html')+'?test');await p.waitForTimeout(300);
const out=await p.evaluate(N=>{const {plan,mk,rows,DRONES}=window.__fsp;
  let seed=777;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648,pick=a=>a[Math.floor(rnd()*a.length)];
  const R={},fail=(k,ok,ex)=>{const r=R[k]=R[k]||{pass:0,fail:0,ex:[]};if(ok)r.pass++;else{r.fail++;if(r.ex.length<3)r.ex.push(ex)}};
  const KITS=[];for(const [d,dr] of Object.entries(DRONES))for(const pay of dr.pay||[''])for(const lens of pay==='p1'?['24','35','50']:['35'])KITS.push({drone:d,pay,lens});
  const TER=['flat','rolling','mountain','pit','piles','corridor'],REL={flat:[0,10],rolling:[20,40,80],mountain:[150,300],pit:[60,100,200],piles:[20,40,60],corridor:[10,60]};
  const WIND=[[0,0],[5,9],[10,15],[14,19],[16,21],[19,24],[21,24],[12,26],[25,30]];
  const WHEN=[['2026-12-10','12:00'],['2026-12-10','15:30'],['2027-06-21','13:00'],['2027-06-21','19:30'],['2027-03-20','10:00']];
  let combos=0;
  for(const kit of KITS)for(const mapp of ['fh2','pilot2','dd','pix4d'])for(const papp of ['propeller','dd','pix4d','other']){combos++;
   for(let i=0;i<N;i++){const terrain=pick(TER),[day,time]=pick(WHEN),[wind,gust]=pick(WIND),rl=pick(REL[terrain]);
    const ov={...kit,mapp,papp,batt:DRONES[kit.drone].batt,terrain,acres:pick([3,25,150,600]),clen:pick([800,8000]),cwid:pick([40,300]),relief:rl,relief2:rl,day,time,wind,gust,wdir:pick(['','N','W']),
      sky:pick(['clear','partly','over','heavy','smoke']),temp:pick([-10,10,20,35,60,100,110]),tier:pick(['prod','max']),veg:pick(['bare','light','heavy']),res:pick(['6k','12k']),
      wet:rnd()<0.1,frost:rnd()<0.1,snow:rnd()<0.04,precip:rnd()<0.04,isoCap:pick(['400','800','1600']),tsto:pick([0,20]),ovP:pick(['70','75','80']),ovL:pick(['50','60','70']),minT:pick([8,10,12,15])};ov.hAbove=ov.tier==='max'?150:200;
    for(const md of ['photo','lidar']){const I=mk(ov),K=I.kit,q=plan(I,md),x=`${K.name} ${mapp}/${papp} ${md} ${terrain} ${ov.day} ${ov.time} ${ov.sky} wind ${wind}/${gust} ${ov.temp}F`;
     fail('Photo-only kits never plan lidar',K.lid||!q.lid,x);
     fail("Too windy for this drone (its own stop limits) is always Do not fly",!(q.wm>K.W.stop+0.5||q.gw>K.W.gstop+0.5)||q.stop,x+` → ${q.wm.toFixed(1)}/${q.gw.toFixed(1)} vs ${K.W.stop}/${K.W.gstop}`);
     fail('Outside the kit\'s temperature rating is always Do not fly',!(ov.temp<K.minF||ov.temp>K.maxF)||q.stop,x+` (rated ${K.minF} to ${K.maxF})`);
     fail('Snow or falling precipitation is always Do not fly',!(ov.snow||ov.precip)||q.stop,x);
     fail('Puddles or frost: never better than Fair',!(ov.wet||ov.frost)||q.grade>=4,x);
     const text=[...q.w.map(w=>w[1]),...q.steps,...rows(q,{...I,tf:q.I.tf,depth:q.I.depth}).map(r=>r[0]+' '+r[1])].join(' | ');
     const leak=(word,ok)=>fail(`"${word}" only appears when the kit uses it`,ok||!text.includes(word),x+' → '+(text.match(new RegExp('[^|]{0,60}'+word+'[^|]{0,40}'))||[''])[0]);
     leak('Propeller',papp==='propeller');leak('FlightHub',mapp==='fh2');leak('AeroPoint',papp==='propeller');leak('M400',kit.drone==='m400');leak('TB100',kit.drone==='m400');
     leak('L3',K.pay==='l3');leak('Pilot 2',mapp==='pilot2');leak('lidar',!!K.lid);leak('laser',!!K.lid);leak('LiDAR',!!K.lid);
     if(q.stop)continue;
     fail('Flight speed is positive and finite',q.v>0&&isFinite(q.v)&&isFinite(q.time),x);
     fail('Every battery leg reaches the minimum flight time (or says why not)',q.leg>=I.minT-0.05||q.short||q.w.some(w=>w[0]==='r'||/short|minimum/i.test(w[1])),x+` → ${q.sets} legs of ${q.leg.toFixed(1)} min`);
     if(!q.lid){const shot=I.shot>0?I.shot:K.cam.shot;
      fail('Photo overlap stays between 70/70 and 85/85',q.side>=70&&q.fwd>=70&&q.side<=85&&q.fwd<=85,x);
      fail('Photo overlap never below the starting overlap you chose',q.fwd>=+ov.ovP,x+` → ${q.fwd} vs ${ov.ovP}`);
      fail("Photo speed never beats the camera's fastest photo interval",q.v*1.4667<=q.r.al/shot+0.06,x+` → ${q.v} mph, ${q.r.al.toFixed(1)} ft per ${shot} s`);
      fail('Photo blur stays at or under the limit',q.blur<=q.blurLim+0.02||q.v<=6,x+` → ${q.blur.toFixed(2)} px`);
      fail('Shutter 1/800 to 1/2000 (mechanical max on every listed camera)',q.sh>=800&&q.sh<=2000,x)}
     else{fail('Lidar overlap is 50% side (or more), 80% forward',q.side>=50&&q.fwd===80,x);
      fail('Lidar side overlap never below the one you chose',q.side>=+ov.ovL,x+` → ${q.side} vs ${ov.ovL}`);
      fail("Lidar stays within the payload's height limit",q.hFloor<=K.lid.maxFt+0.5,x+` → ${Math.round(q.hFloor)} ft`);
      fail('Lidar point density meets the minimum',q.dens>=I.target-0.01||q.w.some(w=>w[0]==='r'),x)}
     if(papp!=='propeller')fail('Ground control: at least 5 points outside Propeller',q.aps>=5,x+` → ${q.aps}`);
    }}}
  return {R,combos,kits:KITS.length}},N);
// On-screen pass: draw every kit in both modes through the real form, so render errors show up too.
await p.click('#vField').catch(()=>{});
const kits=await p.evaluate(()=>{const {DRONES}=window.__fsp,K=[];for(const [d,dr] of Object.entries(DRONES))for(const pay of dr.pay||[''])for(const lens of pay==='p1'?['24','35','50']:['35'])K.push([d,pay,lens]);return K});
for(const [d,pay,lens] of kits)for(const m of ['#mPho','#mLid']){const e0=errs.length;
 await p.selectOption('#drone',d);if(pay)await p.selectOption('#pay',pay);if(pay==='p1')await p.selectOption('#lens',lens);
 if(await p.isVisible(m))await p.click(m);await p.waitForTimeout(30);
 if(errs.length>e0)errs.push(`  ↑ on screen: ${d} ${pay} ${pay==='p1'?lens+' mm ':''}${m.slice(2)}`)}
console.log(`On screen: ${kits.length} kits drawn in photo and lidar mode`);
let bad=0;console.log(`Profile sweep: ${out.kits} kits × 4 mission apps × 4 processing apps = ${out.combos} combinations × ${N} sites × photo and lidar\n`);
for(const [k,r] of Object.entries(out.R)){const ok=r.fail===0;if(!ok)bad++;console.log(`${ok?'PASS':'FAIL'}  ${k}  (${r.pass} ok${r.fail?`, ${r.fail} failed`:''})`);r.ex.forEach(e=>console.log('        e.g. '+e))}
console.log(`\n${bad?bad+' rule(s) failed':'All rules passed'}`);console.log(errs.join('\n')||'no errors');await b.close()})();
