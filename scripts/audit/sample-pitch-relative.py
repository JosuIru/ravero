#!/usr/bin/env python3
"""
CONSISTENCIA INTERNA DE BANCOS "PENDIENTE OÍDO" — deltas relativos entre muestras.

Para idiófonos/campanas/drones (marimba, kalimba, órgano, gaita…) el pitch ABSOLUTO
es ambiguo con métodos automáticos (parciales inarmónicos, strike tone, drawbars).
Pero la CONSISTENCIA INTERNA sí es medible sin resolver ese problema: si el estimador
comete el mismo sesgo tímbrico en todas las muestras del banco (mismo instrumento,
misma técnica), la DIFERENCIA entre el pitch medido de dos muestras debe igualar la
diferencia entre sus midi declarados. Una muestra cuyo delta relativo se sale del
consenso está mal etiquetada RESPECTO A SUS VECINAS → salto audible dentro de una
melodía, aunque no sepamos el registro absoluto real.

Método: residuo = cents_medidos − 100×midi_declarado (invariante si la etiqueta es
buena y el sesgo del estimador es constante). La mediana del residuo del banco es el
"sesgo tímbrico" común; una muestra a >60c de la mediana es inconsistente.

Uso: python3 scripts/audit/sample-pitch-relative.py
"""
import json
import math
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
REPORT_PATH = REPO / "reportes" / "sample-pitch.json"

# Los mismos bancos que sample-pitch-fix.py dejó "pendiente oído".
PENDING_EAR_BANKS = {
    "marimba", "vibraphone", "xylophone", "kalimba", "tubular-bells", "glass",
    "txalaparta", "timpani", "pandeireta", "bagpipe", "organ", "trumpet-stac",
    "fm-piano", "accordion", "accordion-with-rel",
}

INCONSISTENCY_THRESHOLD_CENTS = 60.0


def main() -> None:
    reports = json.loads(REPORT_PATH.read_text())
    total_inconsistent = 0
    for report in reports:
        if report["bank"] not in PENDING_EAR_BANKS:
            continue
        measured = [r for r in report["results"] if "cents" in r and r.get("measuredHz")]
        if len(measured) < 3:
            print(f"· {report['bank']:<20} <3 medibles, sin consenso posible")
            continue
        # Residuo en cents absolutos respecto a la etiqueta (independiente del registro).
        residuals = []
        for entry in measured:
            absolute_cents = 1200.0 * math.log2(entry["measuredHz"] / 440.0)
            residuals.append((absolute_cents - entry["midi"] * 100.0, entry))
        values = sorted(r for r, _ in residuals)
        median_residual = values[len(values) // 2]
        inconsistent = [(r - median_residual, e) for r, e in residuals
                        if abs(r - median_residual) > INCONSISTENCY_THRESHOLD_CENTS]
        flag = "✗" if inconsistent else "✓"
        print(f"{flag} {report['bank']:<20} {len(measured):>3} medibles · "
              f"sesgo común {median_residual:+.0f}c · {len(inconsistent)} inconsistentes")
        for offset, entry in sorted(inconsistent, key=lambda t: -abs(t[0])):
            print(f"    Δvs-banco {offset:+6.0f}c  midi={entry['midi']:<3} "
                  f"{Path(entry['file']).name}")
        total_inconsistent += len(inconsistent)
    print(f"\nTOTAL inconsistentes internos: {total_inconsistent} "
          f"(umbral ±{INCONSISTENCY_THRESHOLD_CENTS:.0f}c vs consenso del banco)")


if __name__ == "__main__":
    main()
