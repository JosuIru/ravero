# Ravero

Ravero es una app web de composicion, mezcla y performance musical en tiempo real. Combina secuenciador, instrumentos, sampler multisample, motores de sintesis, AutoDJ generativo por genero, arreglos, visualizador, MIDI, escenas y auditorias de calidad.

## Arranque Rapido

```bash
npm install
python3 scripts/dev-server-nocache.py 8143
```

Abre `http://localhost:8143/`.

Si otro proceso ya usa el puerto, elige otro:

```bash
python3 scripts/dev-server-nocache.py 8765
```

## Documentacion

- [Inicio rapido de usuario](docs/usuario/inicio-rapido.md)
- [Flujos de trabajo](docs/usuario/flujos-de-trabajo.md)
- [Herramientas, utilidades y menus](docs/usuario/herramientas-utilidades-menus.md)
- [Master, mezcla y calidad](docs/usuario/master-mezcla-calidad.md)
- [Arrangement, Piano Roll y clips](docs/usuario/arrangement-pianoroll-clips.md)
- [AutoDJ y generos](docs/usuario/autodj-generos.md)
- [Catalogo de generos](docs/usuario/catalogo-generos.md)
- [Troubleshooting](docs/usuario/troubleshooting.md)

## Comandos Principales

```bash
npm test
npm run validate:mix
npm run validate:resolvability
npm run validate:instruments
npm run eval:quality
npm run eval:richness
npm run eval:evolution
npm run eval:variety
```

## Zonas Del Proyecto

- `index.html`: interfaz y carga de scripts.
- `app.js`: orquestador legacy y globals que aun no se han extraido.
- `src/audio/`: grafo de audio, buses, capas atmosfericas y motores sonoros.
- `src/autodj/`: motor AutoDJ, arreglos, generos, transiciones y capas expresivas.
- `src/autocomposer/`: composicion simbolica, recetas, formas, reroll y aplicadores.
- `src/config/`: perfiles por genero, instrumentos, patrones, UI y teoria musical.
- `src/instruments/`: carga y disparo de bancos reales/sampler.
- `assets/multisamples/`: bancos reales e instrumentos.
- `scripts/validate/`, `scripts/eval/`, `scripts/audit/`: calidad, auditorias y evaluadores.
- `docs/`: documentacion viva, disenos, auditorias e historico.

## Estado De Calidad

El proyecto usa validadores automaticos para evitar regresiones:

- `npm test`: smoke, carga de scripts, colisiones globales, dead calls, writers y lint de errores.
- `validate:mix`: cobertura de mezcla, headroom y riesgo de enmascaramiento.
- `validate:resolvability`: rutas de instrumentos por genero.
- `validate:instruments`: realismo y cobertura de bancos reales.
- `eval:*`: calidad musical, riqueza, balance, dramaturgia, evolucion y variedad.

Para cambios de audio o generos, no basta con que arranque: usa al menos el validador especifico y una escucha local.
