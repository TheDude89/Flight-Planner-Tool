# Builds data/us-towns.txt, the offline US town list for "Find a town" in Pre-flight.
# Source: US Cities Database by Kelvin S. do Prado, MIT License (https://github.com/kelvins/US-Cities-Database).
# Big cities (the 1,000 largest, so "Austin" finds Austin, TX before tiny towns): plotly/datasets
# us-cities-top-1k.csv, MIT License (https://github.com/plotly/datasets). Marked with * after the name.
# Run: python3 tools/make-towns.py  (downloads about 1.8 MB)
# Format: STATE=Name,lat*100,lon*100;Name*,...|STATE=...  (0.01 degree is about 1 km: plenty for forecasts and airports)
import csv,io,urllib.request,pathlib
URL='https://raw.githubusercontent.com/kelvins/US-Cities-Database/main/csv/us_cities.csv'
rows=list(csv.DictReader(io.StringIO(urllib.request.urlopen(URL).read().decode('utf-8'))))
BIG='https://raw.githubusercontent.com/plotly/datasets/master/us-cities-top-1k.csv'
NAMES={}
for r in rows:NAMES[r['STATE_NAME']]=r['STATE_CODE']
import re
norm=lambda t:re.sub(r'\bst\b','saint',re.sub(r'[^a-z0-9]+',' ',t.lower())).strip()
ALIAS={'Boise City':'Boise','San Buenaventura (Ventura)':'Ventura','Athens-Clarke County':'Athens','Augusta-Richmond County':'Augusta',
       'Lexington-Fayette':'Lexington','Weymouth Town':'Weymouth','Barnstable Town':'Barnstable'}
bigrows=[(ALIAS.get(r['City'].strip(),r['City'].strip()),NAMES.get(r['State'].strip()),float(r['lat']),float(r['lon'])) for r in csv.DictReader(io.StringIO(urllib.request.urlopen(BIG).read().decode('utf-8')))]
big={(norm(c),s) for c,s,_,_ in bigrows}
seen={}
for r in rows:
    k=(r['CITY'].strip(),r['STATE_CODE'])
    if k in seen and seen[k]['COUNTY']:continue   # a few towns are listed twice; keep the one with a county
    seen[k]=r
by={}
for (c,s),r in seen.items():
    by.setdefault(s,[]).append((c.replace(';',' ').replace('|',' ').replace(',',' ').replace('=',' '),round(float(r['LATITUDE'])*100),round(float(r['LONGITUDE'])*100)))
have={(norm(c),s) for s,L in by.items() for c,_,_ in L}
added=[(c,s) for c,s,la,lo in bigrows if (norm(c),s) not in have and not by.setdefault(s,[]).append((c,round(la*100),round(lo*100)))]
print(len(added),'big cities the town list lacked, added:',', '.join(f'{c} {s}' for c,s in added[:12]),'...')
txt='|'.join(s+'='+';'.join(f'{c}{"*" if (norm(c),s) in big else ""},{a},{b}' for c,a,b in sorted(by[s])) for s in sorted(by))
print(sum(t.count('*') for t in [txt]),'big cities marked')
pathlib.Path('data/us-towns.txt').write_text(txt)
print(len(seen),'towns,',len(txt)//1024,'KB')
