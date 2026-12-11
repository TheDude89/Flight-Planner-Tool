# Builds the installable app from the planner source: python3 build.py <planner.html>
import sys,re,time,pathlib
src=pathlib.Path(sys.argv[1]).read_text()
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
pathlib.Path('index.html').write_text(out)
sw=pathlib.Path('sw.template.js').read_text().replace('__VER__',ver)
pathlib.Path('sw.js').write_text(sw)
print('built',ver)
