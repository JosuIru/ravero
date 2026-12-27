#!/usr/bin/env python3
"""Sube web-deploy/ al hosting. Lo llama subir-ftp.sh (ahí están el uso y las credenciales).

POR QUÉ ASÍ (2026-12-24): lftp con 4 conexiones chocó con el tope del hosting («421 too many connections») y dejó la web
rota con un bundle cortado a 16 KB. Ahora:
  · UNA sesión de curl para todo: no hay conexiones que contar.
  · cada archivo sube con otro nombre y se renombra encima: en la web está el viejo entero o el nuevo entero, nunca un trozo.
  · las páginas al final e index.html la última (2026-10-06): nadie carga una página nueva que pide un bundle por llegar.
  · qué falta lo dice lftp en simulacro, por fecha Y por tamaño: un archivo cortado parece «más nuevo» y la fecha sola no lo ve.
"""
import os
import re
import socket
import subprocess
import sys
import tempfile
import urllib.parse

SERVIDOR, CARPETA_LOCAL, CARPETA_REMOTA, AJUSTES_LFTP = sys.argv[1:5]
SOLO_SIMULAR = '--simular' in sys.argv[5:]
CARPETA_REMOTA = CARPETA_REMOTA.rstrip('/')
# El certificado del FTP de dinahosting está a nombre de *.espacioseguro.com: se entra por un nombre que sí le corresponde.
NOMBRE_DEL_CERTIFICADO = os.environ.get('RAVERO_FTP_CERTIFICADO', 'ravero.espacioseguro.com')
INTENTOS = 3
ARCHIVOS_POR_SESION = 150


def lo_que_falta():
    """Los archivos que en el servidor son más viejos, no están o tienen otro tamaño."""
    espejo = "mirror -R --dry-run --no-perms --parallel=4 --exclude '^mando/datos/' --exclude '^datos-conectados/'"
    # Aquí sí van 4 conexiones: solo lee, y de una en una recorrer las carpetas pasa de 2 minutos (medido: 44 s con 4).
    # Con -a: sin él el servidor esconde .htaccess, que parecía faltar siempre y no dejaba subir las páginas (medido 12-24).
    orden = (f"{AJUSTES_LFTP}; set ftp:list-options -a; set cmd:fail-exit true; "
             f"{espejo} --only-newer '{CARPETA_LOCAL}' '{CARPETA_REMOTA or '/'}'; "
             f"{espejo} --ignore-time '{CARPETA_LOCAL}' '{CARPETA_REMOTA or '/'}'; bye")
    simulacro = subprocess.run(['lftp', '-e', orden, SERVIDOR], capture_output=True, text=True, check=False)
    if simulacro.returncode:
        sys.exit('ERROR: no se pudo comparar con el servidor: ' + simulacro.stderr.strip()[-300:])
    rutas = set()
    for linea in simulacro.stdout.splitlines():
        encontrado = re.search(r'file:(?://)?(/\S+)', linea)
        if not linea.startswith('get') or not encontrado:
            continue
        local = urllib.parse.unquote(encontrado.group(1))
        if local.startswith(CARPETA_LOCAL + '/') and os.path.isfile(local):
            rutas.add(os.path.relpath(local, CARPETA_LOCAL))
        else:
            sys.exit('ERROR: no entiendo esta línea del simulacro de lftp (¿ha cambiado de formato?)')
    return sorted(rutas, key=lambda ruta: (ruta.endswith('.html'), ruta == 'index.html', ruta))


def credenciales():
    """La primera entrada de ~/.netrc para este servidor (la misma que usa lftp)."""
    datos, dentro = {}, False
    with open(os.path.expanduser('~/.netrc'), encoding='utf8') as netrc:
        for linea in netrc:
            clave, _, valor = linea.rstrip('\n').partition(' ')
            if clave == 'machine':
                if dentro:
                    break
                dentro = valor.strip() == SERVIDOR
            elif dentro and clave in ('login', 'password'):
                datos[clave] = valor
    return datos


