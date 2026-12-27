#!/bin/bash
# LAS PRUEBAS DE LA NOCHE ESPERAN A QUE PARE LA MÚSICA (2026-12-24) — para `source`, no para ejecutar.
# Cajas negras del 16 al 24-12: 357 de 393 cortes de sonido cayeron con pruebas en marcha o recién lanzadas (0,5-0,9 por
# minuto; sin pruebas, 0,1). El guardián de prioridades ya las sujeta, pero lo que no arranca no calienta el portátil.
# Lo usan juez-de-caras.sh, barrido-nocturno.sh y ../oido/noche-contra-referencias.sh. Solo mira ANTES de empezar: si la
# música se pone con la prueba a medias, siguen mandando el guardián y el freno.

# ¿Sale sonido de algún programa que no sea una prueba? Los Chrome sin ventana también abren salida de audio: no cuentan.
# Si no se puede preguntar a PipeWire se responde que no: mejor una noche con prueba que ninguna sin saber por qué.
suena_musica() {
  pw-dump 2>/dev/null | python3 -I -c '
import json, sys
def es_de_una_prueba(pid):
    while pid > 1:
        try:
            orden = open(f"/proc/{pid}/cmdline").read()
            padre = int(open(f"/proc/{pid}/stat").read().rsplit(")", 1)[1].split()[1])
        except (OSError, ValueError, IndexError):
            return False
        # El nombre del perfil va PARTIDO a propósito (2026-12-25): el guardián de prioridades reconoce las sondas por
        # ese texto en la orden, y este mismo programa lo llevaba escrito entero. Con Ravero sonando lo metía en el grupo
        # de las sondas, el freno de pruebas lo congelaba y se quedaba esperando su respuesta para siempre: todo parado
        # (pruebas, commits y subidas) hasta reiniciarlo a mano. Pasó dos veces esa noche.
        if "--headless" in orden or ("puppeteer_dev_" + "chrome_profile") in orden:
            return True
        pid = padre
    return False
try:
    objetos = json.load(sys.stdin)
except ValueError:
    sys.exit(1)
for objeto in objetos:
    datos = objeto.get("info") or {}
    propiedades = datos.get("props") or {}
    if propiedades.get("media.class") != "Stream/Output/Audio" or datos.get("state") != "running":
        continue
    if not es_de_una_prueba(int(propiedades.get("application.process.id") or 0)):
        sys.exit(0)
sys.exit(1)'
}

# $1 = segundos que se puede esperar como mucho. Devuelve 1 si al acabarse sigue sonando.
# Si ha llegado a sonar, pide un rato seguido de silencio: una pausa entre dos canciones no es haber terminado.
esperar_a_que_no_suene() {
  local tope=$1 inicio=$SECONDS silencio_seguido=0 ha_sonado=0
  local cada=${SEGUNDOS_ENTRE_MIRADAS:-30} silencio_pedido=${SEGUNDOS_DE_SILENCIO:-300}
  while true; do
    if suena_musica; then
      (( ha_sonado )) || echo "$(date '+%F %T') suena música: la prueba espera"
      ha_sonado=1; silencio_seguido=0
    elif (( ! ha_sonado || silencio_seguido >= silencio_pedido )); then
      return 0
    else
      silencio_seguido=$((silencio_seguido + cada))
    fi
    (( SECONDS - inicio + cada > tope )) && return 1
    sleep "$cada"
  done
}
