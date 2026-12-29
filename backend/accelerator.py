"""Optional PyTorch MPS scoring. Never fall back to CPU under the GPU label."""

import sys
import numpy as np


def compute(x, q, mode):
    import torch

    a = torch.tensor(x, device="mps")
    b = torch.tensor(q, device="mps")
    if mode == 0:
        denom = torch.linalg.vector_norm(a, dim=1) * torch.linalg.vector_norm(b)
        result = torch.where(denom > 0, (a @ b) / denom, 0)
    elif mode == 1:
        result = a @ b
    elif mode == 2:
        result = torch.linalg.vector_norm(a - b, dim=1)
    else:
        result = torch.abs(a - b).sum(dim=1)
    return result.cpu().numpy()


def unit(x):
    import torch

    a = torch.tensor(x, device="mps")
    norm = torch.linalg.vector_norm(a)
    return torch.where(norm > 0, a / norm, 0).cpu().numpy()


def supported():
    if sys.platform != "darwin":
        return False
    try:
        import torch

        if not torch.backends.mps.is_available():
            return False
        x = np.array([[3.0, 4.0, 0.0], [0.0, 0.0, 0.0]], dtype="f")
        for mode, expected in enumerate(([1, 0], [25, 0], [0, 5], [0, 7])):
            np.testing.assert_allclose(compute(x, x[0], mode), expected, atol=1e-5)
        np.testing.assert_allclose(unit(x[0]), [0.6, 0.8, 0], atol=1e-5)
        return True
    except (ImportError, RuntimeError, AssertionError, NotImplementedError):
        return False
