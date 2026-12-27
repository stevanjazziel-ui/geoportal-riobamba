"""Independent precipitation verification, UTC-5. No parameter fitting."""
import json, math, os, statistics as stats, datetime as dt, urllib.request
from pathlib import Path
from collections import Counter
TZ=dt.timezone(dt.timedelta(hours=-5))
DAY=dt.timedelta(days=1)
sites={'M1036':(63427,'16','Riobamba Politécnica'),'M5195':(66361,'16','ESPOCH'),'M5197':(66362,'09','Quimiag'),'M5199':(66366,'06','Tunshi')}
root=Path(__file__).resolve().parent
def windows(records,first,last):
    values={}
    for row in records:
        t=dt.datetime.fromisoformat(row['date'].replace('Z','+00:00'))
        if t.tzinfo is None:continue
        t=t.astimezone(TZ)
        x=row.get('value')
        if t.minute or t.second or t.microsecond:continue
        values[t]=x if t not in values and type(x) in (int,float) and math.isfinite(x) and 0<=x<=300 else None
    totals={}
    for i in range((last-first).days):
        day=first+i*DAY
        start=dt.datetime.combine(day,dt.time(7),TZ)
        a=[values.get(start+dt.timedelta(hours=h)) for h in range(1,25)]
        if None not in a:totals[str(day)]=round(sum(a),3)
    return totals
def score(pairs):
    if not pairs:return {'n':0}
    errors=[p-y for p,y,_ in pairs]
    result=dict(n=len(errors),mae=stats.mean(map(abs,errors)),bias=stats.mean(errors),rmse=math.sqrt(stats.mean(x*x for x in errors)),dry=stats.mean(y for _,y,_ in pairs))
    for limit in (1,20):
        t=Counter((int(hit if limit==20 else p>=limit),int(y>=limit)) for p,y,hit in pairs)
        result['event'+str(limit)]={'hit':t[1,1],'miss':t[0,1],'false':t[1,0],'negative':t[0,0]}
    return {k:round(v,3) if type(v)==float else v for k,v in result.items()}
def load(path):
    text=path.read_text(encoding='utf8').strip()
    return json.loads(text.split('=',1)[1][:-1])
def gauge(id,first,last):
    body=json.dumps(dict(id_estacion=id,start_date=str(first),end_date=str(last))).encode()
    req=urllib.request.Request('https://inamhi.gob.ec/api_visor/station_data_automaticas/get_precipitation/',body,headers={'Content-Type':'application/json','User-Agent':'Mozilla/5.0 (compatible, Riobamba precipitation verification)','Origin':'https://inamhi.gob.ec','Referer':'https://inamhi.gob.ec/visor/'})
    with urllib.request.urlopen(req,timeout=12) as res:data=json.load(res)
    sensors=[s for s in data['series'] if s['code']=='017140801h' and s['units']=='mm' and s['measure_type']=='SUM']
    if len(sensors)!=1:raise ValueError('Sensor incompatible')
    return windows(sensors[0]['data'],first,last)
def verify():
    now=dt.datetime.now(TZ);today=now.date()
    last=today if now.hour>=8 else today-DAY
    first=last-13*DAY
    path=root/'control.json'
    state=json.loads(path.read_text(encoding='utf8')) if path.exists() else {}
    if os.getenv('GITHUB_ACTIONS')=='true':
        try:
            with urllib.request.urlopen('https://stevanjazziel-ui.github.io/geoportal-riobamba/impacto/control.json?prev='+str(int(now.timestamp())),timeout=20) as res:
                saved=json.load(res)
            if saved['updated']>state.get('updated',''):state=saved
        except Exception as e:
            print('::warning::Historial remoto no disponible',type(e).__name__)
            print('Se conserva la copia local disponible.')
    records=state.setdefault('issued',{})
    p=load(root/'pronostico.js')
    checked=dt.datetime.fromisoformat(p['checked']).astimezone(TZ)
    if 0<=(now-checked).total_seconds()<3600:
        for lead,date in enumerate(p['time'],1):
            if dt.datetime.combine(dt.date.fromisoformat(date),dt.time(7),TZ)<=now:continue
            key=date+'_'+str(lead)
            r={code:p['zones'][zone]['days'][lead-1] for code,(_,zone,_) in sites.items()}
            if key not in records or records[key]['issued']<p['checked']:
                records[key]={'issued':p['checked'],'forecast':r}
    report={}
    for code,(id,zone,name) in sites.items():
        obs=state.setdefault('observations',{}).setdefault(code,{})
        try:
            values=gauge(id,first,last)
            status='completa' if len(values)==13 else 'incompleta'
            if len(values)>=7 and not any(values.values()):status='solo ceros'
            for i in range(13):obs.pop(str(first+i*DAY),None)
            obs.update(values)
        except Exception as exc:
            print('::warning::',code,type(exc).__name__)
            values={};status='sin conexión'
        report[code]=dict(name=name,status=status,complete=len(values),last=values.get(str(last-DAY)),scores=[])
        for lead in range(1,6):
            pairs=[]
            for date,y in sorted(obs.items()):
                entry=records.get(date+'_'+str(lead))
                if not entry or code not in entry.get('forecast',{}):continue
                pred=entry['forecast'][code]
                if dt.datetime.fromisoformat(entry['issued'])>=dt.datetime.fromisoformat(date+'T07:00:00-05:00'):continue
                pairs.append((pred['mm'],y,2*pred['votes']>=pred['n']))
            report[code]['scores'].append(score(pairs))
    for table in [records,*state['observations'].values()]:
        for k in list(table):
            if k[:10]<str(today-730*DAY):del table[k]
    state.update(updated=now.isoformat(timespec='minutes'),stations=report,last=str(last-DAY))
    temp=path.with_suffix('.tmp')
    temp.write_text(json.dumps(state,ensure_ascii=True,allow_nan=False,separators=(',',':')),encoding='utf8')
    temp.replace(path)
    (root/'control.js').write_text('window.control='+json.dumps({k:state[k] for k in ('stations','updated','last')},allow_nan=False)+';',encoding='utf8')
    print([(k,v['status'],v['complete'],v['last']) for k,v in report.items()])
if __name__=='__main__':verify()
