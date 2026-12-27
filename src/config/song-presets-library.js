/**
 * Song Presets Library - Auto-extracted from app.js
 *
 * 2026-10-16: los presets llevaban el título y el artista de canciones reales
 * de rock, metal, electrónica y hip-hop. Solo traen batería, tempo y tono —nada de la obra—, pero con ese
 * nombre en pantalla prometían reproducirla. Ahora se llaman por su ESTILO; los `id` se quedan
 * como estaban para no romper lo que alguien haya guardado.
 */
(function() {
  'use strict';

  const SONG_PRESETS_LIBRARY = {
    rock: {
      name: "Rock",
      icon: "🎸",
      color: "#E74C3C",
      presets: [
        {
          id: "funk-metal-agresivo",
          name: "Funk metal agresivo",
          artist: "92 BPM",
          bpm: 92,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 92 },
            { type: "setSwing", value: 0.05 },
            { type: "setHumanize", value: 0.15 },
            { type: "setPattern", track: "kick", steps: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,1,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setStepVelocity", track: "snare", step: 4, velocity: 1.2 },
            { type: "setStepVelocity", track: "snare", step: 12, velocity: 1.2 },
            { type: "setStepVelocity", track: "snare", step: 7, velocity: 0.3 },
            { type: "setStepVelocity", track: "snare", step: 15, velocity: 0.35 },
            { type: "setPattern", track: "hihat", steps: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
            { type: "setHihatOpenness", step: 6, openness: 0.7 },
            { type: "setHihatOpenness", step: 14, openness: 0.85 },
            { type: "setPattern", track: "bass", steps: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0] },
            { type: "setKickTune", value: -4 },
            { type: "setKickBoom", value: 0.6 },
            { type: "setVolume", track: "kick", value: 0.88 },
            { type: "setVolume", track: "snare", value: 0.92 },
            { type: "setVolume", track: "hihat", value: 0.45 },
            { type: "setVolume", track: "bass", value: 0.85 },
            { type: "setFuzz", value: 0.25 },
            { type: "setDrive", value: 18 },
            { type: "setMasterVol", value: 0.82 },
            { type: "setHarmony", root: "E", scale: "phrygian" }
          ]
        },
        {
          id: "funk-metal-wah",
          name: "Funk metal con wah",
          artist: "82 BPM",
          bpm: 82,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 82 },
            { type: "setSwing", value: 0.08 },
            { type: "setHumanize", value: 0.12 },
            { type: "setPattern", track: "kick", steps: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setStepVelocity", track: "snare", step: 4, velocity: 1.3 },
            { type: "setStepVelocity", track: "snare", step: 12, velocity: 1.3 },
            { type: "setPattern", track: "hihat", steps: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
            { type: "setHihatOpenness", step: 2, openness: 0.4 },
            { type: "setHihatOpenness", step: 10, openness: 0.6 },
            { type: "setPattern", track: "bass", steps: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0] },
            { type: "setVolume", track: "kick", value: 0.9 },
            { type: "setVolume", track: "snare", value: 0.88 },
            { type: "setVolume", track: "hihat", value: 0.35 },
            { type: "setFuzz", value: 0.3 },
            { type: "setDrive", value: 22 },
            { type: "setHarmony", root: "B", scale: "minor" }
          ]
        },
        {
          id: "rock-clasico-pegada",
          name: "Rock clásico con pegada",
          artist: "94 BPM",
          bpm: 94,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 94 },
            { type: "setSwing", value: 0.12 },
            { type: "setHumanize", value: 0.08 },
            { type: "setPattern", track: "kick", steps: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "hihat", steps: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
            { type: "setHihatOpenness", step: 4, openness: 0.5 },
            { type: "setHihatOpenness", step: 12, openness: 0.5 },
            { type: "setPattern", track: "bass", steps: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,1,0] },
            { type: "setVolume", track: "kick", value: 0.85 },
            { type: "setVolume", track: "snare", value: 0.9 },
            { type: "setDrive", value: 15 },
            { type: "setHarmony", root: "E", scale: "minor" }
          ]
        },
        {
          id: "grunge-dinamicas",
          name: "Grunge de dinámicas",
          artist: "117 BPM",
          bpm: 117,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 117 },
            { type: "setSwing", value: 0.02 },
            { type: "setHumanize", value: 0.18 },
            { type: "setPattern", track: "kick", steps: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "hihat", steps: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
            { type: "setStepVelocity", track: "hihat", step: 0, velocity: 1.1 },
            { type: "setStepVelocity", track: "hihat", step: 4, velocity: 1.1 },
            { type: "setStepVelocity", track: "hihat", step: 8, velocity: 1.1 },
            { type: "setStepVelocity", track: "hihat", step: 12, velocity: 1.1 },
            { type: "setPattern", track: "bass", steps: [1,0,1,0,0,0,1,0,1,0,1,0,0,0,1,0] },
            { type: "setFuzz", value: 0.35 },
            { type: "setDrive", value: 20 },
            { type: "setHarmony", root: "F", scale: "minor" }
          ]
        },
        {
          id: "thrash-medio-tiempo",
          name: "Thrash a medio tiempo",
          artist: "123 BPM",
          bpm: 123,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 123 },
            { type: "setSwing", value: 0 },
            { type: "setHumanize", value: 0.05 },
            { type: "setPattern", track: "kick", steps: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setStepVelocity", track: "snare", step: 4, velocity: 1.4 },
            { type: "setStepVelocity", track: "snare", step: 12, velocity: 1.4 },
            { type: "setPattern", track: "hihat", steps: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
            { type: "setPattern", track: "bass", steps: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
            { type: "setKickTune", value: -6 },
            { type: "setKickBoom", value: 0.4 },
            { type: "setFuzz", value: 0.4 },
            { type: "setDrive", value: 25 },
            { type: "setHarmony", root: "E", scale: "minor" }
          ]
        }
      ]
    },
    metal: {
      name: "Metal",
      icon: "🤘",
      color: "#1A1A2E",
      presets: [
        {
          id: "nu-metal-cambios",
          name: "Nu-metal con cambios",
          artist: "127 BPM",
          bpm: 127,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 127 },
            { type: "setSwing", value: 0 },
            { type: "setHumanize", value: 0.08 },
            { type: "setPattern", track: "kick", steps: [1,0,1,0,0,1,0,0,1,0,1,0,0,1,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1] },
            { type: "setPattern", track: "hihat", steps: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
            { type: "setPattern", track: "bass", steps: [1,0,1,0,0,1,0,0,1,0,1,0,0,1,0,0] },
            { type: "setFuzz", value: 0.45 },
            { type: "setDrive", value: 28 },
            { type: "setHarmony", root: "G", scale: "phrygian" }
          ]
        },
        {
          id: "metal-doble-bombo",
          name: "Metal de doble bombo",
          artist: "135 BPM",
          bpm: 135,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 135 },
            { type: "setSwing", value: 0 },
            { type: "setHumanize", value: 0.03 },
            { type: "setPattern", track: "kick", steps: [1,1,0,1,1,0,1,1,0,1,1,0,1,1,0,1] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setStepVelocity", track: "snare", step: 4, velocity: 1.4 },
            { type: "setStepVelocity", track: "snare", step: 12, velocity: 1.4 },
            { type: "setPattern", track: "hihat", steps: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0] },
            { type: "setPattern", track: "bass", steps: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0] },
            { type: "setKickTune", value: -8 },
            { type: "setFuzz", value: 0.5 },
            { type: "setDrive", value: 30 },
            { type: "setHarmony", root: "D", scale: "phrygian" }
          ]
        },
        {
          id: "groove-metal-pesado",
          name: "Groove metal pesado",
          artist: "115 BPM",
          bpm: 115,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 115 },
            { type: "setSwing", value: 0.06 },
            { type: "setHumanize", value: 0.1 },
            { type: "setPattern", track: "kick", steps: [1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "hihat", steps: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
            { type: "setPattern", track: "bass", steps: [1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0] },
            { type: "setFuzz", value: 0.38 },
            { type: "setDrive", value: 24 },
            { type: "setHarmony", root: "A", scale: "phrygian" }
          ]
        }
      ]
    },
    electronic: {
      name: "Electronica",
      icon: "🎛️",
      color: "#00D9FF",
      presets: [
        {
          id: "french-house",
          name: "French house",
          artist: "121 BPM",
          bpm: 121,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 121 },
            { type: "setSwing", value: 0.15 },
            { type: "setHumanize", value: 0.02 },
            { type: "setPattern", track: "kick", steps: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "hihat", steps: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0] },
            { type: "setHihatOpenness", step: 2, openness: 0.8 },
            { type: "setHihatOpenness", step: 6, openness: 0.8 },
            { type: "setHihatOpenness", step: 10, openness: 0.8 },
            { type: "setHihatOpenness", step: 14, openness: 0.8 },
            { type: "setPattern", track: "bass", steps: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1] },
            { type: "setReverb", value: 0.2 },
            { type: "setDelay", value: 0.15 },
            { type: "setHarmony", root: "G", scale: "minor" }
          ]
        },
        {
          id: "big-beat-agresivo",
          name: "Big beat agresivo",
          artist: "141 BPM",
          bpm: 141,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 141 },
            { type: "setSwing", value: 0 },
            { type: "setHumanize", value: 0.05 },
            { type: "setPattern", track: "kick", steps: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,1,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,1] },
            { type: "setPattern", track: "hihat", steps: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
            { type: "setPattern", track: "bass", steps: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0] },
            { type: "setFuzz", value: 0.28 },
            { type: "setDrive", value: 18 },
            { type: "setHarmony", root: "E", scale: "minor" }
          ]
        },
        {
          id: "big-beat-funky",
          name: "Big beat funky",
          artist: "110 BPM",
          bpm: 110,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 110 },
            { type: "setSwing", value: 0.18 },
            { type: "setHumanize", value: 0.08 },
            { type: "setPattern", track: "kick", steps: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "hihat", steps: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
            { type: "setPattern", track: "bass", steps: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0] },
            { type: "setDelay", value: 0.22 },
            { type: "setHarmony", root: "A", scale: "minor" }
          ]
        }
      ]
    },
    hiphop: {
      name: "Hip-Hop",
      icon: "🎤",
      color: "#FFD700",
      presets: [
        {
          id: "g-funk",
          name: "G-funk de la costa oeste",
          artist: "93 BPM",
          bpm: 93,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 93 },
            { type: "setSwing", value: 0.22 },
            { type: "setHumanize", value: 0.12 },
            { type: "setPattern", track: "kick", steps: [1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "hihat", steps: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
            { type: "setPattern", track: "bass", steps: [1,0,0,1,0,0,0,1,0,0,1,0,0,0,1,0] },
            { type: "setReverb", value: 0.15 },
            { type: "setHarmony", root: "C", scale: "minor" }
          ]
        },
        {
          id: "hip-hop-epico",
          name: "Hip-hop épico",
          artist: "86 BPM",
          bpm: 86,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 86 },
            { type: "setSwing", value: 0.08 },
            { type: "setHumanize", value: 0.1 },
            { type: "setPattern", track: "kick", steps: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "hihat", steps: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
            { type: "setPattern", track: "bass", steps: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0] },
            { type: "setHarmony", root: "D", scale: "minor" }
          ]
        },
        {
          id: "hip-hop-funky",
          name: "Hip-hop funky",
          artist: "92 BPM",
          bpm: 92,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 92 },
            { type: "setSwing", value: 0.25 },
            { type: "setHumanize", value: 0.15 },
            { type: "setPattern", track: "kick", steps: [1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "hihat", steps: [1,0,1,1,0,1,1,0,1,0,1,1,0,1,1,0] },
            { type: "setPattern", track: "bass", steps: [1,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0] },
            { type: "setDelay", value: 0.18 },
            { type: "setHarmony", root: "B", scale: "minor" }
          ]
        }
      ]
    },
    funk: {
      name: "Funk/Soul",
      icon: "🎺",
      color: "#FF6B35",
      presets: [
        {
          id: "funk-clasico",
          name: "Funk clásico",
          artist: "112 BPM",
          bpm: 112,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 112 },
            { type: "setSwing", value: 0.28 },
            { type: "setHumanize", value: 0.18 },
            { type: "setPattern", track: "kick", steps: [1,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setStepVelocity", track: "snare", step: 4, velocity: 1.2 },
            { type: "setStepVelocity", track: "snare", step: 12, velocity: 1.2 },
            { type: "setPattern", track: "hihat", steps: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
            { type: "setHihatOpenness", step: 6, openness: 0.6 },
            { type: "setHihatOpenness", step: 14, openness: 0.6 },
            { type: "setPattern", track: "bass", steps: [1,0,0,1,0,1,0,0,1,0,0,1,0,1,0,0] },
            { type: "setHarmony", root: "E", scale: "minor" }
          ]
        },
        {
          id: "funk-rock-energico",
          name: "Funk rock enérgico",
          artist: "92 BPM",
          bpm: 92,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 92 },
            { type: "setSwing", value: 0.15 },
            { type: "setHumanize", value: 0.12 },
            { type: "setPattern", track: "kick", steps: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "hihat", steps: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
            { type: "setHihatOpenness", step: 4, openness: 0.5 },
            { type: "setHihatOpenness", step: 12, openness: 0.5 },
            { type: "setPattern", track: "bass", steps: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0] },
            { type: "setFuzz", value: 0.2 },
            { type: "setHarmony", root: "A", scale: "minor" }
          ]
        }
      ]
    },
    latin: {
      name: "Latino",
      icon: "💃",
      color: "#E91E63",
      presets: [
        {
          id: "rock-latino",
          name: "Rock latino",
          artist: "116 BPM",
          bpm: 116,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 116 },
            { type: "setSwing", value: 0.2 },
            { type: "setHumanize", value: 0.1 },
            { type: "setPattern", track: "kick", steps: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0] },
            { type: "setPattern", track: "hihat", steps: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0] },
            { type: "setPattern", track: "clap", steps: [0,0,1,0,0,0,1,0,0,0,1,0,0,0,1,0] },
            { type: "setPattern", track: "bass", steps: [1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,0] },
            { type: "setReverb", value: 0.18 },
            { type: "setHarmony", root: "A", scale: "minor" }
          ]
        },
        {
          id: "reggaeton-alternativo",
          name: "Reggaetón alternativo",
          artist: "100 BPM",
          bpm: 100,
          description: "Patrón de batería, tempo y tono en este estilo",
          actions: [
            { type: "setBpm", value: 100 },
            { type: "setSwing", value: 0.05 },
            { type: "setHumanize", value: 0.08 },
            { type: "setPattern", track: "kick", steps: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0] },
            { type: "setPattern", track: "snare", steps: [0,0,0,1,0,0,0,1,0,0,0,1,0,0,0,1] },
            { type: "setPattern", track: "hihat", steps: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1] },
            { type: "setPattern", track: "bass", steps: [1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0] },
            { type: "setHarmony", root: "D", scale: "minor" }
          ]
        }
      ]
    }
  };

  window.SONG_PRESETS_LIBRARY = SONG_PRESETS_LIBRARY;
  console.log('[SongPresetsLibrary] Modulo cargado');
})();
