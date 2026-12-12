"""The field test uses the app's own rule (api/app/bunch.py)."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))

from app.bunch import GAP_S, HORIZON_S, RULES, v1  # noqa: E402,F401

__all__ = ["GAP_S", "HORIZON_S", "RULES", "v1"]
