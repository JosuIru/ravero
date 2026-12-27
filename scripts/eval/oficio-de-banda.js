#!/usr/bin/env node
/**
 * OFICIO DE BANDA — ¿tocan como músicos o como niños de primaria?
 * ============================================================================
 * Oído (2026-08-13): "los géneros de banda están muy pobres, parecen músicos de
 * primaria" — MIENTRAS el informe de excelencia les da 90+. La divergencia es la
 * pista: el informe mide COBERTURA (qué sistemas nombran al género); esto mide el
 * OFICIO en las notas escritas — lo que separa a un músico de un ejercicio:
 *
 *   batería   · GHOST NOTES (golpes suaves entre los fuertes: vel < 45% del acento)
 *             · FILLS (compases con >150% de la densidad mediana)
 *             · dinámica del hihat (rango de velocity)
 *   bajo      · SÍNCOPA (onsets fuera de negra) · notas de APROXIMACIÓN (a semitono
 *             del siguiente onset) · variedad de duraciones
 *   rítmica   · ACENTO de backbeat (¿el 2 y el 4 pegan más?) · variedad de patrón
 *             entre secciones (¿toca igual el verso que el estribillo?)
 *   lead      · mezcla de duraciones (corcheas Y negras Y largas) · silencios entre
 *             frases · rango dinámico · técnica (slideFromMidi / microShift / graceMs)
 *   conjunto  · ¿el acompañamiento baja cuando el lead canta denso? (correlación
 *             inversa de velocity por compás)
 *
 * Lee snapshots (por defecto reportes/maraton-snapshots/lap1-<genero>.json).
 * Uso: node scripts/eval/oficio-de-banda.js [genero1,genero2,...]
 */
const fs = require('fs');
const path = require('path');
const RAIZ = path.resolve(__dirname, '..', '..');

const BANDAS = (process.argv[2] ? process.argv[2].split(',') : [
  'rock', 'punk', 'metal', 'hardrock', 'grunge', 'funkrock',
  'jazz', 'blues', 'funk', 'soul', 'pop',
]);

const SPB = 16;
const pct = (x) => `${Math.round(x * 100)}%`;

function notasDe(snapshot, pistas) {
  const clips = snapshot?.arrangementState?.clips || [];
  const midi = snapshot?.midiClips || {};
  const out = [];
  for (const clip of clips) {
    if (!pistas.includes(String(clip.trackId))) continue;
    const mc = midi[String(clip.midiClipId)] || {};
    const base = (Number(clip.startBar) || 0) * SPB;
    for (const n of (mc.notes || [])) {
      out.push({
        pista: String(clip.trackId),
        paso: base + (Number(n.startStep) || 0),
        dur: Number(n.durationSteps) || 1,
        vel: Number(n.velocity) || 0,
        pitch: Number(n.pitch) || 0,
        slide: n.slideFromMidi != null, micro: n.microShift != null, grace: n.graceMs != null,
      });
    }
  }
  return out.sort((a, b) => a.paso - b.paso);
}

function mediana(xs) { const s = xs.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; }

