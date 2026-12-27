#!/usr/bin/env python3
"""Servidor de desarrollo: multihilo + no-cache.

Sustituye a `python3 -m http.server 8123`, que era monohilo (218 ficheros JS
en serie ≈ arranque lento) y sin cabeceras de caché (el navegador servía
src/*.js rancios tras cada commit — el clásico "los cambios no se oyen").
Uso: python3 scripts/dev-server.py [puerto] [directorio]  (8123 y CWD por defecto).
El directorio explícito evita el clásico `cd dir && nohup ...` cuyo cwd no
sobrevive — imprescindible para validar web-deploy/ en otro puerto.
"""
import glob
import io
import json
import os
import re
import subprocess
import sys
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

# SELLO DE BUILD AL VUELO — window.__BUILD__ (src/core/logger.js) sirve para saber si el
# navegador tiene el código actual o uno rancio cacheado; es lo primero que se mira cuando
# algo "no cambia después de arreglarlo". Estaba escrito a mano y se quedó clavado en
# 'r256+wip' durante 22 revisiones: el panel de la radio decía r256 con el código de r278 ya
# cargado, o sea que la señal apuntaba al revés de la realidad. Aquí se inyecta en la
# RESPUESTA, no en el fichero: el sello siempre es exacto y el árbol de git no se ensucia
# con un cambio de versión en cada commit. (build-web-bundle.js hace lo mismo para
# web-deploy.) Si algo falla, se sirve el fichero tal cual: un sello es un diagnóstico, no
# una razón para tumbar el servidor.
RUTA_LOGGER = os.path.join("src", "core", "logger.js")
PATRON_SELLO = re.compile(rb"window\.__BUILD__ = '[^']*';")

# MESA DE REFERENCIAS (referencias-sonido.html, 2026-09-24). Dos rutas solo de desarrollo:
#   GET  /__dev/catalogo-audicion.json → se genera AL VUELO con scripts/audit/catalogo-audicion.js,
#        así que un catálogo de licencias nunca queda rancio en disco.
#   POST /__dev/referencias-sonido     → escribe el oído del usuario en UN fichero fijo del repo.
# El servidor escucha en 0.0.0.0 (se usa por Tailscale), así que la escritura no acepta rutas:
# el destino está aquí escrito, el cuerpo tiene tope y tiene que ser JSON con la forma esperada.
RUTA_CATALOGO = "/__dev/catalogo-audicion.json"
RUTA_PENDIENTES = "/__dev/referencias-pendientes.json"
RUTA_RONDA_CIEGA_CATALOGO = "/__dev/ronda-ciega.json"
# Rutas de solo lectura que se generan al vuelo con un script de node: nunca hay copia rancia en disco.
SCRIPTS_AL_VUELO = {
    RUTA_CATALOGO: ["node", "scripts/audit/catalogo-audicion.js"],
    RUTA_PENDIENTES: ["node", "scripts/audit/referencias-pendientes.js", "--json"],
    RUTA_RONDA_CIEGA_CATALOGO: ["node", "scripts/eval/ronda-ciega-catalogo.js"],
}
RUTA_GUARDAR_REFERENCIAS = "/__dev/referencias-sonido"
# SEMÁFORO DE ESCUCHA (2026-10-08, "a veces estoy escuchando mientras corren sondas y me parecen
# falsos bugs"): la página pregunta aquí si la MÁQUINA está ocupada con una medida. El candado es el
# mismo que toman todas las sondas pesadas (flock sobre mesa-medida.lock); la temperatura y la carga
# dicen si el equipo va justo aunque nadie tenga el candado. Solo lectura, nunca falla la página.
RUTA_SEMAFORO = "/__dev/semaforo-de-escucha.json"
FICHERO_CANDADO_DE_MEDIDA = "/run/user/%d/mesa-medida.lock" % os.getuid()
FICHERO_REFERENCIAS = os.path.join("docs", "referencias-sonido", "referencias-por-genero.json")
# ENCARGOS: lo que el usuario le pide a Claude desde la mesa ("mete el erhu en el sorteo"), con el
# contexto para reproducirlo. Claude lo lee al empezar sesión. Solo se AÑADE o se actualiza por id:
# la página no puede borrar lo ya encargado (eso lo cierra quien lo hace, marcándolo hecho).
RUTA_ENCARGOS = "/__dev/encargos"
FICHERO_ENCARGOS = os.path.join("docs", "referencias-sonido", "encargos.json")
TOPE_REFERENCIAS_BYTES = 2 * 1024 * 1024
# MONITOR DEL MOTOR (monitor.html, 2026-10-11): «Guardar informe» deja aquí lo que la segunda pantalla
# vio (hallazgos, quién escribió cada pista, notas que no llegaron) para que la siguiente sesión de Claude
# lo lea sin pasar por Descargas. El nombre lo pone el servidor, no la página: el cuerpo no elige ruta.
RUTA_INFORME_DEL_MONITOR = "/__dev/monitor-informe"
# ESCUCHA DE CAMBIOS (escucha.html, 2026-10-14): el veredicto del usuario sobre cada cambio pendiente de oír
# (✓ se queda · ✗ quitar · 🤔 dudas + nota). Uno por petición y fusionado por id en el servidor: dos pestañas
# abiertas no se pisan. Lo leen las sesiones de Claude para quitar o cerrar lo que el usuario ha oído.
RUTA_VEREDICTOS = "/__dev/escucha-veredicto"
RUTA_RONDA_CIEGA = "/__dev/ronda-ciega"
FICHERO_RONDAS = os.path.join("docs", "escucha", "ronda-ciega.json")
FICHERO_VEREDICTOS = os.path.join("docs", "escucha", "veredictos.json")
VEREDICTOS_VALIDOS = ("queda", "quitar", "dudas", "")
CARPETA_INFORMES_DEL_MONITOR = os.path.join("reports", "monitor")


