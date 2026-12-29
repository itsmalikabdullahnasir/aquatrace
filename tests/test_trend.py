import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pipeline"))
from trend import fit_trend  # noqa: E402

T = np.arange(2002, 2026, 1 / 12)


def test_finds_a_known_slope_under_a_yearly_cycle():
    y = -1.3 * (T - 2002) + 8 * np.sin(2 * np.pi * T)
    assert abs(fit_trend(T, y)["per_year"] + 1.3) < 0.01


def test_range_covers_the_true_slope():
    rng = np.random.default_rng(1)
    hits = 0
    for _ in range(100):
        noise = np.zeros(len(T))
        for i in range(1, len(T)):
            noise[i] = 0.6 * noise[i - 1] + rng.normal()
        r = fit_trend(T, 0.4 * (T - 2002) + noise)
        hits += r["low"] <= 0.4 <= r["high"]
    assert hits >= 88
