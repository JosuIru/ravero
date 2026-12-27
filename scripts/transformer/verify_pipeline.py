#!/usr/bin/env python3
"""
Verificacion del pipeline SIN datos reales ni MIDI.
Construye datos sinteticos, entrena 100 pasos, mide que el loss baja.

Requiere torch + numpy. Corre en CPU en ~30-60 segundos.
Si este script termina OK, el pipeline esta listo para GPU + datos reales.

Uso:  python verify_pipeline.py
"""
import sys

try:
    import torch
    import numpy as np
except ImportError as e:
    print(f"ERROR: dependencia faltante ({e}). Corre: pip install -r requirements.txt")
    sys.exit(1)

from torch.utils.data import DataLoader

from dataset import TokenWindowDataset
from model import GPTConfig, MusicGPT


def main():
    print("=== verify_pipeline ===")
    print(f"torch: {torch.__version__}")
    device = "cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu"
    print(f"device: {device}")

    # 1. Datos sinteticos: 100k tokens random con pequeña estructura (token i depende de i-1 % 3).
    np.random.seed(42)
    vocab_size = 64
    total = 100_000
    # Crear secuencia con estructura simple: si token_prev es par, next tiene +1 bias hacia pares.
    tokens = np.random.randint(0, vocab_size, size=total, dtype=np.int32)
    for i in range(1, total):
        if tokens[i - 1] % 4 == 0 and np.random.rand() < 0.6:
            tokens[i] = (tokens[i - 1] + 2) % vocab_size  # señal aprendible
    print(f"[1/5] Datos sinteticos: {total:,} tokens, vocab_size={vocab_size}")

    # 2. Dataset + loader.
    block_size = 64
    dataset = TokenWindowDataset(tokens.astype(np.int64), block_size=block_size)
    loader = DataLoader(dataset, batch_size=32, shuffle=True, drop_last=True)
    print(f"[2/5] Dataset: {len(dataset)} ventanas de {block_size} tokens")

    # 3. Modelo tiny: 2 capas, 64 dim, ~0.1M params.
    config = GPTConfig(block_size=block_size, vocab_size=vocab_size, n_layer=2, n_head=4, n_embd=64, dropout=0.0)
    model = MusicGPT(config).to(device)
    print(f"[3/5] Modelo: {model.num_parameters():,} params")

    # 4. Forward + backward.
    optimizer = torch.optim.AdamW(model.parameters(), lr=3e-3)
    losses = []
    model.train()
    print(f"[4/5] Entrenando 100 pasos...")
    step = 0
    train_iter = iter(loader)
    while step < 100:
        try:
            x, y = next(train_iter)
        except StopIteration:
            train_iter = iter(loader)
            x, y = next(train_iter)
        x, y = x.to(device), y.to(device)
        optimizer.zero_grad()
        logits, loss = model(x, y)
        loss.backward()
        optimizer.step()
        losses.append(loss.item())
        if step % 20 == 0:
            print(f"  step {step:3d}: loss={loss.item():.4f}")
        step += 1

    # 5. Verificacion: loss inicial vs final.
    initial = sum(losses[:10]) / 10
    final = sum(losses[-10:]) / 10
    delta = initial - final
    print(f"[5/5] Loss inicial={initial:.4f} → final={final:.4f} (Δ={delta:+.4f})")
    if delta > 0.1:
        print("\n✓ PASS — el pipeline aprende (loss baja > 0.1)")
        sys.exit(0)
    elif delta > 0:
        print("\n⚠ WARN — loss baja pero muy poco; pipeline ok pero modelo no convergio en 100 steps")
        sys.exit(0)
    else:
        print("\n✗ FAIL — loss no bajo; revisa model.py / dataset.py")
        sys.exit(1)


if __name__ == "__main__":
    main()