def crear_carpetas(rutas):
    """Crea en el servidor las carpetas nuevas: curl con «nocwd» no las crea y el servidor contesta 553."""
    carpetas = set()
    for ruta in rutas:
        carpeta = os.path.dirname(ruta)
        while carpeta:
            carpetas.add(carpeta)
            carpeta = os.path.dirname(carpeta)
    if carpetas:
        # -f calla las que ya existen; por orden, la de fuera antes que la de dentro.
        lista = ' '.join(f"'{CARPETA_REMOTA}/{carpeta}'" for carpeta in sorted(carpetas))
        subprocess.run(['lftp', '-e', f'{AJUSTES_LFTP}; mkdir -f {lista}; bye', SERVIDOR], capture_output=True, check=False)


def subir(rutas, intento, carpeta_privada):
    ip = socket.gethostbyname(SERVIDOR)
    netrc = os.path.join(carpeta_privada, 'netrc')
    datos = credenciales()
    with open(netrc, 'w', encoding='utf8') as archivo:
        archivo.write(f"machine {NOMBRE_DEL_CERTIFICADO}\nlogin {datos['login']}\npassword {datos['password']}\n")
    trozos = []
    for ruta in rutas:
        # Otro nombre en cada intento: una subida cortada deja el suyo bloqueado en el servidor durante minutos.
        provisional = f'{CARPETA_REMOTA}/{ruta}.nuevo-{os.getpid()}-{intento}'
        trozos.append('\n'.join([
            f'url = "ftp://{NOMBRE_DEL_CERTIFICADO}{urllib.parse.quote(provisional)}"',
            f'upload-file = "{CARPETA_LOCAL}/{ruta}"',
            f'quote = "-RNFR {provisional}"', f'quote = "-RNTO {CARPETA_REMOTA}/{ruta}"',
            f'resolve = "{NOMBRE_DEL_CERTIFICADO}:21:{ip}"', f'netrc-file = "{netrc}"',
            'ssl-reqd', 'ftp-method = nocwd', 'silent', 'show-error',
            'connect-timeout = 15', 'speed-limit = 500', 'speed-time = 20']))
    configuracion = os.path.join(carpeta_privada, 'curl')
    with open(configuracion, 'w', encoding='utf8') as archivo:
        archivo.write('\nnext\n'.join(trozos) + '\n')
    subprocess.run(['curl', '-K', configuracion], check=False)


def main():
    faltan = lo_que_falta()
    if not faltan:
        print('✓ La web ya está al día: nada que subir.')
        return
    megas = sum(os.path.getsize(os.path.join(CARPETA_LOCAL, ruta)) for ruta in faltan) / 1e6
    print(f'{len(faltan)} archivo(s), {megas:.1f} MB', flush=True)
    if SOLO_SIMULAR:
        print('\n'.join('  ' + ruta for ruta in faltan))
        return
    with tempfile.TemporaryDirectory(prefix='ravero-ftp-') as carpeta_privada:   # 0700: lleva la contraseña
        for intento in range(1, INTENTOS + 1):
            # Una página no sube mientras falte algo de lo que pide.
            sin_paginas = [ruta for ruta in faltan if not ruta.endswith('.html')]
            tanda = sin_paginas or faltan
            crear_carpetas(tanda)
            for inicio in range(0, len(tanda), ARCHIVOS_POR_SESION):
                subir(tanda[inicio:inicio + ARCHIVOS_POR_SESION], intento, carpeta_privada)
                print(f'  {min(inicio + ARCHIVOS_POR_SESION, len(tanda))}/{len(tanda)}', flush=True)
            faltan = lo_que_falta()
            if sin_paginas and faltan and all(ruta.endswith('.html') for ruta in faltan):
                subir(faltan, f'{intento}p', carpeta_privada)
                faltan = lo_que_falta()
            if not faltan:
                print('✓ Subido y comprobado contra el servidor.')
                return
            print(f'  faltan {len(faltan)}', flush=True)
    sys.exit('ERROR: siguen sin subir: ' + ', '.join(faltan[:10]) + '\nVuelve a lanzarlo: sigue donde lo dejó.')


main()
