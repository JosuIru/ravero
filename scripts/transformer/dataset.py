#!/usr/bin/env python3
"""
Dataset PyTorch que carga un .npy de tokens y expone ventanas de tamaño fijo.
"""
import numpy as np
import torch
from torch.utils.data import Dataset


class TokenWindowDataset(Dataset):
    """
    Ventanas deslizantes de tamaño block_size sobre un array plano de tokens.

    Ejemplo: tokens.shape=(1_000_000,), block_size=512, stride=512 → 1953 ventanas.
    Cada __getitem__ devuelve (x, y) donde y es x shifted +1 (next-token prediction).
    """

    def __init__(self, token_array, block_size, stride=None):
        assert token_array.ndim == 1
        self.tokens = token_array
        self.block_size = block_size
        self.stride = stride or block_size
        self.num_windows = max(0, (len(token_array) - block_size - 1) // self.stride + 1)

    def __len__(self):
        return self.num_windows

    def __getitem__(self, index):
        start = index * self.stride
        end = start + self.block_size + 1
        window = self.tokens[start:end]
        x = torch.from_numpy(window[:-1].astype(np.int64))
        y = torch.from_numpy(window[1:].astype(np.int64))
        return x, y


def load_split(npy_path, block_size, val_fraction=0.05):
    """Carga un .npy y lo divide en train/val por chunks contiguos (preserva canciones)."""
    tokens = np.load(npy_path).astype(np.int64)
    val_size = int(len(tokens) * val_fraction)
    # Corta val del final para no partir canciones del principio.
    train_tokens = tokens[:-val_size] if val_size > 0 else tokens
    val_tokens = tokens[-val_size:] if val_size > 0 else tokens[-block_size * 4:]

    train_dataset = TokenWindowDataset(train_tokens, block_size=block_size)
    val_dataset = TokenWindowDataset(val_tokens, block_size=block_size)
    return train_dataset, val_dataset
