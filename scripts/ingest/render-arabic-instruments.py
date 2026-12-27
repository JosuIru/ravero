#!/usr/bin/env python3
"""
Renderiza bancos de instrumentos ARABES (oud, ney) para el AutoComposer a partir
del soundfont ArabTurk.sf2 (DOMINIO PUBLICO, musical-artifacts.com/artifacts/258).

El motor no tenia timbre arabe (solo violin/guitarra occidentales), asi que arabic
nunca sonaba arabe por bien que estuvieran escala/armonia/ritmo. Esto genera samples
reales de oud (cuerda pulsada) y ney (flauta) y los expone como bancos.

Flujo (regenerable tras clonar; los .wav y el .sf2 son gitignored):
  1. Descarga ArabTurk.sf2 a data-raw/soundfonts/ si no existe.
  2. Renderiza con fluidsynth una nota cada 4 semitonos por instrumento -> .wav.
  3. Escribe assets/multisamples/{oud,ney}-manifest.json (mapeo midi->wav).
Los bancos se declaran en src/config/instruments-real.js y arabic los usa en
SECTION_REAL_BANKS (src/config/instrument-configs.js).

Requiere: fluidsynth en el PATH.  Uso:  python3 scripts/ingest/render-arabic-instruments.py
"""
import os, sys, struct, json, subprocess, tempfile, urllib.request

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SF2 = os.path.join(REPO, 'data-raw/soundfonts/ArabTurk.sf2')
SF2_URL = 'https://musical-artifacts.com/artifacts/258/ArabTurk.sf2'  # dominio publico
OUTBASE = os.path.join(REPO, 'assets/multisamples/ready-lite')
MANIFEST_DIR = os.path.join(REPO, 'assets/multisamples')

# preset (bank, program) confirmado en el .sf2, rango MIDI y paso (semitonos).
# 2026-08-07 (oído "la flauta estira notas" en asiandub): el paso 4 y los rangos
# ANCHOS eran nuestros, no del SF2. Zonas reales medidas con sf2-preset-zones:
#   Oud: 23 muestras reales, casi por tonos, raíces 38-74 → cromático 38-74
#        (el paso 4 tiraba densidad que el SF2 sí tiene).
#   Ney: solo 4 muestras (raíces 71/77/83/93) → el render 52-88 pedía notas
#        hasta −19 st del sample B2: soplo a cámara lenta. Solo su rango real
#        68-95 (peor caso −3 st, que es el propio mapeo del SF2); por debajo,
#        el motor pliega la escritura una octava (tabla de registro por banco).
# Cromático (step=1) además: fluidsynth sostiene con su bucle → cada wav dura
# lo escrito, sin el acorte/estirón de duración del playbackRate del motor.
SPECS = {
    'oud': dict(bank=20, program=25, lo=38, hi=74, step=1),
    'ney': dict(bank=20, program=73, lo=68, hi=95, step=1),
}


def ensure_sf2():
    if os.path.exists(SF2) and os.path.getsize(SF2) > 1_000_000:
        return
    os.makedirs(os.path.dirname(SF2), exist_ok=True)
    print(f'Descargando ArabTurk.sf2 (dominio publico) de {SF2_URL} ...')
    req = urllib.request.Request(SF2_URL, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req) as r, open(SF2, 'wb') as f:
        f.write(r.read())
    print(f'  -> {os.path.getsize(SF2)//1_000_000} MB')


def vlq(n):
    b = [n & 0x7f]; n >>= 7
    while n:
        b.insert(0, (n & 0x7f) | 0x80); n >>= 7
    return bytes(b)


def make_midi(bank, program, note, ticks=960):
    ev = b''
    ev += vlq(0) + bytes([0xB0, 0x00, bank & 0x7f])   # bank select MSB (GS)
    ev += vlq(0) + bytes([0xB0, 0x20, 0x00])           # bank select LSB
    ev += vlq(0) + bytes([0xC0, program & 0x7f])       # program change
    ev += vlq(0) + bytes([0x90, note, 105])            # note on
    ev += vlq(ticks) + bytes([0x80, note, 0])          # note off
    ev += vlq(240) + bytes([0xFF, 0x2F, 0x00])         # end of track (cola de release)
    trk = b'MTrk' + struct.pack('>I', len(ev)) + ev
    return b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + trk


def render(name, bank, program, lo, hi, step):
    d = os.path.join(OUTBASE, name); os.makedirs(d, exist_ok=True)
    roots = list(range(lo, hi + 1, step))
    for n in roots:
        mid = tempfile.NamedTemporaryFile(suffix='.mid', delete=False)
        mid.write(make_midi(bank, program, n)); mid.close()
        wav = os.path.join(d, f'{name}_{n}.wav')
        subprocess.run(['fluidsynth', '-ni', '-F', wav, '-r', '44100', '-g', '0.9', SF2, mid.name],
                       capture_output=True)
        os.unlink(mid.name)
        if not (os.path.exists(wav) and os.path.getsize(wav) > 2000):
            print(f'  AVISO: {wav} vacio/no generado');
    files = []
    for i, n in enumerate(roots):
        midi_hi = (roots[i + 1] - 1) if i < len(roots) - 1 else min(127, n + 12)
        files.append({'file': f'assets/multisamples/ready-lite/{name}/{name}_{n}.wav',
                      'midi': n, 'midiHigh': midi_hi, 'velLow': 1, 'velHigh': 127})
    man = {'name': name, 'rootMidi': roots[len(roots) // 2], 'velocityLayers': False, 'files': files}
    open(os.path.join(MANIFEST_DIR, f'{name}-manifest.json'), 'w').write(json.dumps(man, indent=2))
    print(f'{name}: {len(roots)} samples (midi {roots[0]}-{roots[-1]}), manifest escrito.')


def main():
    if not subprocess.run(['which', 'fluidsynth'], capture_output=True).stdout.strip():
        sys.exit('ERROR: fluidsynth no esta instalado (apt install fluidsynth).')
    ensure_sf2()
    for name, s in SPECS.items():
        render(name, s['bank'], s['program'], s['lo'], s['hi'], s['step'])
    print('Listo. Recargar la app (hard-reload) para que arabic use oud/ney.')


if __name__ == '__main__':
    main()
