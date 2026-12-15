"""dataset.sqlite: the person's examples, labels and trained models, in their folder."""
from __future__ import annotations

import json
import secrets
import sqlite3
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

FILE_NAME = "dataset.sqlite"

_SCHEMA = """
CREATE TABLE IF NOT EXISTS examples (
    id INTEGER PRIMARY KEY,
    position INTEGER NOT NULL,
    text TEXT NOT NULL,
    label INTEGER CHECK (label IN (0, 1)),
    skipped INTEGER NOT NULL DEFAULT 0,
    grp TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS models (
    id INTEGER PRIMARY KEY,
    created_at TEXT NOT NULL,
    kind TEXT NOT NULL,
    test_right INTEGER,
    test_total INTEGER,
    model TEXT NOT NULL
);
"""


class Store:
    def __init__(self, folder: str | Path):
        self.path = Path(folder) / FILE_NAME
        self._lock = threading.Lock()
        self._db = sqlite3.connect(self.path, check_same_thread=False)
        self._db.executescript(_SCHEMA)
        cols = {r[1] for r in self._db.execute("PRAGMA table_info(examples)")}
        if "grp" not in cols:  # files made before senders were kept
            self._db.execute("ALTER TABLE examples ADD COLUMN grp TEXT NOT NULL DEFAULT ''")
        self._db.commit()

    def close(self) -> None:
        with self._lock:
            self._db.close()

    # -- settings
    def _get(self, key: str) -> Any:
        row = self._db.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
        return json.loads(row[0]) if row else None

    def _set(self, key: str, value: Any) -> None:
        self._db.execute(
            "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, json.dumps(value)),
        )

    def token(self) -> str:
        """The key that the page and the person's own scripts send. Made once per folder."""
        with self._lock:
            tok = self._get("token")
            if not tok:
                tok = secrets.token_urlsafe(24)
                self._set("token", tok)
                self._db.commit()
            return tok

    # -- the project: settings plus examples
    def state(self) -> dict[str, Any]:
        with self._lock:
            rows = self._db.execute("SELECT text, label, skipped, grp FROM examples ORDER BY position").fetchall()
            model = self._db.execute(
                "SELECT model, test_right, test_total, created_at FROM models ORDER BY id DESC LIMIT 1"
            ).fetchone()
            return {
                "project": self._get("project"),
                "examples": [{"text": t, "label": l, "skip": bool(s), "group": g} for t, l, s, g in rows],
                "model": json.loads(model[0]) if model else None,
            }

    def save(self, project: dict[str, Any] | None, examples: list[dict[str, Any]]) -> None:
        clean = []
        for e in examples:
            text = str(e.get("text", "")).strip()
            if not text:
                continue
            label = e.get("label")
            clean.append((text, label if label in (0, 1) else None, 1 if e.get("skip") else 0, str(e.get("group") or "").strip()[:200]))
        with self._lock, self._db:
            self._set("project", project)
            self._db.execute("DELETE FROM examples")
            self._db.executemany(
                "INSERT INTO examples (position, text, label, skipped, grp) VALUES (?, ?, ?, ?, ?)",
                [(i, *row) for i, row in enumerate(clean)],
            )

    # -- trained models, newest last
    def add_model(self, model: dict[str, Any], test_right: int | None = None, test_total: int | None = None) -> None:
        with self._lock, self._db:
            self._db.execute(
                "INSERT INTO models (created_at, kind, test_right, test_total, model) VALUES (?, ?, ?, ?, ?)",
                (datetime.now(timezone.utc).isoformat(timespec="seconds"), model.get("kind", ""), test_right, test_total, json.dumps(model)),
            )

    def latest_model(self) -> dict[str, Any] | None:
        with self._lock:
            row = self._db.execute("SELECT model FROM models ORDER BY id DESC LIMIT 1").fetchone()
            return json.loads(row[0]) if row else None
