#!/usr/bin/env python3
"""
Inferencia: carga checkpoint, genera tokens, opcionalmente convierte a MIDI.

Uso:
  python generate.py --ckpt ckpt/model_final.pt --num 512 --output out.mid
"""
import argparse
from pathlib import Path

import torch
import numpy as np

from model import GPTConfig, MusicGPT
from tokenize_midi import VOCAB, BOS, BAR, STEPS_PER_BAR


def load_model(ckpt_path, device):
    state = torch.load(ckpt_path, map_location=device)
    config = GPTConfig(**state["config"])
    model = MusicGPT(config).to(device)
    model.load_state_dict(state["model"])
    model.eval()
    return model, config


def tokens_to_midi(tokens, output_path, bpm=120):
    """Convierte tokens → archivo .mid con mido."""
    try:
        import mido
    except ImportError:
        print("[generate] mido no instalado; no se exportara a MIDI.")
        return

    id_to_token = {v: k for k, v in VOCAB.items()}
    midi = mido.MidiFile()
    track = mido.MidiTrack()
    midi.tracks.append(track)
    ticks_per_beat = midi.ticks_per_beat
    ticks_per_step = ticks_per_beat // 4

    track.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(bpm)))

    current_bar = 0
    position = 0
    pitch = None
    velocity_bin = None
    duration_steps = 1

    events = []  # lista de (absolute_tick, pitch, velocity, duration_ticks)
    for token in tokens:
        name = id_to_token.get(int(token), None)
        if name is None:
            continue
        if name == "BAR":
            current_bar += 1
            position = 0
        elif name.startswith("POS_"):
            position = int(name.split("_")[1])
        elif name.startswith("PITCH_"):
            pitch = int(name.split("_")[1])
        elif name.startswith("VEL_"):
            velocity_bin = int(name.split("_")[1])
        elif name.startswith("DUR_"):
            duration_steps = int(name.split("_")[1])
            if pitch is not None and velocity_bin is not None:
                absolute_tick = (current_bar * STEPS_PER_BAR + position) * ticks_per_step
                velocity = min(127, velocity_bin * 16 + 8)
                duration_ticks = duration_steps * ticks_per_step
                events.append((absolute_tick, pitch, velocity, duration_ticks))

    # Ordenar y emitir note_on/note_off con delta ticks.
    events.sort(key=lambda e: e[0])
    last_tick = 0
    for abs_tick, p, v, dur in events:
        delta = max(0, abs_tick - last_tick)
        track.append(mido.Message("note_on", note=p, velocity=v, time=delta))
        track.append(mido.Message("note_off", note=p, velocity=0, time=dur))
        last_tick = abs_tick + dur

    midi.save(output_path)
    print(f"[generate] Guardado MIDI: {output_path} ({len(events)} notas)")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ckpt", required=True)
    parser.add_argument("--num", type=int, default=512, help="tokens a generar")
    parser.add_argument("--temperature", type=float, default=1.0)
    parser.add_argument("--top_k", type=int, default=40)
    parser.add_argument("--output", default=None, help="Si .mid se convierte; si .npy guarda tokens")
    parser.add_argument("--device", default=None)
    args = parser.parse_args()

    device = args.device or ("cuda" if torch.cuda.is_available()
                             else "mps" if torch.backends.mps.is_available()
                             else "cpu")
    model, config = load_model(args.ckpt, device)
    print(f"[generate] Device: {device}, params: {model.num_parameters()/1e6:.2f}M")

    prompt = torch.tensor([[BOS]], dtype=torch.long, device=device)
    output = model.generate(prompt, max_new_tokens=args.num, temperature=args.temperature, top_k=args.top_k)
    tokens = output[0].cpu().numpy()
    print(f"[generate] Generated {len(tokens)} tokens.")

    if args.output:
        output_path = Path(args.output)
        if output_path.suffix.lower() == ".mid":
            tokens_to_midi(tokens, output_path)
        else:
            np.save(output_path, tokens)
            print(f"[generate] Guardado: {output_path}")


if __name__ == "__main__":
    main()
