"""Fill the answer cache before recording: ``python -m app.warm "question" ...``.

With no arguments it reads one question per line from ``questions.txt``.
"""

from __future__ import annotations

import sys
from pathlib import Path

from . import llm


def main(argv: list[str]) -> int:
    questions = argv or [
        q.strip()
        for q in (Path(__file__).parent.parent / "questions.txt").read_text("utf-8").splitlines()
        if q.strip()
    ]
    import anthropic

    try:  # env key, or an `ant auth login` profile
        client = anthropic.Anthropic(timeout=60.0)
    except anthropic.AnthropicError as exc:
        print(f"no credentials ({exc}): run `ant auth login` or set ANTHROPIC_API_KEY",
              file=sys.stderr)
        return 1
    for q in questions:
        text, cached = llm.answer(q, client)
        print(f"{'hit ' if cached else 'new '} {q}\n      {text}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
