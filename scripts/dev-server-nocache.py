#!/usr/bin/env python3
"""Servidor de desarrollo SIN CACHÉ para mesa-mezclas.

El `python -m http.server` normal cachea los .js en el navegador y un reload
normal (F5) sirve los viejos → "cambio el código y no se aplica". Este envía
Cache-Control: no-store en cada respuesta, así CUALQUIER recarga carga fresco.

Uso:  python3 scripts/dev-server-nocache.py [puerto] [bind]   (8000, 127.0.0.1)
      Para probar desde el MÓVIL en la misma red: puerto 0.0.0.0 como bind.
"""
import http.server
import socketserver
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
# Por defecto SOLO loopback (no exponer la máquina); 0.0.0.0 = toda la LAN.
BIND = sys.argv[2] if len(sys.argv) > 2 else '127.0.0.1'


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()


# MULTIHILO: el TCPServer mono-hilo sirve archivo a archivo — con los ~1050
# scripts del index de desarrollo, un móvil por WiFi sufría abortos a mitad de
# transferencia (scripts perdidos = app rota en silencio). Threading atiende
# las peticiones en paralelo. Para móvil, mejor servir web-deploy/ (bundles).
socketserver.ThreadingTCPServer.allow_reuse_address = True
socketserver.ThreadingTCPServer.daemon_threads = True
with socketserver.ThreadingTCPServer((BIND, PORT), NoCacheHandler) as httpd:
    print(f'[dev-server-nocache] sirviendo {BIND}:{PORT} sin caché (Ctrl+C para parar)')
    httpd.serve_forever()