def sello_de_build():
    try:
        salida = subprocess.run(
            ["node", "scripts/build/stamp-build.js", "--sello-solo"],
            capture_output=True, timeout=5,
        )
        return salida.stdout.decode("utf-8", "replace").strip() or None
    except Exception:
        return None


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def translate_path(self, path):
        # WAV → FLAC TRANSPARENTE. Los manifests apuntan a .wav y el catálogo pesa 3,4 GB;
        # sólo el género classical descarga ~44 MB de muestras en móvil, y por Tailscale eso
        # tarda tanto que los bancos no llegan a tiempo ("no me carga los instrumentos, no
        # puedo probar clásica"). El FLAC es SIN PÉRDIDA y ocupa la mitad, y Web Audio lo
        # decodifica igual: si existe el hermano .flac se sirve ése, sin tocar la app ni los
        # manifests. Si no existe, se sirve el .wav de siempre.
        ruta = super().translate_path(path)
        if ruta.lower().endswith(".wav"):
            alternativa = ruta[:-4] + ".flac"
            if os.path.exists(alternativa):
                return alternativa
        return ruta

    def send_head(self):
        ruta = self.translate_path(self.path)
        if not ruta.replace("\\", "/").endswith("src/core/logger.js"):
            return super().send_head()
        sello = sello_de_build()
        if not sello:
            return super().send_head()
        try:
            with open(ruta, "rb") as fichero:
                cuerpo = fichero.read()
        except OSError:
            return super().send_head()
        cuerpo = PATRON_SELLO.sub(
            ("window.__BUILD__ = '%s';" % sello).encode("utf-8"), cuerpo, count=1
        )
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        return io.BytesIO(cuerpo)

    def responder_json(self, codigo, cuerpo):
        datos = cuerpo if isinstance(cuerpo, bytes) else json.dumps(cuerpo, ensure_ascii=False).encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(datos)))
        self.end_headers()
        self.wfile.write(datos)

    def estado_de_la_maquina(self):
        """¿Hay una sonda con el candado? ¿Cuánto calor y carga hay? Cada dato es opcional."""
        estado = {"sondaCorriendo": None, "temperaturaC": None, "cargaPorNucleo": None, "reservadoParaTi": False}
        try:
            # flock -n sale 1 si otro proceso tiene el candado: eso ES "sonda corriendo".
            if os.path.exists(FICHERO_CANDADO_DE_MEDIDA):
                prueba = subprocess.run(["flock", "-n", FICHERO_CANDADO_DE_MEDIDA, "true"], timeout=2)
                estado["sondaCorriendo"] = prueba.returncode != 0
            else:
                estado["sondaCorriendo"] = False
            # `npm run escuchar` toma el mismo candado para que NO arranquen sondas mientras el
            # usuario oye; deja una marca para que el semáforo lo pinte en verde, no como sonda.
            estado["reservadoParaTi"] = os.path.exists(FICHERO_CANDADO_DE_MEDIDA.replace("mesa-medida.lock", "mesa-escuchando"))
        except Exception:
            pass
        try:
            temperaturas = []
            for ruta_zona in glob.glob("/sys/class/thermal/thermal_zone*/temp"):
                with open(ruta_zona) as fichero:
                    temperaturas.append(int(fichero.read().strip()) / 1000.0)
            if temperaturas:
                estado["temperaturaC"] = round(max(temperaturas), 1)
        except Exception:
            pass
        try:
            estado["cargaPorNucleo"] = round(os.getloadavg()[0] / max(1, os.cpu_count() or 1), 2)
        except Exception:
            pass
        return estado

    def do_GET(self):
        if self.path.split("?", 1)[0] == RUTA_SEMAFORO:
            return self.responder_json(200, self.estado_de_la_maquina())
        comando = SCRIPTS_AL_VUELO.get(self.path.split("?", 1)[0])
        if not comando:
            return super().do_GET()
        try:
            salida = subprocess.run(comando, capture_output=True, timeout=30)
        except Exception as error:
            return self.responder_json(500, {"error": str(error)})
        if salida.returncode != 0:
            return self.responder_json(500, {"error": salida.stderr.decode("utf-8", "replace")[-2000:]})
        return self.responder_json(200, salida.stdout)

    def guardar_ronda_ciega(self, ronda):
        # Una ronda = {snapshot, respuestas:[{genero, acerto, prefiereMotor, motor, referencia, delato, nota}]}; se APILA, nunca se pisa (es el histórico del 10).
        if not isinstance(ronda, dict) or not isinstance(ronda.get("respuestas"), list) or not ronda["respuestas"]:
            return self.responder_json(400, {"error": "se esperaba {snapshot, respuestas:[...]}"})
        existentes = {"version": 1, "_que": "Rondas ciegas del usuario: motor vs referencia real del genero, orden aleatorio, mismo LUFS. 10 = no acierta cual es el motor por encima del azar (<=60 %). La preferencia es un dato aparte.", "rondas": []}
        if os.path.exists(FICHERO_RONDAS):
            try:
                with open(FICHERO_RONDAS, encoding="utf-8") as fichero:
                    existentes = json.load(fichero)
            except (OSError, ValueError):
                return self.responder_json(500, {"error": "ronda-ciega.json ilegible: no se sobrescribe"})
        respuestas = [{"genero": str(r.get("genero") or "")[:40], "acerto": bool(r.get("acerto")), "prefiereMotor": r.get("prefiereMotor") if r.get("prefiereMotor") in (True, False, None) else None, "motor": str(r.get("motor") or "")[:200], "referencia": str(r.get("referencia") or "")[:200], "delato": [str(d)[:20] for d in (r.get("delato") or []) if isinstance(d, str)][:4], "nota": str(r.get("nota") or "")[:300]} for r in ronda["respuestas"] if isinstance(r, dict)]
        aciertos = sum(1 for r in respuestas if r["acerto"]) / len(respuestas)
        con_preferencia = [r for r in respuestas if r["prefiereMotor"] is not None]
        prefiere = (sum(1 for r in con_preferencia if r["prefiereMotor"]) / len(con_preferencia)) if con_preferencia else None
        ronda_guardada = {
            "fecha": time.strftime("%Y-%m-%d %H:%M"), "snapshot": str(ronda.get("snapshot") or "")[:60],
            "respuestas": respuestas, "aciertos": round(aciertos, 3), "prefiereMotor": None if prefiere is None else round(prefiere, 3),
        }
        # INVITADOS (2026-12-16): una ronda con `participante` es de otra persona. Se apila igual, pero el boletín
        # la salta (su indicador es el oído del autor) y `npm run ronda:resumen` las junta. Sin nombre, la del autor.
        participante = str(ronda.get("participante") or "").strip()[:40]
        if participante:
            ronda_guardada["participante"] = participante
            ronda_guardada["tocaMusica"] = ronda.get("tocaMusica") if ronda.get("tocaMusica") in (True, False) else None
        existentes.setdefault("rondas", []).append(ronda_guardada)
        with open(FICHERO_RONDAS, "w", encoding="utf-8") as fichero:
            json.dump(existentes, fichero, ensure_ascii=False, indent=2)
            fichero.write("\n")
        return self.responder_json(200, {"ok": True, "aciertos": aciertos, "prefiereMotor": prefiere})

    def guardar_veredicto(self, peticion):
        if not isinstance(peticion, dict) or not isinstance(peticion.get("id"), str) or not peticion["id"]:
            return self.responder_json(400, {"error": "se esperaba {id, veredicto, nota}"})
        veredicto = str(peticion.get("veredicto") or "")
        if veredicto not in VEREDICTOS_VALIDOS:
            return self.responder_json(400, {"error": "veredicto desconocido"})
        existentes = {"version": 1, "veredictos": {}}
        if os.path.exists(FICHERO_VEREDICTOS):
            try:
                with open(FICHERO_VEREDICTOS, encoding="utf-8") as fichero:
                    existentes = json.load(fichero)
            except (OSError, ValueError):
                return self.responder_json(500, {"error": "veredictos.json ilegible: no se sobrescribe"})
        nota = str(peticion.get("nota") or "")[:2000]
        existentes.setdefault("veredictos", {})[peticion["id"]] = {
            "veredicto": veredicto, "nota": nota,
            "fecha": time.strftime("%Y-%m-%d %H:%M"),
            # Lo que llega de escucha.html lo pulsó el usuario: 'oido'. 'delegado' y 'ciego' los escribe Claude a mano.
            "estado": str(peticion.get("estado") or "oido")[:16],
        }
        os.makedirs(os.path.dirname(FICHERO_VEREDICTOS), exist_ok=True)
        temporal = FICHERO_VEREDICTOS + ".tmp"
        with open(temporal, "w", encoding="utf-8") as fichero:
            json.dump(existentes, fichero, ensure_ascii=False, indent=2)
            fichero.write("\n")
        os.replace(temporal, FICHERO_VEREDICTOS)
        return self.responder_json(200, {"ok": True})

    def guardar_encargos(self, peticion):
        nuevos = peticion.get("encargos") if isinstance(peticion, dict) else None
        if not isinstance(nuevos, list) or not all(isinstance(e, dict) and e.get("id") for e in nuevos):
            return self.responder_json(400, {"error": "se esperaba {encargos: [{id, ...}]}"})
        existentes = {"version": 1, "encargos": []}
        if os.path.exists(FICHERO_ENCARGOS):
            try:
                with open(FICHERO_ENCARGOS, encoding="utf-8") as fichero:
                    existentes = json.load(fichero)
            except (OSError, ValueError):
                return self.responder_json(500, {"error": "encargos.json ilegible: no se sobrescribe"})
        por_id = {e.get("id"): e for e in existentes.get("encargos", [])}
        anadidos = 0
        for encargo in nuevos:
            previo = por_id.get(encargo["id"])
            # Un encargo ya HECHO no se reabre por volver a pulsar: lo reabre quien lo cerró.
            if previo and previo.get("estado") == "hecho":
                continue
            if not previo:
                anadidos += 1
            por_id[encargo["id"]] = {**(previo or {}), **encargo, "estado": (previo or {}).get("estado", "pendiente")}
        existentes["encargos"] = list(por_id.values())
        os.makedirs(os.path.dirname(FICHERO_ENCARGOS), exist_ok=True)
        temporal = FICHERO_ENCARGOS + ".tmp"
        with open(temporal, "w", encoding="utf-8") as fichero:
            json.dump(existentes, fichero, ensure_ascii=False, indent=2)
            fichero.write("\n")
        os.replace(temporal, FICHERO_ENCARGOS)
        return self.responder_json(200, {"ok": True, "anadidos": anadidos, "total": len(existentes["encargos"])})

    def guardar_informe_del_monitor(self, informe):
        if not isinstance(informe, dict) or not isinstance(informe.get("hallazgos"), list):
            return self.responder_json(400, {"error": "falta la lista 'hallazgos'"})
        os.makedirs(CARPETA_INFORMES_DEL_MONITOR, exist_ok=True)
        # Con milisegundos y un sufijo al azar (2026-11-03): dos pulgares en el mismo segundo, cada uno en su hilo, se pisaban.
        sello = time.strftime("%Y-%m-%d_%H-%M-%S") + "-%03d-%s" % (int(time.time() * 1000) % 1000, os.urandom(2).hex())
        # «Marcar aquí», la nota de la canción («¿Te llega?», la resume `npm run notas`) o la sesión entera
        prefijo = {"marca": "marca", "nota-de-cancion": "nota", "caja-negra": "caja-negra"}.get(informe.get("tipo"), "informe")
        fichero = os.path.join(CARPETA_INFORMES_DEL_MONITOR, f"{prefijo}-{sello}.json")
        with open(fichero, "w", encoding="utf-8") as salida:
            json.dump(informe, salida, ensure_ascii=False, indent=2)
            salida.write("\n")
        return self.responder_json(200, {"ok": True, "fichero": fichero})

    def do_POST(self):
        ruta = self.path.split("?", 1)[0]
        if ruta not in (RUTA_GUARDAR_REFERENCIAS, RUTA_ENCARGOS, RUTA_INFORME_DEL_MONITOR, RUTA_VEREDICTOS, RUTA_RONDA_CIEGA):
            return self.responder_json(404, {"error": "ruta desconocida"})
        longitud = int(self.headers.get("Content-Length") or 0)
        if longitud <= 0 or longitud > TOPE_REFERENCIAS_BYTES:
            return self.responder_json(413, {"error": "cuerpo vacío o demasiado grande"})
        try:
            referencias = json.loads(self.rfile.read(longitud).decode("utf-8"))
        except ValueError:
            return self.responder_json(400, {"error": "no es JSON"})
        if ruta == RUTA_ENCARGOS:
            return self.guardar_encargos(referencias)
        if ruta == RUTA_VEREDICTOS:
            return self.guardar_veredicto(referencias)
        if ruta == RUTA_RONDA_CIEGA:
            return self.guardar_ronda_ciega(referencias)
        if ruta == RUTA_INFORME_DEL_MONITOR:
            return self.guardar_informe_del_monitor(referencias)
        if not isinstance(referencias, dict) or not isinstance(referencias.get("generos"), dict):
            return self.responder_json(400, {"error": "falta el objeto 'generos'"})
        # Dos pestañas abiertas = dos copias en memoria, y la última en guardar pisaba a la otra.
        # La página manda la versión del fichero sobre la que trabaja; si ya no es la del disco, 409.
        basado_en = referencias.pop("_basadoEn", None)
        version_en_disco = None
        if os.path.exists(FICHERO_REFERENCIAS):
            try:
                with open(FICHERO_REFERENCIAS, encoding="utf-8") as fichero:
                    version_en_disco = json.load(fichero).get("actualizado")
            except (OSError, ValueError):
                version_en_disco = None
        if version_en_disco is not None and basado_en != version_en_disco:
            return self.responder_json(409, {"error": "el fichero cambió desde que lo cargaste", "enDisco": version_en_disco})
        os.makedirs(os.path.dirname(FICHERO_REFERENCIAS), exist_ok=True)
        temporal = FICHERO_REFERENCIAS + ".tmp"
        with open(temporal, "w", encoding="utf-8") as fichero:
            json.dump(referencias, fichero, ensure_ascii=False, indent=2)
            fichero.write("\n")
        os.replace(temporal, FICHERO_REFERENCIAS)
        return self.responder_json(200, {"ok": True, "fichero": FICHERO_REFERENCIAS})

    def log_message(self, format, *args):
        pass  # silencioso: el log por petición ensucia y cuesta


class ServidorDeMuchasPeticiones(ThreadingHTTPServer):
    # COLA DE CONEXIONES GRANDE. El valor por defecto de socketserver es 5, y cargar un
    # género pide CIENTOS de muestras: sólo classical son ~190 ficheros, y el navegador
    # abre varias conexiones a la vez. Con la cola en 5, las que no caben se RECHAZAN —
    # y un banco al que le faltan muestras suena estirado o no suena. Es la causa más
    # probable de "no me carga los instrumentos con tailscale": no es el tamaño, es que
    # el servidor decía que no. El coste de subirla es memoria de kernel, nada más.
    request_queue_size = 128
    daemon_threads = True


if __name__ == "__main__":
    puerto = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
    if len(sys.argv) > 2:
        os.chdir(sys.argv[2])
    servidor = ServidorDeMuchasPeticiones(("0.0.0.0", puerto), NoCacheHandler)
    print(f"dev-server multihilo no-cache en http://localhost:{puerto} sirviendo {os.getcwd()}")
    servidor.serve_forever()
