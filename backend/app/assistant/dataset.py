"""The fixed set of fictional memories the assistant may use.

These are exact copies of entries in ``tests/fixtures/fictional_entries.json``.
Letters, owner-only entries and the unreleased vault are left out, so they can
never be sent to the AI provider. The assistant answers as if the diary owner is
asking; it does not apply per-beneficiary rules (E-09, for example, denies one).
"""

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

DATA_FILE = Path(__file__).with_name("demo_memories.json")
APPROVED_IDS = (
    "E-01", "E-03", "E-05", "E-06", "E-09", "E-10", "E-11", "E-12", "E-14", "E-16", "E-19", "E-22",
)


@dataclass(frozen=True)
class Memory:
    id: str
    title: str
    created_at: str
    content: str
    corrects: str | None


@lru_cache(maxsize=1)
def load_memories() -> tuple[Memory, ...]:
    memories = tuple(Memory(**item) for item in json.loads(DATA_FILE.read_text(encoding="utf-8")))
    if tuple(m.id for m in memories) != APPROVED_IDS:
        raise RuntimeError("demo_memories.json does not contain exactly the approved entries")
    return memories
