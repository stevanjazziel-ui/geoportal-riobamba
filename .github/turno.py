"""Control de la publicación de Riobamba. Todas las horas de corte son UTC-5."""
import datetime as dt
import json
import os
from pathlib import Path
import sys
import time
from urllib.request import urlopen

TZ = dt.timezone(dt.timedelta(hours=-5))
BASE = 'https://stevanjazziel-ui.github.io/geoportal-riobamba/impacto/'

def turno(now):
    local = now.astimezone(TZ)
    if local.hour < 7:
        local -= dt.timedelta(days=1)
    return local.replace(hour=7 if 7 <= local.hour < 20 else 20,
                         minute=0, second=0, microsecond=0)

def validar(raw, control, minimo, now):
    raw = raw.strip()
    if not raw.startswith('window.pronostico=') or not raw.endswith(';'):
        return False
    p = json.loads(raw.split('=', 1)[1][:-1])
    checked = dt.datetime.fromisoformat(p['checked'])
    updated = dt.datetime.fromisoformat(control['updated'])
    if not minimo <= checked <= updated <= now:
        return False
    first = checked.astimezone(TZ)
    dates = [str(first.date()+dt.timedelta(days=i+int(first.hour>=7))) for i in range(5)]
    return (p['time'] == dates and control['consensus']['checked'] == p['checked']
            and set(p['zones']) == {f'{i:02}' for i in range(1,17)}
            and all(len(z['days']) == 5 for z in p['zones'].values()))

def publico(minimo):
    def get(name):
        with urlopen(BASE + name + '?turno=' + str(time.time_ns()), timeout=20) as r:
            return r.read().decode('utf-8')
    try:
        return validar(get('pronostico.js'), json.loads(get('control.json')), minimo, dt.datetime.now(TZ))
    except Exception as exc:
        print('No se pudo confirmar el turno publicado', type(exc).__name__)
        return False

def archivar_franjas(control, datos, now):
    # Conservar los numeradores originales. Un dato ausente nunca equivale a cero.
    historial = control.setdefault('rain6h51', {})
    for stamp in list(historial):
        if dt.datetime.fromisoformat(stamp) < now - dt.timedelta(days=365):
            del historial[stamp]
    stamp = datos['checked']
    if stamp in historial:
        return
    zonas = {}
    for cc, zona in datos['zones'].items():
        serie = []
        for dia in zona.get('civil', []):
            partes = (dia or {}).get('periods', [])
            valores = [p.get('rainMembers') for p in partes]
            if len(valores) != 4:
                valores = [None]*4
            serie.extend(n if type(n) is int and 0 <= n <= 51 else None for n in valores)
        if len(serie) == 4*len(datos['time']) and any(n is not None for n in serie):
            zonas[cc] = serie
    if zonas:
        historial[stamp] = dict(dates=datos['time'], zones=zonas)

def main(mode):
    now = dt.datetime.now(TZ)
    if mode == 'decidir':
        renovar = os.getenv('GITHUB_EVENT_NAME') != 'schedule' or not publico(turno(now))
        print('Turno', turno(now), 'renovar', renovar)
        with open(os.environ['GITHUB_OUTPUT'], 'a') as f:
            print('renovar=' + str(renovar).lower(), file=f)
        return
    folder = Path('impacto')
    if mode == 'conservar':
        # Únicamente para cambios de interfaz dentro del turno ya validado.
        def leer(name):
            with urlopen(BASE + name + '?publicado=' + str(time.time_ns()), timeout=20) as r:
                return r.read().decode('utf8').strip()
        raw = leer('pronostico.js')
        control = json.loads(leer('control.json'))
        if not validar(raw, control, turno(now), now):
            sys.exit('Se requiere un nuevo pronóstico')
        datos = json.loads(raw.split('=', 1)[1][:-1])
        resumen = {k: control[k] for k in ('stations','updated','last','consensus')}
        (folder/'pronostico.js').write_text('window.pronostico='+json.dumps(datos, allow_nan=False)+';')
        (folder/'control.json').write_text(json.dumps(control, allow_nan=False))
        (folder/'control.js').write_text('window.control='+json.dumps(resumen, allow_nan=False)+';')
        (folder/'estado.txt').write_text('OK '+datos['checked']+' Turno conservado')
        print('Se conserva la emisión vigente', datos['checked'])
        return
    raw = (folder/'pronostico.js').read_text(encoding='utf8')
    if mode == 'local':
        control = json.loads((folder/'control.json').read_text(encoding='utf8'))
        if (not (folder/'estado.txt').read_text(encoding='utf8').startswith('OK ')
                or not validar(raw, control, turno(now), now)):
            sys.exit('No se publicará una actualización incompleta o anterior al turno')
        archivar_franjas(control, json.loads(raw.strip().split('=',1)[1][:-1]), now)
        (folder/'control.json').write_text(json.dumps(control, allow_nan=False, separators=(',',':')), encoding='utf8')
    elif mode == 'publico':
        stamp = dt.datetime.fromisoformat(json.loads(raw.strip().split('=',1)[1][:-1])['checked'])
        for wait in (0, 10, 20, 30, 45):
            time.sleep(wait)
            if publico(stamp):
                print('Turno confirmado en el visor', stamp)
                return
        sys.exit('No se confirmó la actualización en GitHub Pages')
    else:
        sys.exit('Modo desconocido')

if __name__ == '__main__':
    main(sys.argv[1])
