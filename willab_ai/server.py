"""The local server: serves the page and keeps the person's work in dataset.sqlite.

It listens on 127.0.0.1 only. Other websites open in the same browser can't
use it: every API call needs the folder's token, the Host header must be this
machine, and no cross-origin (CORS) headers are ever sent.
"""
from __future__ import annotations

import hmac
import html
import json
import mimetypes
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from importlib import resources
from typing import Any

from .model import Model
from .store import Store

MAX_BODY = 10 * 1024 * 1024
STATIC_FILES = {"index.html", "app.css", "app.js", "lab.js", "sample.js", "scenarios.js", "leak.html", "leakdata.js", "leak.js"}


def _static(name: str) -> bytes:
    return resources.files("willab_ai").joinpath("static", name).read_bytes()


class WillabServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, port: int, store: Store):
        self.store = store
        self.token = store.token()
        super().__init__(("127.0.0.1", port), Handler)
        self.port = self.server_address[1]

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.port}/"


class Handler(BaseHTTPRequestHandler):
    server: WillabServer
    server_version = "willab-ai"

    def log_message(self, fmt: str, *args: Any) -> None:  # keep the terminal quiet
        pass

    # -- helpers
    def _send(self, status: int, body: bytes, ctype: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if ctype.startswith("text/html"):
            self.send_header(
                "Content-Security-Policy",
                "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
                "connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
            )
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _json(self, status: int, data: Any) -> None:
        self._send(status, json.dumps(data).encode(), "application/json")

    def _host_ok(self) -> bool:
        host = (self.headers.get("Host") or "").lower()
        return host in {f"127.0.0.1:{self.server.port}", f"localhost:{self.server.port}"}

    def _token_ok(self) -> bool:
        sent = self.headers.get("X-Willab-Token") or ""
        auth = self.headers.get("Authorization") or ""
        if auth.lower().startswith("bearer "):
            sent = auth[7:].strip()
        return bool(sent) and hmac.compare_digest(sent, self.server.token)

    def _body(self) -> Any:
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_BODY:
            raise ValueError("too large")
        return json.loads(self.rfile.read(n) or b"null")

    def _guard(self) -> bool:
        if not self._host_ok():
            self._json(HTTPStatus.FORBIDDEN, {"error": "Open willab-ai at 127.0.0.1 or localhost."})
            return False
        return True

    # -- routes
    def do_HEAD(self) -> None:
        self.do_GET()

    def do_GET(self) -> None:
        if not self._guard():
            return
        path = self.path.split("?", 1)[0]
        if path == "/api/ping":
            return self._json(200, {"ok": True})
        if path == "/api/state":
            if not self._token_ok():
                return self._json(HTTPStatus.UNAUTHORIZED, {"error": "missing or wrong token"})
            return self._json(200, self.server.store.state())
        name = "index.html" if path in ("/", "") else path.lstrip("/")
        if name not in STATIC_FILES:
            return self._json(HTTPStatus.NOT_FOUND, {"error": "not found"})
        body = _static(name)
        if name == "index.html":  # the page learns the token from the page itself
            meta = f'<meta name="willab-token" content="{html.escape(self.server.token)}">'
            body = body.replace(b"<!--willab-token-->", meta.encode())
        ctype = mimetypes.guess_type(name)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype.endswith("javascript"):
            ctype += "; charset=utf-8"
        self._send(200, body, ctype)

    def do_PUT(self) -> None:
        if not self._guard():
            return
        if self.path != "/api/state":
            return self._json(HTTPStatus.NOT_FOUND, {"error": "not found"})
        if not self._token_ok():
            return self._json(HTTPStatus.UNAUTHORIZED, {"error": "missing or wrong token"})
        try:
            data = self._body()
            self.server.store.save(data.get("project"), list(data.get("examples") or []))
        except (ValueError, AttributeError, TypeError):
            return self._json(HTTPStatus.BAD_REQUEST, {"error": "send {project, examples}"})
        self._json(200, {"ok": True})

    def do_POST(self) -> None:
        if not self._guard():
            return
        if self.path not in ("/api/models", "/predict"):
            return self._json(HTTPStatus.NOT_FOUND, {"error": "not found"})
        if not self._token_ok():
            return self._json(HTTPStatus.UNAUTHORIZED, {"error": "missing or wrong token"})
        try:
            data = self._body()
        except ValueError:
            return self._json(HTTPStatus.BAD_REQUEST, {"error": "send JSON"})
        if self.path == "/api/models":
            try:
                Model(data.get("model") or {})
                self.server.store.add_model(data["model"], data.get("test_right"), data.get("test_total"))
            except (ValueError, AttributeError, KeyError, TypeError) as exc:
                return self._json(HTTPStatus.BAD_REQUEST, {"error": str(exc)})
            return self._json(200, {"ok": True})
        saved = self.server.store.latest_model()
        if not saved:
            return self._json(HTTPStatus.CONFLICT, {"error": "No trained model yet: train one in the page first."})
        model = Model(saved)
        if isinstance(data, dict) and isinstance(data.get("texts"), list):
            return self._json(200, {"answers": [model.predict(str(t)) for t in data["texts"]]})
        if isinstance(data, dict) and isinstance(data.get("text"), str):
            return self._json(200, model.predict(data["text"]))
        self._json(HTTPStatus.BAD_REQUEST, {"error": 'send {"text": "..."} or {"texts": [...]}'})
