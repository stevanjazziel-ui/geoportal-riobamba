from pathlib import Path
import json, re, subprocess, datetime as dt, os, sys
root=Path(__file__).resolve().parent
base='https://dejuradop.github.io/Escenarios-de-Impacto-Basado-en-Pronosticos/landa/'
weather='https://api.open-meteo.com/v1/forecast?latitude=-1.67&longitude=-78.65&daily=precipitation_sum&timezone=America%2FGuayaquil&forecast_days=5'
def fetch(url):
    return subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','35',url]).decode('utf8')
def scenario():
    html=fetch(base)
    dates=re.search(r'class="cab-t">.*?<p>(.*?)</p>',html,re.S)
    period=' '.join(re.sub('<[^>]+>',' ',dates[1]).split())
    geo=json.loads(fetch(base+'data/cantones.json'))
    sites=json.loads(fetch(base+'data/asistencia.json'))['sitios']
    rio=next(f['properties'] for f in geo['features'] if f['properties']['cc']=='0601')
    if rio['c']!='Riobamba' or not sites or not all(k in rio for k in 'dm ev api km2_inund_alta km2_mm_alta expuestas pob_ais lluvia_5d_mm'.split()):
        raise ValueError('Formato de LANDA incompatible')
    return dict(geo=geo,sites=sites,period=period)
def forecast():
    d=json.loads(fetch(weather))['daily']
    if len(d['time'])!=5 or len(d['precipitation_sum'])!=5 or d['time'][0]!=str(dt.date.today()):
        raise ValueError('Pronóstico incompleto o vencido')
    return d
errors=[]
for name,load in [('scenario',scenario),('forecast',forecast)]:
    try:
        data=load()
        data['checked']=dt.datetime.now().astimezone().isoformat(timespec='minutes')
        dest=root/(name+'.js')
        tmp=root/(name+str(os.getpid())+'.tmp')
        tmp.write_text('window.'+name+'='+json.dumps(data,separators=(',',':'),allow_nan=False)+';',encoding='utf8')
        tmp.replace(dest)
    except Exception as exc:
        errors.append(name+' '+str(exc))
        print('::warning::No se pudo actualizar '+name)
        try:
            saved=fetch('https://stevanjazziel-ui.github.io/geoportal-riobamba/impacto/'+name+'.js')
            prefix='window.'+name+'='
            if not saved.startswith(prefix) or not saved.endswith(';'):
                raise ValueError('Respuesta inesperada')
            old=json.loads(saved[len(prefix):-1])
            dest=root/(name+'.js')
            bundled=json.loads(dest.read_text(encoding='utf8')[len(prefix):-1])
            if old['checked'] > bundled['checked']:
                dest.write_text(prefix+json.dumps(old,allow_nan=False)+';',encoding='utf8')
        except Exception:
            print('::warning::Se conserva la copia inicial de '+name)
(root/'estado.txt').write_text(str(dt.datetime.now())+' '+(' | '.join(errors) or 'OK'),encoding='utf8')
sys.exit(int(len(errors)==2))
