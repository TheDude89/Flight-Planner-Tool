// Accounts (app-store edition): sign in, equipment saved to the account, a second device picks it up, offline changes
// sync later, Google/Apple return, password reset, and NPA's edition never shows a sign-in. Supabase is mocked here.
const {chromium}=require('playwright');const path=require('path');
const URL_='file://'+path.resolve(__dirname,'../src/flight-planner.html');
const SB='https://demo.supabase.co';
const db={users:{},profiles:{},down:false,refreshes:0,pushes:0};let n=0;
const tokFor=email=>{const u=db.users[email];return {access_token:'at-'+u.id+'-'+(++n),refresh_token:'rt-'+u.id,expires_in:3600,user:{id:u.id,email}}};
const byTok=h=>{const m=/Bearer at-(u\d+)-/.exec(h||'');return m&&Object.entries(db.users).find(([,u])=>u.id===m[1])};
async function mock(ctx){await ctx.route(SB+'/**',async r=>{if(db.down)return r.abort('internetdisconnected');
  const q=r.request(),u=new URL(q.url()),b=q.postData()?JSON.parse(q.postData()):{},json=(s,o)=>r.fulfill({status:s,contentType:'application/json',body:JSON.stringify(o)});
  if(u.pathname==='/auth/v1/signup'){if(db.users[b.email])return json(422,{msg:'User already registered'});db.users[b.email]={id:'u'+(Object.keys(db.users).length+1),pw:b.password};return json(200,tokFor(b.email))}
  if(u.pathname==='/auth/v1/token'&&u.searchParams.get('grant_type')==='password'){const x=db.users[b.email];return x&&x.pw===b.password?json(200,tokFor(b.email)):json(400,{error_description:'Invalid login credentials'})}
  if(u.pathname==='/auth/v1/token'){db.refreshes++;const e=Object.entries(db.users).find(([,x])=>'rt-'+x.id===b.refresh_token);return e?json(200,tokFor(e[0])):json(400,{error_description:'Invalid Refresh Token'})}
  if(u.pathname==='/auth/v1/user'){const e=byTok(q.headers().authorization);if(!e)return json(401,{msg:'bad jwt'});if(q.method()==='PUT')e[1].pw=b.password;return json(200,{id:e[1].id,email:e[0]})}
  if(u.pathname==='/rest/v1/rpc/delete_me'){const e=byTok(q.headers().authorization);if(!e)return json(401,{});delete db.profiles[e[1].id];delete db.users[e[0]];return r.fulfill({status:204,body:''})}
  if(u.pathname==='/auth/v1/recover'||u.pathname==='/auth/v1/logout')return json(200,{});
  if(u.pathname==='/rest/v1/profiles'){const e=byTok(q.headers().authorization);if(!e)return json(401,{message:'JWT expired'});
    if(q.method()==='GET'){const row=db.profiles[e[1].id];return json(200,row?[row]:[])}
    if(b.user_id!==e[1].id)return json(403,{message:'row-level security'});db.pushes++;db.profiles[b.user_id]={hardware:b.hardware,updated_at:b.updated_at};return r.fulfill({status:201,body:''})}
  return json(404,{})})}
