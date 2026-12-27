#!/usr/bin/env python3
"""
REMI-lite tokenizer para MIDI → secuencia de enteros.

Vocabulario compacto (~200 tokens):
  - [PAD], [BOS], [EOS]
  - BAR (1 token para delimitar cada bar)
  - POSITION_0..POSITION_15 (16 posiciones de 16avo por bar)
  - PITCH_C2..PITCH_C7 (60 pitches, cubre ~5 octavas)
  - DURATION_1..DURATION_16 (en 16avos)
  - VELOCITY_BIN_0..VELOCITY_BIN_7 (8 niveles cuantizados)

Cada nota se codifica como: POSITION + PITCH + VELOCITY + DURATION (4 tokens por nota).
Los bars se separan con BAR.

Uso:
  python tokenize_midi.py --input /path/to/midi/dir --output tokenized.npy
  python tokenize_midi.py --input song.mid --output tokens.npy --verbose
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np

try:
    import mido
except ImportError:
    print("ERROR: mido no instalado. Corre: pip install -r requirements.txt", file=sys.stderr)
    sys.exit(1)


# Vocabulario: rangos de ids. Se construye en tiempo de import.
def build_vocab():
    vocab = {}
    idx = 0
    for tok in ["[PAD]", "[BOS]", "[EOS]", "BAR"]:
        vocab[tok] = idx
        idx += 1
    for position in range(16):
        vocab[f"POS_{position}"] = idx
        idx += 1
    for pitch in range(36, 96):  # C2 (36) hasta B6 (95) = 60 pitches
        vocab[f"PITCH_{pitch}"] = idx
        idx += 1
    for duration in range(1, 17):  # 1 a 16 en 16avos
        vocab[f"DUR_{duration}"] = idx
        idx += 1
    for velocity in range(8):
        vocab[f"VEL_{velocity}"] = idx
        idx += 1
    return vocab


VOCAB = build_vocab()
PAD, BOS, EOS, BAR = VOCAB["[PAD]"], VOCAB["[BOS]"], VOCAB["[EOS]"], VOCAB["BAR"]
VOCAB_SIZE = len(VOCAB)
PITCH_MIN, PITCH_MAX = 36, 95
STEPS_PER_BAR = 16


def velocity_to_bin(velocity):
    """MIDI velocity 0-127 → 8 bins."""
    return max(0, min(7, velocity // 16))


def extract_notes(midi_path):
    """Devuelve lista de (start_tick, pitch, velocity, duration_ticks) ordenados."""
    midi_file = mido.MidiFile(midi_path)
    ticks_per_beat = midi_file.ticks_per_beat
    notes = []
    for track in midi_file.tracks:
        absolute_tick = 0
        active_notes = {}  # pitch -> (start_tick, velocity)
        for message in track:
            absolute_tick += message.time
            if message.type == "note_on" and message.velocity > 0:
                active_notes[message.note] = (absolute_tick, message.velocity)
            elif message.type in ("note_off", "note_on"):
                if message.note in active_notes:
                    start_tick, velocity = active_notes.pop(message.note)
                    duration = absolute_tick - start_tick
                    notes.append((start_tick, message.note, velocity, duration))
    notes.sort(key=lambda n: n[0])
    return notes, ticks_per_beat


def tokenize_song(midi_path, max_bars=64):
    """Emite una lista de tokens para un archivo MIDI. Trunca a max_bars."""
    try:
        notes, ticks_per_beat = extract_notes(midi_path)
    except Exception:
        return None
    if not notes:
        return None

    ticks_per_step = max(1, ticks_per_beat // 4)  # 16avos por beat: beat/4 ticks
    ticks_per_bar = ticks_per_step * STEPS_PER_BAR

    tokens = [BOS]
    current_bar = -1
    for start_tick, pitch, velocity, duration in notes:
        if pitch < PITCH_MIN or pitch > PITCH_MAX:
            continue
        bar_index = start_tick // ticks_per_bar
        if bar_index >= max_bars:
            break
        while current_bar < bar_index:
            tokens.append(BAR)
            current_bar += 1
        position = (start_tick % ticks_per_bar) // ticks_per_step
        position = min(position, STEPS_PER_BAR - 1)
        duration_steps = max(1, min(16, duration // ticks_per_step))
        velocity_bin = velocity_to_bin(velocity)
        tokens.append(VOCAB[f"POS_{position}"])
        tokens.append(VOCAB[f"PITCH_{pitch}"])
        tokens.append(VOCAB[f"VEL_{velocity_bin}"])
        tokens.append(VOCAB[f"DUR_{duration_steps}"])
    tokens.append(EOS)
    return tokens


def detokenize(tokens):
    """Convierte una secuencia de ids en eventos legibles (debug)."""
    id_to_token = {v: k for k, v in VOCAB.items()}
    return [id_to_token.get(int(t), f"?{t}") for t in tokens]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, help="Archivo .mid o directorio")
    parser.add_argument("--output", required=True, help="Archivo .npy de salida")
    parser.add_argument("--max_bars", type=int, default=64)
    parser.add_argument("--verbose", action="store_true")
    parser.add_argument("--vocab_out", default=None, help="Guardar vocab.json")
    args = parser.parse_args()

    input_path = Path(args.input)
    midi_paths = []
    if input_path.is_file():
        midi_paths = [input_path]
    else:
        midi_paths = sorted(list(input_path.rglob("*.mid")) + list(input_path.rglob("*.midi")))

    print(f"[tokenize] {len(midi_paths)} archivos MIDI detectados.")

    all_sequences = []
    failed = 0
    for index, midi_path in enumerate(midi_paths):
        tokens = tokenize_song(midi_path, max_bars=args.max_bars)
        if tokens is None or len(tokens) < 10:
            failed += 1
            continue
        all_sequences.append(np.array(tokens, dtype=np.int32))
        if args.verbose and index < 3:
            preview = detokenize(tokens[:30])
            print(f"  [{index}] {midi_path.name} → {len(tokens)} tokens, preview: {preview}")

    if not all_sequences:
        print("[tokenize] Ninguna secuencia valida. Abortando.", file=sys.stderr)
        sys.exit(1)

    # Concatenar con EOS como separador implícito; Dataset hace el windowing.
    flat = np.concatenate(all_sequences).astype(np.int32)
    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    np.save(output_path, flat)

    print(f"[tokenize] Guardado: {output_path}")
    print(f"[tokenize] Canciones: {len(all_sequences)}, fallos: {failed}")
    print(f"[tokenize] Tokens totales: {len(flat):,}, vocab size: {VOCAB_SIZE}")

    if args.vocab_out:
        with open(args.vocab_out, "w") as fp:
            json.dump(VOCAB, fp, indent=2)
        print(f"[tokenize] Vocab guardado: {args.vocab_out}")


if __name__ == "__main__":
    main()
