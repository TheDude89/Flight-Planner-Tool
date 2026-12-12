# Builds demo/preflight-demo.html from the planner source for review before rollout.
# Standalone: no manifest, no service worker, separate from index.html/sw.js.
import pathlib,re,subprocess
root=pathlib.Path(__file__).resolve().parent.parent
src=(root/'src/flight-planner.html').read_text()
sha=subprocess.check_output(['git','rev-parse','--short','HEAD'],cwd=root).decode().strip()
body=re.sub(r'<meta name="claude:[^>]*>\n?','',src)
title=re.search(r'<title>.*?</title>',body).group(0)
body=body.replace(title,'<title>DEMO · Flight Settings Planner</title>',1)
head='<!doctype html><html lang="en"><head><meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="robots" content="noindex">\n'
i=body.index('</style>')+len('</style>')
banner='<div style="background:#b25e00;color:#fff;font:600 14px Inter,system-ui,sans-serif;text-align:center;padding:8px 12px">DEMO of the Pre-flight tab, branch build '+sha+'. Not the live planner; nothing here changes the installed app.</div>\n'
(root/'demo/preflight-demo.html').write_text(head+body[:i]+'\n</head><body>\n'+banner+body[i:]+'\n</body></html>\n')
print('built demo from',sha)