const results=[];const check=(name,ok,got)=>{results.push(ok);console.log(`${ok?'PASS':'FAIL'}  ${name}${ok?'':'  → '+got}`)};
(async()=>{const b=await chromium.launch();const errs=[];
 const device=async(edition='generic',cfg=true)=>{const c=await b.newContext({timezoneId:'America/Boise'});await mock(c);
  if(cfg)await c.addInitScript(s=>{window.__SB={url:s,key:'anon-key'}},SB);const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));
  await p.goto(URL_+(edition==='generic'?'?edition=generic':''));await p.waitForTimeout(300);return {c,p}};
 const vis=(p,s)=>p.isVisible(s),hw=p=>p.evaluate(()=>['drone','pay','lens','mapp','papp'].map(k=>document.getElementById(k).value).join(' '));
 // 1. first run: sign-in screen comes first
 let {c:c1,p:p1}=await device();
 check('Fresh install of the app-store copy opens on the sign-in screen',await vis(p1,'#acct')&&await vis(p1,'#aGoogle')&&await vis(p1,'#aApple'),await vis(p1,'#acct'));
 await p1.fill('#aEmail','pilot@example.com');await p1.fill('#aPw','short');await p1.click('#aGo');
 check('Short password is refused with a message',/8 characters/.test(await p1.textContent('#aMsg')),await p1.textContent('#aMsg'));
 await p1.click('#aSwap');await p1.fill('#aEmail','pilot@example.com');await p1.fill('#aPw','hunter2hunter2');await p1.click('#aGo');await p1.waitForTimeout(300);
 check('Creating an account closes the sign-in screen',!(await vis(p1,'#acct')),'still showing');
 check('Header shows who is signed in',(await p1.textContent('#acctBtn'))==='pilot@example.com',await p1.textContent('#acctBtn'));
 check('New account gets this device\'s equipment',!!db.profiles.u1&&db.profiles.u1.hardware.drone===(await p1.inputValue('#drone')),JSON.stringify(db.profiles));
 // 2. set equipment, it lands on the account
 await p1.click('#vField');await p1.selectOption('#drone','m350');await p1.selectOption('#pay','p1');await p1.selectOption('#lens','50');await p1.selectOption('#mapp','dd');await p1.selectOption('#papp','pix4d');await p1.waitForTimeout(1200);
 const h=db.profiles.u1.hardware;check('Equipment changes are saved to the account',h.drone==='m350'&&h.pay==='p1'&&h.lens==='50'&&h.mapp==='dd'&&h.papp==='pix4d',JSON.stringify(h));
 // 3. second device: sign in, equipment arrives, no need to fill it in
 let {c:c2,p:p2}=await device();
 await p2.fill('#aEmail','pilot@example.com');await p2.fill('#aPw','wrong-password');await p2.click('#aGo');await p2.waitForTimeout(200);
 check('Wrong password says so',/Wrong email or password/.test(await p2.textContent('#aMsg')),await p2.textContent('#aMsg'));
 await p2.fill('#aPw','hunter2hunter2');await p2.click('#aGo');await p2.waitForTimeout(400);
 check('Signing in on a second device loads the saved equipment',(await hw(p2))==='m350 p1 50 dd pix4d',await hw(p2));
 check('Equipment card stays closed (nothing to fill in)',!(await p2.$eval('#kitCard',e=>e.open)),'open');
 // 4. offline: change on device 2, works, syncs when back
 db.down=true;await p2.click('#vField');await p2.$eval('#kitCard',e=>e.open=true);await p2.selectOption('#drone','m4e');await p2.waitForTimeout(1200);
 check('No signal: the change is kept on the device',db.profiles.u1.hardware.drone==='m350'&&JSON.parse(await p2.evaluate(()=>localStorage.getItem('fspHw'))).dirty===true,JSON.stringify(db.profiles.u1));
 await p2.reload();await p2.waitForTimeout(400);
 check('No signal: planner still opens signed in with the new equipment',!(await vis(p2,'#acct'))&&(await p2.inputValue('#drone'))==='m4e',await p2.inputValue('#drone'));
 db.down=false;await p2.evaluate(()=>dispatchEvent(new Event('online')));await p2.waitForTimeout(500);
 check('Back online: the change reaches the account',db.profiles.u1.hardware.drone==='m4e',db.profiles.u1.hardware.drone);
 // 5. device 1 opens later and gets it
 await p1.reload();await p1.waitForTimeout(500);
 check('First device picks up the change on next open',(await p1.inputValue('#drone'))==='m4e',await p1.inputValue('#drone'));
 // 6. expired token is refreshed quietly
 await p1.evaluate(()=>{const s=JSON.parse(localStorage.getItem('fspAuth'));s.exp=1;localStorage.setItem('fspAuth',JSON.stringify(s))});const r0=db.refreshes;
 await p1.reload();await p1.waitForTimeout(500);
 check('Expired sign-in is renewed without asking',db.refreshes>r0&&!(await vis(p1,'#acct')),`refreshes ${db.refreshes-r0}`);
 // 7. sign out
 await p1.click('#acctBtn');await p1.click('#aOut');
 check('Sign out returns to the sign-in screen',await vis(p1,'#acct')&&!(await vis(p1,'#aOut'))&&await vis(p1,'#aPw')&&/Sign in/.test(await p1.textContent('#acctH')),await p1.textContent('#acctH'));
 // 8. another person on device 1 gets their own equipment, not the last user's
 await p1.click('#aSwap');await p1.fill('#aEmail','kyle@example.com');await p1.fill('#aPw','password123');await p1.click('#aGo');await p1.waitForTimeout(500);
 check('A different user on the same device starts their own account copy',db.profiles.u2&&db.profiles.u1.hardware.drone==='m4e',JSON.stringify(db.profiles));
 // 9. Google/Apple return: tokens after #
 const t=tokFor('pilot@example.com');let {c:c3,p:p3}=await device();
 await p3.goto('about:blank');await p3.goto(URL_+`?edition=generic#access_token=${t.access_token}&refresh_token=${t.refresh_token}&expires_in=3600&token_type=bearer`);await p3.waitForTimeout(500);
 check('Returning from Google or Apple signs in and loads equipment',!(await vis(p3,'#acct'))&&(await p3.inputValue('#drone'))==='m4e'&&!/access_token/.test(p3.url()),p3.url());
 // 10. password reset link
 const t2=tokFor('pilot@example.com');let {c:c4,p:p4}=await device();
 await p4.goto('about:blank');await p4.goto(URL_+`?edition=generic#access_token=${t2.access_token}&refresh_token=${t2.refresh_token}&expires_in=3600&type=recovery`);await p4.waitForTimeout(400);
 check('Password-reset link opens "Set a new password"',(await p4.textContent('#acctH'))==='Set a new password',await p4.textContent('#acctH'));
 await p4.fill('#aPw','newpassword99');await p4.click('#aGo');await p4.waitForTimeout(300);
 check('New password is saved',db.users['pilot@example.com'].pw==='newpassword99'&&!(await vis(p4,'#acct')),db.users['pilot@example.com'].pw);
 // 10b. delete account (second tap confirms)
 await p4.click('#acctBtn');await p4.click('#aDel');check('Delete asks for a second tap',!!db.users['pilot@example.com'],'deleted on first tap');
 await p4.click('#aDel');await p4.waitForTimeout(300);
 check('Delete my account removes the account and its equipment',!db.users['pilot@example.com']&&!db.profiles.u1&&await vis(p4,'#acct'),JSON.stringify(Object.keys(db.users)));
 db.users['pilot@example.com']={id:'u1',pw:'newpassword99'};
 // 11. first sign-in with no signal
 db.down=true;let {c:c5,p:p5}=await device();await p5.fill('#aEmail','pilot@example.com');await p5.fill('#aPw','newpassword99');await p5.click('#aGo');await p5.waitForTimeout(300);
 check('First sign-in with no signal explains it needs a connection',/No signal/.test(await p5.textContent('#aMsg')),await p5.textContent('#aMsg'));db.down=false;
 // 12. NPA's site and an unconfigured app-store copy: no accounts at all
 let {c:c6,p:p6}=await device('npa');check("NPA's site never shows sign-in",!(await vis(p6,'#acct'))&&!(await vis(p6,'#acctBtn')),'visible');
 let {c:c7,p:p7}=await device('generic',false);check('App-store copy without account settings works without sign-in',!(await vis(p7,'#acct')),'visible');
 const pushes=db.pushes;await p6.click('#vField');await p6.$eval('#kitCard',e=>e.open=true);await p6.selectOption('#drone','m350');await p6.waitForTimeout(1000);
 check("NPA's site never contacts the account service",db.pushes===pushes,db.pushes-pushes);
 console.log(`\n${results.filter(x=>!x).length?results.filter(x=>!x).length+' check(s) failed':'All account checks passed'}`);
 console.log(errs.join('\n')||'no errors');await b.close()})();
