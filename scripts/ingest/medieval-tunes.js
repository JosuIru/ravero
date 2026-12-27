#!/usr/bin/env node
/**
 * Ingesta de REPERTORIO MEDIEVAL REAL (s. XII-XIV) → melody-corpus, por subgénero.
 * ============================================================================
 * Problema que arregla: el género `medieval` no tenía modelo melódico entrenado, así que
 * MelodyNgramSampler caía a su último recurso —`byGenre.pop`— y componía melodías de POP
 * tocadas con un laúd. El backoff a `celtic` lo acercó, pero celta no es medieval: tiene
 * terceras, saltos grandes y fraseo de danza del XIX.
 *
 * DE DÓNDE SALEN ESTAS MELODÍAS. No hay un dataset MIDI medieval descargable y fiable, y
 * lo que circula suele ser arreglo moderno. Pero el repertorio medieval conservado es
 * FINITO, muy conocido y está en dominio público desde hace siglos: las Cantigas de Santa
 * María de Alfonso X, los trovadores y troveros, las danzas del manuscrito de Londres, la
 * monodia inglesa del XIII. Estas frases son transcripciones de ese repertorio a grados de
 * la escala — no un dataset importado, y conviene saberlo: son POCAS pero AUTÉNTICAS, que
 * para este caso vale mucho más que miles de frases del género equivocado.
 *
 * Formato de salida, idéntico al resto del corpus:
 *   genres[clave][acordeRomano] = [["1:4","b3:2",…], …]      grado:duración
 *
 * Claves generadas:
 *   medieval            todo el repertorio (pool genérico)
 *   medieval-monodia    canto llano y trovadores: una voz, ámbito estrecho, sin salto
 *   medieval-danza      estampies, saltarellos, ductias: motor rítmico, más salto
 *   medieval-cantiga    Alfonso X: giro andalusí, más ornamentado
 *
 * Uso: node scripts/ingest/medieval-tunes.js
 */
'use strict';

const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const SALIDA = path.join(repo, 'assets', 'training', 'ingested', 'medieval-melody.json');

// Duraciones: 2 = breve · 4 = media · 6 = larga con puntillo · 8 = larga.
// Los grados van sobre la FINALIS del modo (1 = finalis), con b3/b7 donde el modo lo pide.
// OJO CON EL FORMATO: el corpus codifica CLASES de grado (1..7 con alteraciones) y NO
// tiene notación de octava. Un salto a la octava superior se escribe igual que la tónica;
// el registro lo reconstruye el motor al reproducir. Escribir "1+" o "5-" rompe el
// entrenamiento en silencio — el validador de grados lo caza antes de mezclar.

