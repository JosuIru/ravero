#!/usr/bin/env python3
"""
Exporta un checkpoint MusicGPT a ONNX para inferencia in-browser.

Uso:
  python export_onnx.py --ckpt ckpt/model_final.pt --output musicgpt.onnx
  python export_onnx.py --ckpt ckpt/model_final.pt --output musicgpt_int8.onnx --quantize
"""
import argparse
from pathlib import Path

import torch

from model import GPTConfig, MusicGPT


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--ckpt", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--quantize", action="store_true", help="INT8 dynamic quantization")
    parser.add_argument("--seq_len", type=int, default=128, help="Longitud del input trazado (ONNX fija esta dim)")
    args = parser.parse_args()

    state = torch.load(args.ckpt, map_location="cpu")
    config = GPTConfig(**state["config"])
    model = MusicGPT(config).cpu()
    model.load_state_dict(state["model"])
    model.eval()

    dummy_input = torch.randint(0, config.vocab_size, (1, args.seq_len), dtype=torch.long)

    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    # Exportar a ONNX con dim dinamica para seq_len.
    torch.onnx.export(
        model,
        (dummy_input,),
        str(output_path),
        input_names=["input_ids"],
        output_names=["logits", "loss"],
        dynamic_axes={
            "input_ids": {0: "batch", 1: "seq_len"},
            "logits": {0: "batch", 1: "seq_len"},
        },
        opset_version=17,
        do_constant_folding=True,
    )
    size_mb = output_path.stat().st_size / (1024 * 1024)
    print(f"[export] ONNX guardado: {output_path} ({size_mb:.1f} MB)")

    if args.quantize:
        try:
            from onnxruntime.quantization import quantize_dynamic, QuantType
        except ImportError:
            print("[export] onnxruntime no instalado; skip quantization.")
            return
        quantized_path = output_path.with_suffix(".int8.onnx")
        quantize_dynamic(str(output_path), str(quantized_path), weight_type=QuantType.QInt8)
        size_mb = quantized_path.stat().st_size / (1024 * 1024)
        print(f"[export] Cuantizado INT8: {quantized_path} ({size_mb:.1f} MB)")


if __name__ == "__main__":
    main()
