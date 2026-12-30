"""Pronóstico parroquial independiente. Python 3.10+ y curl."""
import datetime as dt, json, math, statistics, subprocess, sys, os
from pathlib import Path
from urllib.parse import urlencode
root=Path(__file__).resolve().parent
models='gfs_seamless,ecmwf_ifs025,icon_seamless,gem_seamless,ukmo_seamless,meteofrance_seamless'.split(',')
def total(series):
    if len(series)==24 and all(type(x) in (float,int) and math.isfinite(x) and x>=0 for x in series):
        return round(sum(series),3)
def civil_day(hourly, start):
    # Open-Meteo etiqueta el final de la hora. 01:00 ... 00:00 del día siguiente.
    complete = []
    for model in models:
        series = hourly.get('precipitation_'+model, [])[start:start+24]
        if total(series) is not None:
            complete.append([round(sum(series[k:k+6]), 3) for k in range(0, 24, 6)])
    if len(complete) < 3:
        return None
    return dict(n=len(complete), periods=[
        dict(mm=round(statistics.mean(part), 4), wet=sum(x >= 0.1 for x in part))
        for part in zip(*complete)
    ])

def chances(item, row, day):
    # ECMWF IFS 0.25°, control y 50 perturbaciones. Se exige el conjunto completo.
    if (item['utc_offset_seconds'] != -18000 or abs(item['latitude']-row['lat']) > .3
            or abs(item['longitude']-row['lon']) > .3):
        raise ValueError('Ubicación u hora del conjunto incompatible')
    h = item['hourly']
    keys = ['rain'] + [f'rain_member{i:02}' for i in range(1,51)]
    if any(item['hourly_units'].get(k) != 'mm' for k in keys):
        raise ValueError('Faltan miembros o unidades de lluvia')
    start = dt.datetime.combine(day, dt.time(1))
    offset = h['time'].index(start.isoformat(timespec='minutes'))
    expected = [(start+dt.timedelta(hours=i)).isoformat(timespec='minutes') for i in range(120)]
    if h['time'][offset:offset+120] != expected:
        raise ValueError('Fechas de lluvia incompatibles')
    result = []
    for j in range(offset, offset+120, 6):
        samples = [h[k][j:j+6] for k in keys]
        if any(len(a)!=6 or any(type(x) not in (float,int) or not math.isfinite(x) or x<0 for x in a) for a in samples):
            result.append(None)
        else:
            result.append(sum(round(sum(a), 6) >= 0.1 for a in samples))
    return result

def add_chances(group, output, day):
    params = {k:','.join(str(r[j]) for r in group) for k,j in [('latitude','lat'),('longitude','lon')]}
    params.update(hourly='rain', models='ecmwf_ifs025', timezone='America/Guayaquil', forecast_days=7)
    url = 'https://ensemble-api.open-meteo.com/v1/ensemble?'+urlencode(params,safe=',')
    items = json.loads(subprocess.check_output(['curl.exe' if os.name=='nt' else 'curl','-fsSL','--retry','1','--max-time','35',url],timeout=80))
    if len(items)!=len(group):
        raise ValueError('Cobertura incompleta del conjunto')
    for idx,(row,item) in enumerate(zip(group,items)):
        if item.get('location_id',idx)!=idx:
            raise ValueError('Punto desordenado')
        counts = chances(item,row,day)
        for i,a in enumerate(output['zones'][row['cc']]['civil']):
            if a:
                for k,part in enumerate(a['periods']):
                    part['rainMembers'] = counts[i*4+k]

