# Builds the installable app from the planner source: python3 build.py <planner.html>
# NPA's copy goes to the repo root (index.html, sw.js), the live site. With --generic it builds the app-store
# edition (no NPA places or equipment, asked on first run) into app/ instead and leaves the live site alone.
import sys,re,time,pathlib,json,shutil
gen='--generic' in sys.argv
src=pathlib.Path([a for a in sys.argv[1:] if not a.startswith('--')][0]).read_text()
if gen:
    a="||'npa';"
    assert src.count(a)==1,'edition switch not found'
    src=src.replace(a,"||'generic';")
    # accounts: supabase.json holds {"url": "https://<project>.supabase.co", "key": "<anon public key>"} (public by design)
    cfg=pathlib.Path('supabase.json')
    if cfg.exists():
        c=json.loads(cfg.read_text());a2="window.__SB||{url:'',key:''}"
        assert src.count(a2)==1,'account config not found'
        src=src.replace(a2,'window.__SB||'+json.dumps({'url':c['url'],'key':c['key']}))
    else: print('note: no supabase.json, so the app-store copy has no sign-in')
outdir=pathlib.Path('app' if gen else '.')
outdir.mkdir(exist_ok=True)
ver=time.strftime('%Y%m%d-%H%M%S')
head='''<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#0c1e4f">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Flight Planner">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon-192.png"><link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<style>html,body{margin:0}</style>
'''
tail='''
<div id="upd" style="position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:#0c1e4f;color:#fff;font:600 14px Inter,system-ui,sans-serif;padding:10px 16px;border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.25);z-index:99;display:none">Planner updated</div>
<script>
if('serviceWorker' in navigator){
  navigator.serviceWorker.register('sw.js').then(r=>{setInterval(()=>r.update(),15*60*1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update()})});
  let had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had){had=true;return}const u=document.getElementById('upd');u.style.display='block';setTimeout(()=>location.reload(),1200)});
}
</script>
<p style="text-align:center;font:12px Inter,system-ui,sans-serif;color:#8a93a8;margin:0 0 24px">Version '''+ver+'''</p>
'''
# drop the artifact-only meta tags, keep the rest of the page
body=re.sub(r'<meta name="claude:[^>]*>\n?','',src)
title=re.search(r'<title>.*?</title>',body).group(0)
body=body.replace(title,'',1)
out=head+title+'\n'+body.split('<style>',1)[0]+'<style>'+body.split('<style>',1)[1]
# move everything after </style> into body
i=out.index('</style>')+len('</style>')
out=out[:i]+'\n</head><body>\n'+out[i:]+tail+'</body></html>\n'
(outdir/'index.html').write_text(out)
sw=pathlib.Path('sw.template.js').read_text().replace('__VER__',ver)
(outdir/'sw.js').write_text(sw)
if gen:
    m=json.loads(pathlib.Path('manifest.webmanifest').read_text())
    m['description']='Drone mapping settings and go/no-go: height, speed, overlap, camera, wind and weather for DJI survey drones.'
    (outdir/'manifest.webmanifest').write_text(json.dumps(m,indent=2)+'\n')
    shutil.copytree('icons',outdir/'icons',dirs_exist_ok=True,ignore=shutil.ignore_patterns('*.py','source','store'))
    (outdir/'data').mkdir(exist_ok=True)
    for f in ('us-towns.txt','LICENSE-us-towns.txt'):shutil.copy(pathlib.Path('data')/f,outdir/'data'/f)
print('built',ver)