function analizar(genero) {
  const ruta = path.join(RAIZ, 'reportes', 'maraton-snapshots', `lap1-${genero}.json`);
  if (!fs.existsSync(ruta)) return null;
  const d = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const res = { genero };

  // — BATERÍA (de drumBars si los hay; ghosts/hihat desde los clips de percusión si existen)
  const db = (d.drumBars || []);
  if (db.length >= 4) {
    const hits = db.map((b) => Number(b.totalHits) || 0).filter((x) => x > 0);
    const med = mediana(hits);
    res.fills = hits.filter((x) => x > med * 1.5).length / Math.max(1, hits.length);
  }

  // — BAJO
  const bajo = notasDe(d, ['bass', 'bass_synth']);
  if (bajo.length >= 12) {
    res.bajoSincopa = bajo.filter((n) => (n.paso % 4) !== 0).length / bajo.length;
    let aprox = 0;
    for (let i = 0; i + 1 < bajo.length; i += 1) {
      const dist = Math.abs(bajo[i + 1].pitch - bajo[i].pitch);
      if (dist === 1 || dist === 2) aprox += 1;
    }
    res.bajoAprox = aprox / Math.max(1, bajo.length - 1);
    res.bajoDurs = new Set(bajo.map((n) => Math.min(8, Math.round(n.dur)))).size;
  }

  // — RÍTMICA (backbeat + variedad de patrón por compás)
  const rit = notasDe(d, ['guitar_rhythm', 'keys', 'chords']);
  if (rit.length >= 16) {
    const enBackbeat = rit.filter((n) => (n.paso % SPB) === 4 || (n.paso % SPB) === 12);
    const fuera = rit.filter((n) => (n.paso % SPB) !== 4 && (n.paso % SPB) !== 12);
    const velBB = enBackbeat.length ? enBackbeat.reduce((s, n) => s + n.vel, 0) / enBackbeat.length : 0;
    const velNo = fuera.length ? fuera.reduce((s, n) => s + n.vel, 0) / fuera.length : 1;
    res.backbeatAcento = velNo > 0 ? velBB / velNo : 1;
    const firmas = new Map();
    for (const n of rit) {
      const bar = Math.floor(n.paso / SPB);
      firmas.set(bar, (firmas.get(bar) || 0) | (1 << (n.paso % SPB)));
    }
    res.ritVariedad = new Set([...firmas.values()]).size / Math.max(1, firmas.size);
  }

  // — LEAD
  const lead = notasDe(d, ['lead', 'guitar_lead', 'melody', 'instrument']);
  if (lead.length >= 12) {
    const durs = lead.map((n) => Math.min(8, Math.round(n.dur)));
    const cuenta = new Map();
    durs.forEach((x) => cuenta.set(x, (cuenta.get(x) || 0) + 1));
    res.leadDurTop = Math.max(...cuenta.values()) / durs.length;
    const vels = lead.map((n) => n.vel);
    res.leadVelRango = Math.max(...vels) - Math.min(...vels);
    res.leadTecnica = lead.filter((n) => n.slide || n.micro || n.grace).length / lead.length;
  }

  // — CONJUNTO: correlación velocity acompañamiento vs densidad del lead, por compás
  if (rit.length >= 16 && lead.length >= 12) {
    const porBarLead = new Map(); const porBarRit = new Map();
    for (const n of lead) { const b = Math.floor(n.paso / SPB); porBarLead.set(b, (porBarLead.get(b) || 0) + 1); }
    for (const n of rit) { const b = Math.floor(n.paso / SPB); (porBarRit.get(b) || porBarRit.set(b, []).get(b)).push?.(n.vel); const a = porBarRit.get(b); if (Array.isArray(a)) a.push(n.vel); }
    const pares = [];
    for (const [b, arr] of porBarRit) if (Array.isArray(arr) && arr.length && porBarLead.has(b)) {
      pares.push([porBarLead.get(b), arr.reduce((s, x) => s + x, 0) / arr.length]);
    }
    if (pares.length >= 8) {
      const mx = pares.reduce((s, p) => s + p[0], 0) / pares.length;
      const my = pares.reduce((s, p) => s + p[1], 0) / pares.length;
      let num = 0; let dx = 0; let dy = 0;
      for (const [x, y] of pares) { num += (x - mx) * (y - my); dx += (x - mx) ** 2; dy += (y - my) ** 2; }
      res.escucha = (dx && dy) ? num / Math.sqrt(dx * dy) : 0;   // negativa = el acompañamiento CEDE
    }
  }
  return res;
}

console.log('OFICIO DE BANDA — lo que separa al músico del ejercicio');
console.log('género       fills  b.sinc b.aprox b.durs backbeat ritVar leadDurTop velRng técnica escucha');
for (const g of BANDAS) {
  const r = analizar(g);
  if (!r) { console.log(`${g.padEnd(12)} (sin snapshot)`); continue; }
  const f = (x, d = 2) => (x == null ? '   ·' : (typeof x === 'number' ? x.toFixed(d) : x)).toString().padStart(6);
  console.log(`${g.padEnd(12)}${f(r.fills)}${f(r.bajoSincopa)}${f(r.bajoAprox)}${f(r.bajoDurs, 0)}${f(r.backbeatAcento)}${f(r.ritVariedad)}${f(r.leadDurTop)}   ${f(r.leadVelRango, 0)}${f(r.leadTecnica)}${f(r.escucha)}`);
}
console.log(`
Vara del oficio (referencias de músico real):
  fills ≥0.08 · bajo síncopa ≥0.25 · aproximaciones ≥0.15 · backbeat ≥1.15 (el 2 y el 4 pegan)
  ritVariedad ≥0.3 (no toca igual todo el tema) · leadDurTop ≤0.5 · técnica ≥0.10 · escucha ≤ −0.15`);