def run():
    now=dt.datetime.now(dt.timezone(dt.timedelta(hours=-5)))
    day=now.date()+dt.timedelta(days=int(now.hour>=7))
    rows=[f['properties'] for f in json.loads((root/'territorio.js').read_text(encoding='utf8').split('=',1)[1].rstrip(';\n'))['features']]
    output={'checked':now.isoformat(timespec='minutes'),'time':[str(day+dt.timedelta(days=i)) for i in range(5)],'zones':{},'models':models}
    for offset in range(0,len(rows),8):
        group=rows[offset:offset+8]
        params={k:','.join(str(r[j]) for r in group) for k,j in [('latitude','lat'),('longitude','lon')]}
        params.update(hourly='precipitation,soil_moisture_0_to_1cm',models=','.join(models),timezone='America/Guayaquil',past_days=1,forecast_days=7)
        url='https://api.open-meteo.com/v1/forecast?'+urlencode(params,safe=',')
        items=json.loads(subprocess.check_output(['curl.exe' if os.name=='nt' else 'curl','-fsSL','--retry','2','--max-time','50',url],timeout=160))
        if len(items)!=len(group):raise ValueError('Cobertura parcial')
        for r,item in zip(group,items):
            h=item['hourly']
            if item['utc_offset_seconds']!=-18000 or abs(item['latitude']-r['lat'])>.3 or abs(item['longitude']-r['lon'])>.3:raise ValueError('Ubicación u hora incompatible')
            expected=[(dt.datetime.combine(now.date()-dt.timedelta(days=1),dt.time())+dt.timedelta(hours=i)).isoformat(timespec='minutes') for i in range(192)]
            if h['time']!=expected:raise ValueError('Cronología incompleta, duplicada o desplazada')
            if any(item['hourly_units'].get('precipitation_'+m)!='mm' for m in models if 'precipitation_'+m in h):raise ValueError('Unidades de precipitación incompatibles')
            start=h['time'].index(str(day)+'T08:00')
            clock=h['time'].index(now.strftime('%Y-%m-%dT%H:00'))
            def sample(a):
                values=[total(h.get('precipitation_'+m,[])[a:a+24]) for m in models]
                ok=[x for x in values if x is not None]
                if len(ok)<3:raise ValueError('Menos de tres modelos completos')
                return dict(mm=round(statistics.mean(ok),1),n=len(ok),votes=sum(x>=20 for x in ok),values=values)
            days=[sample(start+i*24) for i in range(5)]
            midnight=h['time'].index(str(day)+'T01:00')
            civil=[civil_day(h,midnight+i*24) for i in range(5)]
            soil=h['soil_moisture_0_to_1cm_ecmwf_ifs025'][clock]
            if soil is not None and not 0<=soil<=1:raise ValueError('Humedad incompatible')
            output['zones'][r['cc']]=dict(days=days,civil=civil,soil=None if soil is None else round(soil*100,1),past=sample(clock-23)['mm'])
        try:
            add_chances(group,output,day)
        except (ValueError, KeyError, TypeError, subprocess.SubprocessError, OSError) as exc:
            print('::warning::Probabilidad de lluvia no disponible:',exc)
    if len(output['zones'])!=16:raise ValueError('Cobertura territorial incorrecta')
    dest=root/'pronostico.js'
    tmp=root/('pronostico-'+str(os.getpid())+'.tmp')
    tmp.write_text('window.pronostico='+json.dumps(output,allow_nan=False,separators=(',',':'))+';',encoding='utf8')
    tmp.replace(dest)
    print(output['checked'],output['time'],len(output['zones']))
def recent_package():
    # Solo para una publicación que incluye una descarga nueva. Los horarios
    # programados siguen consultando las fuentes directamente.
    if os.getenv('GITHUB_EVENT_NAME') != 'push':
        return False
    try:
        data=json.loads((root/'pronostico.js').read_text(encoding='utf8').strip().split('=',1)[1][:-1])
        now=dt.datetime.now(dt.timezone(dt.timedelta(hours=-5)))
        issued=dt.datetime.fromisoformat(data['checked'])
        if not 0 <= (now-issued).total_seconds() < 3600:
            return False
        if any(issued < now.replace(hour=h,minute=0,second=0,microsecond=0) <= now for h in (7,20)):
            return False
        if set(data['zones'])!={f'{i:02}' for i in range(1,17)} or data['models']!=models:
            return False
        for z in data['zones'].values():
            if len(z['civil'])!=5 or len(z['days'])!=5:
                return False
            for a in z['civil']:
                if not a or len(a['periods'])!=4 or not 3<=a['n']<=6:
                    return False
                for part in a['periods']:
                    n=part.get('rainMembers')
                    if type(n)!=int or not 0<=n<=51 or not math.isfinite(part['mm']) or part['mm']<0:
                        return False
        return data['checked']
    except (ValueError,TypeError,KeyError,AttributeError,IndexError,OSError):
        return False

if __name__=='__main__':
    try:
        package=recent_package()
        if package:
            print('Descarga incluida en la publicación',package)
        else:
            run()
        (root/'estado.txt').write_text('OK '+(package or dt.datetime.now().isoformat()))
    except Exception as exc:
        (root/'estado.txt').write_text(str(dt.datetime.now())+' Sin renovar. '+str(exc),encoding='utf8')
        if os.getenv('GITHUB_ACTIONS')!='true':
            raise
        print('::warning::No se pudo renovar el pronóstico. Se mantiene la última descarga válida.')
        try:
            raw=subprocess.check_output(['curl','-fsSL','--max-time','20','https://stevanjazziel-ui.github.io/geoportal-riobamba/impacto/pronostico.js']).decode().strip()
            if not raw.startswith('window.pronostico=') or not raw.endswith(';'):
                raise ValueError('Formato incompatible')
            previous=json.loads(raw.split('=',1)[1][:-1])
            target=root/'pronostico.js'
            bundled=json.loads(target.read_text().strip().split('=',1)[1][:-1])
            if previous['checked']>bundled['checked'] and set(previous['zones'])==set(bundled['zones']):
                target.write_text('window.pronostico='+json.dumps(previous,allow_nan=False)+';',encoding='utf8')
        except Exception:
            print('::warning::Se conserva la referencia incluida en el repositorio.')

if __name__=='__main__':
    import verificar
    verificar.verify()
