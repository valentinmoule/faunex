import json,sys,glob,pandas as pd,unicodedata,re
d=pd.read_csv('bench.csv').set_index('id')
def bi(s):
    p=str(s or '').lower().split(); return ' '.join(p[:2]) if len(p)>=2 else ' '.join(p)
def fold(s): return re.sub(r'[^a-z]+',' ',unicodedata.normalize('NFD',str(s or '').lower()).encode('ascii','ignore').decode()).strip()
def ok(r,row): return bi(r.get('sci'))==bi(row.scientific_name) or fold(r.get('name'))==fold(row.animal_name)
out={}
for f in sorted(glob.glob('res-*.json')):
    R=json.load(open(f)); s={'error':[0,0],'correct':[0,0]}; ms=[]; conf_wrong=0; hi_wrong=0;hi=0
    for i,r in R.items():
        if i not in d.index or r.get('error'): continue
        row=d.loc[i]; k=ok(r,row); s[row.kind][0]+=k; s[row.kind][1]+=1; ms.append(r['ms'])
        if (r.get('conf') or 0)>=85: hi+=1; hi_wrong+= (not k)
        out.setdefault(f,{})[i]=k
    ms.sort()
    print(f"{f:45s} erreurs corrigées {s['error'][0]}/{s['error'][1]}  justes gardées {s['correct'][0]}/{s['correct'][1]}  total {s['error'][0]+s['correct'][0]}  p50 {ms[len(ms)//2] if ms else 0}ms p90 {ms[int(len(ms)*.9)] if ms else 0}ms  sûr-mais-faux {hi_wrong}/{hi}")
json.dump(out,open('scores.json','w'))
