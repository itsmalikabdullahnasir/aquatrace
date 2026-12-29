"""Long-term trend of a monthly series with its yearly cycle removed."""
import numpy as np


def fit_trend(years: np.ndarray, values: np.ndarray) -> dict:
    """Straight line plus yearly and half-yearly waves.

    Months next to each other are alike, so the error range is widened using the
    lag-1 correlation of what is left over after the fit.
    """
    t = np.asarray(years, float)
    y = np.asarray(values, float)
    w = 2 * np.pi * t
    X = np.column_stack(
        [np.ones_like(t), t - t.mean(), np.sin(w), np.cos(w), np.sin(2 * w), np.cos(2 * w)]
    )
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    left = y - X @ beta
    n, p = X.shape
    sigma2 = left @ left / (n - p)
    se = np.sqrt(sigma2 * np.linalg.inv(X.T @ X)[1, 1])
    r = float(np.clip(np.corrcoef(left[:-1], left[1:])[0, 1], 0, 0.98)) if left.std() > 0 else 0.0
    se *= np.sqrt((1 + r) / (1 - r))
    return {
        "per_year": float(beta[1]),
        "low": float(beta[1] - 1.96 * se),
        "high": float(beta[1] + 1.96 * se),
    }