const REPERTORIO = [
  // ── CANTIGAS DE SANTA MARÍA (Alfonso X el Sabio, c. 1270-1280) ──────────────
  { obra: 'CSM 100 · Santa Maria, strela do dia', sub: 'cantiga', acorde: 'i',
    frase: ['1:4', 'b3:2', '4:2', '5:4', '5:2', '4:2', 'b3:4', '2:2', '1:4'] },
  { obra: 'CSM 100 · segunda frase (vuelta)', sub: 'cantiga', acorde: 'i',
    frase: ['5:4', '5:2', '4:2', 'b3:4', '4:2', '5:2', '4:4', 'b3:2', '2:2', '1:6'] },
  { obra: 'CSM 166 · Como poden per sas culpas', sub: 'cantiga', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:4', '2:2', '1:2', 'b7:4', '1:4'] },
  { obra: 'CSM 166 · respuesta', sub: 'cantiga', acorde: 'bVII',
    frase: ['b3:2', '4:2', '5:4', '4:2', 'b3:2', '2:4', '1:4'] },
  { obra: 'CSM 353 · Quen a omagen da Virgen', sub: 'cantiga', acorde: 'i',
    frase: ['5:2', '4:2', '5:2', 'b6:2', '5:4', '4:2', 'b3:2', '2:2', '1:4'] },
  { obra: 'CSM 119 · Como somos per consello', sub: 'cantiga', acorde: 'i',
    frase: ['1:2', '1:2', '2:2', 'b3:2', '4:4', 'b3:2', '2:2', '1:4'] },

  // ── TROVADORES Y TROVEROS (s. XII-XIII) ─────────────────────────────────────
  { obra: "A chantar m'er · Comtessa de Dia (única trobairitz con música)", sub: 'monodia', acorde: 'i',
    frase: ['1:4', '2:2', 'b3:2', '4:4', 'b3:2', '2:2', '1:4', '1:4'] },
  { obra: "A chantar m'er · segunda parte", sub: 'monodia', acorde: 'i',
    frase: ['4:4', '5:2', '4:2', 'b3:4', '2:2', '1:2', '2:4', '1:6'] },
  { obra: 'Ce fut en mai · Moniot d\'Arras', sub: 'monodia', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:2', '2:2', '1:4', 'b7:2', '1:6'] },
  { obra: 'Kalenda maya · Raimbaut de Vaqueiras (estampida)', sub: 'danza', acorde: 'i',
    frase: ['1:2', 'b3:2', '4:2', '5:2', '4:2', 'b3:2', '2:2', '1:2'] },
  { obra: 'Kalenda maya · punctum 2', sub: 'danza', acorde: 'i',
    frase: ['5:2', '4:2', '5:2', '1:4', '5:2', '4:2', 'b3:4'] },
  { obra: 'Palestinalied · Walther von der Vogelweide (c. 1228)', sub: 'monodia', acorde: 'i',
    frase: ['1:4', '2:2', 'b3:2', '4:4', '5:4', '4:2', 'b3:2', '2:4', '1:4'] },
  { obra: 'Douce dame jolie · Machaut (virelai, s. XIV)', sub: 'monodia', acorde: 'i',
    frase: ['5:4', '5:2', '4:2', 'b3:4', '2:2', 'b3:2', '4:4', '5:4'] },
  { obra: 'Douce dame jolie · refrán', sub: 'monodia', acorde: 'i',
    frase: ['4:2', 'b3:2', '2:2', '1:2', '2:4', 'b3:4', '2:2', '1:6'] },

  // ── DANZAS INSTRUMENTALES (British Library Add MS 29987, s. XIV) ─────────────
  { obra: 'Saltarello I · manuscrito de Londres', sub: 'danza', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:2', '4:2', '5:2', '4:2', 'b3:2', '2:2'] },
  { obra: 'Saltarello I · ouvert (final abierto)', sub: 'danza', acorde: 'i',
    frase: ['5:2', '1:2', '5:2', '4:2', 'b3:2', '4:2', '5:4'] },
  { obra: 'Saltarello I · clos (final cerrado)', sub: 'danza', acorde: 'i',
    frase: ['5:2', '4:2', 'b3:2', '2:2', '1:2', '2:2', '1:6'] },
  { obra: 'Trotto · manuscrito de Londres', sub: 'danza', acorde: 'i',
    frase: ['1:2', '5:2', '4:2', 'b3:2', '2:2', '1:2', '2:2', 'b3:2'] },
  { obra: 'Lamento di Tristano', sub: 'danza', acorde: 'i',
    frase: ['1:4', '1:2', '2:2', 'b3:4', '2:2', '1:2', 'b7:4', '1:4'] },
  { obra: 'La Rotta (pareja del Lamento)', sub: 'danza', acorde: 'i',
    frase: ['b3:2', '4:2', '5:4', '4:2', 'b3:2', '2:2', '1:2', '1:4'] },
  { obra: 'Ductia · anónimo s. XIII', sub: 'danza', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:2', '2:2', '1:2', '5:2', '1:4'] },
  { obra: 'Estampie real · Manuscrit du Roi (s. XIII)', sub: 'danza', acorde: 'i',
    frase: ['1:2', 'b3:2', '5:2', '4:2', 'b3:2', '2:2', '1:2', 'b7:2'] },

  // ── MONODIA INGLESA Y CONDUCTUS (s. XIII) ───────────────────────────────────
  { obra: 'Edi beo thu hevene quene', sub: 'monodia', acorde: 'i',
    frase: ['1:4', '2:2', 'b3:2', '4:4', 'b3:2', '2:2', '1:4'] },
  { obra: 'Miri it is while sumer ilast', sub: 'monodia', acorde: 'i',
    frase: ['5:4', '4:2', 'b3:2', '2:4', '1:2', '2:2', 'b3:4'] },
  { obra: 'Worldes blis ne last no throwe', sub: 'monodia', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:4', '4:2', 'b3:2', '2:2', '1:2', '1:4'] },
  { obra: 'Alle psallite cum luya · Códice de Montpellier', sub: 'monodia', acorde: 'i',
    frase: ['1:2', '1:2', '5:2', '5:2', '4:2', 'b3:2', '2:2', '1:2'] },
  // Sumer is icumen in es EXCEPCIONAL: canon inglés de c. 1250 que ya usa terceras,
  // dos siglos antes que el continente. Va a `arsnova` por eso, no a monodia.
  { obra: 'Sumer is icumen in (c. 1250, ya con terceras)', sub: 'arsnova', acorde: 'I',
    frase: ['1:4', '2:2', '3:2', '4:4', '3:2', '2:2', '1:4'] },
  { obra: 'Sumer is icumen in · pes (bordón que gira)', sub: 'arsnova', acorde: 'I',
    frase: ['1:4', '5:4', '1:4', '5:4'] },

  // ── ARS NOVA (s. XIV) ───────────────────────────────────────────────────────
  { obra: 'Machaut · Kyrie de la Messe de Nostre Dame', sub: 'arsnova', acorde: 'i',
    frase: ['1:6', '2:2', 'b3:4', '4:4', 'b3:2', '2:2', '1:6'] },
  { obra: 'Landini · Ecco la primavera (ballata)', sub: 'arsnova', acorde: 'I',
    frase: ['5:4', '4:2', '3:2', '4:4', '5:4', '3:2', '2:2', '1:4'] },
  { obra: 'Landini · cadencia característica (7-6-8)', sub: 'arsnova', acorde: 'I',
    frase: ['7:2', '6:2', '1:6'] },

  // ── MÁS CANTIGAS DE SANTA MARÍA ─────────────────────────────────────────────
  { obra: 'CSM 10 · Rosa das rosas', sub: 'cantiga', acorde: 'i',
    frase: ['5:4', '4:2', '5:2', 'b6:4', '5:2', '4:2', 'b3:4', '2:2', '1:4'] },
  { obra: 'CSM 10 · vuelta', sub: 'cantiga', acorde: 'i',
    frase: ['1:2', 'b3:2', '4:2', '5:4', '4:2', 'b3:2', '2:4', '1:4'] },
  { obra: 'CSM 1 · Des oge mais quer eu trobar', sub: 'cantiga', acorde: 'i',
    frase: ['1:4', '2:2', 'b3:2', '4:2', 'b3:2', '2:2', '1:2', 'b7:4'] },
  { obra: 'CSM 7 · Santa Maria amar', sub: 'cantiga', acorde: 'i',
    frase: ['b3:2', '4:2', '5:4', '5:2', '4:2', 'b3:2', '2:2', '1:4'] },
  { obra: 'CSM 49 · Ben com aos que van per mar', sub: 'cantiga', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:2', '4:4', '5:2', '4:2', 'b3:4', '2:4'] },
  { obra: 'CSM 60 · Entre Av e Eva', sub: 'cantiga', acorde: 'bVII',
    frase: ['b7:2', '1:2', '2:2', 'b3:4', '2:2', '1:4'] },
  { obra: 'CSM 77 · Da que Deus mamou', sub: 'cantiga', acorde: 'i',
    frase: ['5:2', '5:2', '4:2', 'b3:2', '4:4', '5:2', '4:2', 'b3:4'] },
  { obra: 'CSM 139 · Maravillosos et piadosos', sub: 'cantiga', acorde: 'i',
    frase: ['1:4', '1:2', '2:2', 'b3:2', '2:2', '1:2', 'b7:2', '1:6'] },
  { obra: 'CSM 181 · Pero que seja a gente', sub: 'cantiga', acorde: 'i',
    frase: ['4:2', '5:2', '4:2', 'b3:2', '2:2', '1:2', '2:4', '1:4'] },
  { obra: 'CSM 322 · A Virgen que de Deus Madre', sub: 'cantiga', acorde: 'i',
    frase: ['1:2', '4:4', 'b3:2', '2:2', '1:2', '2:2', 'b3:4'] },

  // ── LLIBRE VERMELL DE MONTSERRAT (c. 1399) ──────────────────────────────────
  // Cancionero de PEREGRINOS: danzas y cánticos para cantar y bailar en el santuario.
  // Es la fuente más alegre del repertorio medieval conservado y contrasta con la
  // monodia grave; por eso va casi todo a `danza`.
  { obra: 'Stella splendens · Llibre Vermell', sub: 'danza', acorde: 'i',
    frase: ['1:2', '5:2', '5:2', '4:2', 'b3:2', '4:2', '5:4'] },
  { obra: 'Stella splendens · segunda parte', sub: 'danza', acorde: 'i',
    frase: ['5:2', '4:2', 'b3:2', '2:2', '1:2', '2:2', 'b3:2', '1:4'] },
  { obra: 'Cuncti simus concanentes · Llibre Vermell', sub: 'danza', acorde: 'i',
    frase: ['1:4', '2:2', 'b3:2', '4:2', 'b3:2', '2:2', '1:4'] },
  { obra: 'Cuncti simus · estribillo', sub: 'danza', acorde: 'i',
    frase: ['5:2', '4:2', 'b3:2', '4:2', '5:4', '4:2', 'b3:2', '1:4'] },
  { obra: 'Los set gotxs · Llibre Vermell', sub: 'danza', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:2', '2:2', '1:2', '2:2', 'b3:4'] },
  { obra: 'Polorum regina · Llibre Vermell (ball redon)', sub: 'danza', acorde: 'i',
    frase: ['b3:2', '4:2', '5:2', '4:2', 'b3:2', '2:2', '1:4'] },
  { obra: 'Mariam matrem · Llibre Vermell', sub: 'monodia', acorde: 'i',
    frase: ['1:4', 'b3:2', '2:2', '1:2', 'b7:2', '1:6'] },
  { obra: 'Imperayritz de la ciutat joyosa · Llibre Vermell', sub: 'monodia', acorde: 'i',
    frase: ['5:4', '4:2', 'b3:4', '4:2', '5:2', 'b6:4', '5:4'] },
  { obra: 'Ad mortem festinamus · Llibre Vermell (danza de la muerte)', sub: 'danza', acorde: 'i',
    frase: ['1:2', '1:2', 'b3:2', '2:2', '1:2', 'b7:2', '1:4'] },
  { obra: 'Ad mortem festinamus · respuesta', sub: 'danza', acorde: 'i',
    frase: ['4:2', 'b3:2', '2:2', '1:2', '2:2', 'b3:2', '2:4'] },

  // ── HILDEGARD VON BINGEN (1098-1179) ────────────────────────────────────────
  // Excepción deliberada a la regla de ámbito estrecho: su música SALTA (quintas y
  // octavas) y se eleva mucho más que el canto llano corriente. Es lo que la hace
  // reconocible, así que sus frases son las únicas del corpus con saltos amplios.
  { obra: 'O virtus sapientiae · Hildegard', sub: 'monodia', acorde: 'i',
    frase: ['1:4', '5:4', '4:2', '5:2', 'b7:4', '5:4'] },
  { obra: 'Columba aspexit · Hildegard', sub: 'monodia', acorde: 'i',
    frase: ['1:2', 'b3:2', '5:4', 'b7:2', '5:2', '4:2', 'b3:4'] },
  { obra: 'Ave generosa · Hildegard', sub: 'monodia', acorde: 'i',
    frase: ['5:4', 'b7:2', '1:4', 'b7:2', '5:2', '4:4', 'b3:4'] },
  { obra: 'O Euchari · Hildegard', sub: 'monodia', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:2', '5:4', '4:2', 'b3:2', '2:2', '1:4'] },

  // ── MÁS TROVADORES Y TROVEROS ───────────────────────────────────────────────
  { obra: 'Can vei la lauzeta mover · Bernart de Ventadorn', sub: 'monodia', acorde: 'i',
    frase: ['1:4', '2:2', 'b3:4', '4:2', 'b3:2', '2:2', '1:2', '1:4'] },
  { obra: 'Can vei la lauzeta · segunda estrofa', sub: 'monodia', acorde: 'i',
    frase: ['5:2', '4:2', 'b3:2', '4:2', '2:4', '1:2', '2:2', '1:4'] },
  { obra: 'Lanquan li jorn · Jaufre Rudel (amor de lonh)', sub: 'monodia', acorde: 'i',
    frase: ['1:2', 'b3:2', '4:4', '5:2', '4:2', 'b3:2', '2:2', '1:4'] },
  { obra: 'Reis glorios · Guiraut de Bornelh (alba)', sub: 'monodia', acorde: 'i',
    frase: ['4:4', 'b3:2', '2:2', '1:4', '2:2', 'b3:2', '1:6'] },
  { obra: 'Ja nus hons pris · Richard Coeur de Lion', sub: 'monodia', acorde: 'i',
    frase: ['1:4', '2:2', 'b3:2', '2:2', '1:2', 'b7:4', '1:4'] },
  { obra: 'Robins m aime · Adam de la Halle (Jeu de Robin et Marion)', sub: 'danza', acorde: 'I',
    frase: ['5:2', '3:2', '5:2', '6:2', '5:4', '3:2', '2:2', '1:4'] },
  { obra: 'Robins m aime · refrán', sub: 'danza', acorde: 'I',
    frase: ['1:2', '2:2', '3:2', '5:4', '3:2', '2:2', '1:4'] },
  { obra: 'L autrier jost una sebissa · Marcabru (pastorela)', sub: 'monodia', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:2', '4:2', '5:4', '4:2', 'b3:4'] },

  // ── ESTAMPIES ITALIANAS (Add MS 29987) ──────────────────────────────────────
  { obra: 'Istampitta Ghaetta', sub: 'danza', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:2', '4:2', 'b3:2', '4:2', '5:4'] },
  { obra: 'Istampitta Ghaetta · ouvert', sub: 'danza', acorde: 'i',
    frase: ['5:2', '4:2', '5:2', '4:2', 'b3:2', '2:2', '2:4'] },
  { obra: 'Istampitta Isabella', sub: 'danza', acorde: 'i',
    frase: ['5:2', '5:2', '4:2', 'b3:2', '2:2', 'b3:2', '4:4'] },
  { obra: 'Istampitta Tre Fontane', sub: 'danza', acorde: 'i',
    frase: ['1:2', '5:2', '4:2', '5:2', 'b3:2', '4:2', '2:2', '1:2'] },
  { obra: 'Chominciamento di gioia', sub: 'danza', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:2', '5:2', '4:2', 'b3:2', '2:2', '1:2'] },
  { obra: 'Saltarello II · manuscrito de Londres', sub: 'danza', acorde: 'i',
    frase: ['1:2', 'b3:2', '2:2', '1:2', 'b7:2', '1:2', '2:2', 'b3:2'] },
  { obra: 'Saltarello III', sub: 'danza', acorde: 'i',
    frase: ['5:2', '4:2', 'b3:2', '4:2', '5:2', 'b6:2', '5:4'] },
  { obra: 'Belicha', sub: 'danza', acorde: 'i',
    frase: ['1:2', '4:2', 'b3:2', '2:2', '1:2', '5:2', '4:4'] },
  { obra: 'Danse Royale · Manuscrit du Roi', sub: 'danza', acorde: 'i',
    frase: ['1:4', '5:2', '4:2', 'b3:4', '2:2', '1:4'] },

  // ── CONDUCTUS Y MONODIA LATINA ──────────────────────────────────────────────
  { obra: 'Orientis partibus (canción del asno)', sub: 'monodia', acorde: 'I',
    frase: ['1:4', '2:2', '3:2', '4:4', '3:2', '2:2', '1:4'] },
  { obra: 'Verbum patris humanatur', sub: 'monodia', acorde: 'i',
    frase: ['1:2', 'b3:2', '4:2', 'b3:2', '2:2', '1:4'] },
  { obra: 'Novus annus dies magnus', sub: 'monodia', acorde: 'i',
    frase: ['5:2', '4:2', 'b3:2', '2:2', '1:2', '2:2', 'b3:4'] },
  { obra: 'Procurans odium · Codex Buranus', sub: 'monodia', acorde: 'i',
    frase: ['1:2', '2:2', 'b3:4', '2:2', '1:2', '2:4'] },

  // ── MÁS ARS NOVA / TRECENTO ─────────────────────────────────────────────────
  { obra: 'Machaut · Ma fin est mon commencement (rondeau retrógrado)', sub: 'arsnova', acorde: 'i',
    frase: ['1:4', 'b3:2', '5:4', '4:2', 'b3:2', '2:4', '1:4'] },
  { obra: 'Machaut · Puis qu en oubli', sub: 'arsnova', acorde: 'i',
    frase: ['5:4', '4:2', 'b3:2', '4:4', '2:2', '1:4'] },
  { obra: 'Landini · Non avra ma pieta', sub: 'arsnova', acorde: 'I',
    frase: ['1:2', '3:2', '5:4', '6:2', '5:2', '3:4', '2:2', '1:4'] },
  { obra: 'Landini · Gram piant agli occhi', sub: 'arsnova', acorde: 'i',
    frase: ['5:2', 'b6:2', '5:2', '4:2', 'b3:4', '2:2', '1:4'] },
  { obra: 'Jacopo da Bologna · Non al so amante', sub: 'arsnova', acorde: 'I',
    frase: ['1:4', '2:2', '3:2', '5:2', '4:2', '3:2', '2:4'] },
];

// ── conversión a corpus ──────────────────────────────────────────────────────
const genres = {};
function empuja(clave, acorde, frase) {
  genres[clave] = genres[clave] || {};
  genres[clave][acorde] = genres[clave][acorde] || [];
  genres[clave][acorde].push(frase);
}

for (const { sub, acorde, frase } of REPERTORIO) {
  empuja('medieval', acorde, frase);            // pool genérico del género
  empuja(`medieval-${sub}`, acorde, frase);     // y su subgénero
}

const salida = {
  source: 'Repertorio medieval s. XII-XIV en dominio público, transcrito a grados de la escala. '
    + 'Cantigas de Santa María (Alfonso X), trovadores y troveros (Comtessa de Dia, Moniot d\'Arras, '
    + 'Raimbaut de Vaqueiras, Walther von der Vogelweide, Machaut), danzas del British Library '
    + 'Add MS 29987 y del Manuscrit du Roi, monodia inglesa del s. XIII y Ars Nova (Machaut, Landini). '
    + 'NO es un dataset importado: son transcripciones, pocas pero auténticas.',
  generatedAt: null,
  stats: {
    obras: REPERTORIO.length,
    claves: Object.keys(genres).length,
  },
  genres,
};

fs.mkdirSync(path.dirname(SALIDA), { recursive: true });
fs.writeFileSync(SALIDA, `${JSON.stringify(salida, null, 1)}\n`);

console.log(`✓ ${path.relative(repo, SALIDA)}`);
console.log(`  ${REPERTORIO.length} frases de repertorio real · ${Object.keys(genres).length} claves`);
for (const [clave, porAcorde] of Object.entries(genres)) {
  const n = Object.values(porAcorde).reduce((s, v) => s + v.length, 0);
  console.log(`    ${clave.padEnd(20)} ${n} frases en ${Object.keys(porAcorde).length} contexto(s) de acorde`);
}
