#!/usr/bin/env python3
"""
Training loop para MusicGPT.

Uso tipico (entrenamiento real):
  python train.py --data tokenized.npy --out ckpt --steps 50000 --batch_size 32

Uso de verificacion rapida (CPU, sin datos reales):
  python verify_pipeline.py  # ver ese archivo
"""
import argparse
import math
import time
from pathlib import Path

import torch
from torch.utils.data import DataLoader

from dataset import load_split
from model import GPTConfig, MusicGPT


def cosine_lr(step, max_steps, base_lr, min_lr=1e-5, warmup_steps=1000):
    if step < warmup_steps:
        return base_lr * step / warmup_steps
    progress = (step - warmup_steps) / max(1, max_steps - warmup_steps)
    return min_lr + 0.5 * (base_lr - min_lr) * (1.0 + math.cos(math.pi * min(1.0, progress)))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", required=True, help=".npy con tokens (output de tokenize_midi.py)")
    parser.add_argument("--out", default="ckpt", help="Directorio de checkpoints")
    parser.add_argument("--steps", type=int, default=50_000)
    parser.add_argument("--batch_size", type=int, default=32)
    parser.add_argument("--block_size", type=int, default=512)
    parser.add_argument("--n_layer", type=int, default=6)
    parser.add_argument("--n_head", type=int, default=8)
    parser.add_argument("--n_embd", type=int, default=384)
    parser.add_argument("--lr", type=float, default=3e-4)
    parser.add_argument("--vocab_size", type=int, default=200)
    parser.add_argument("--eval_every", type=int, default=500)
    parser.add_argument("--save_every", type=int, default=2000)
    parser.add_argument("--device", default=None, help="cuda | mps | cpu (auto-detect si None)")
    parser.add_argument("--wandb", action="store_true", help="Log a Weights & Biases")
    args = parser.parse_args()

    device = args.device or ("cuda" if torch.cuda.is_available()
                             else "mps" if torch.backends.mps.is_available()
                             else "cpu")
    print(f"[train] Device: {device}")

    train_dataset, val_dataset = load_split(args.data, block_size=args.block_size)
    train_loader = DataLoader(train_dataset, batch_size=args.batch_size, shuffle=True, drop_last=True, num_workers=2)
    val_loader = DataLoader(val_dataset, batch_size=args.batch_size, shuffle=False, drop_last=True, num_workers=2)
    print(f"[train] Train samples: {len(train_dataset):,}, val: {len(val_dataset):,}")

    config = GPTConfig(
        block_size=args.block_size, vocab_size=args.vocab_size,
        n_layer=args.n_layer, n_head=args.n_head, n_embd=args.n_embd,
    )
    model = MusicGPT(config).to(device)
    print(f"[train] Params: {model.num_parameters()/1e6:.2f}M")

    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, betas=(0.9, 0.95), weight_decay=0.1)
    use_wandb = args.wandb
    if use_wandb:
        try:
            import wandb
            wandb.init(project="mesa-mezclas-transformer", config=vars(args))
        except ImportError:
            print("[train] wandb no instalado; desactivando logging")
            use_wandb = False

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    step = 0
    train_iter = iter(train_loader)
    start_time = time.time()
    while step < args.steps:
        try:
            x, y = next(train_iter)
        except StopIteration:
            train_iter = iter(train_loader)
            x, y = next(train_iter)

        x, y = x.to(device), y.to(device)
        lr = cosine_lr(step, args.steps, args.lr)
        for param_group in optimizer.param_groups:
            param_group["lr"] = lr

        model.train()
        optimizer.zero_grad()
        logits, loss = model(x, y)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()

        if step % 100 == 0:
            elapsed = time.time() - start_time
            print(f"[step {step}] loss={loss.item():.4f} lr={lr:.6f} ({elapsed:.0f}s)")
            if use_wandb:
                wandb.log({"train_loss": loss.item(), "lr": lr, "step": step})

        if step > 0 and step % args.eval_every == 0:
            model.eval()
            val_losses = []
            with torch.no_grad():
                for vi, (vx, vy) in enumerate(val_loader):
                    if vi >= 20:
                        break
                    vx, vy = vx.to(device), vy.to(device)
                    _, vl = model(vx, vy)
                    val_losses.append(vl.item())
            val_loss = sum(val_losses) / max(1, len(val_losses))
            print(f"  [eval] val_loss={val_loss:.4f}")
            if use_wandb:
                wandb.log({"val_loss": val_loss, "step": step})

        if step > 0 and step % args.save_every == 0:
            ckpt_path = out_dir / f"model_step{step}.pt"
            torch.save({
                "model": model.state_dict(),
                "config": vars(config),
                "step": step,
                "args": vars(args),
            }, ckpt_path)
            print(f"  [save] {ckpt_path}")

        step += 1

    # Final save.
    final_path = out_dir / "model_final.pt"
    torch.save({
        "model": model.state_dict(),
        "config": vars(config),
        "step": step,
        "args": vars(args),
    }, final_path)
    print(f"[train] Terminado. Final: {final_path}")


if __name__ == "__main__":
    main()
