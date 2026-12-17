"""willab-ai start | predict | token"""
from __future__ import annotations

import argparse
import json
import sys
import webbrowser
from pathlib import Path

from . import __version__
from .model import Model
from .server import WillabServer
from .store import FILE_NAME, Store


def _start(args: argparse.Namespace) -> int:
    folder = Path(args.folder).resolve()
    folder.mkdir(parents=True, exist_ok=True)
    store = Store(folder)
    server = None
    for port in range(args.port, args.port + 20):
        try:
            server = WillabServer(port, store)
            break
        except OSError:
            continue
    if server is None:
        print(f"No free port between {args.port} and {args.port + 19}.", file=sys.stderr)
        return 1
    print(f"Love Learning is running at {server.url}")
    print(f"Your work is saved in {folder / FILE_NAME}")
    print("Press Ctrl+C to stop.")
    if not args.no_browser:
        webbrowser.open(server.url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()
        store.close()
    return 0


def _predict(args: argparse.Namespace) -> int:
    if args.model:
        model = Model.load(args.model)
    else:
        saved = Store(Path(args.folder).resolve()).latest_model()
        if not saved:
            print("No trained model in this folder yet. Run `willab-ai start` and train one.", file=sys.stderr)
            return 1
        model = Model(saved)
    for text in args.text:
        print(json.dumps({"text": text, **model.predict(text)}))
    return 0


def _token(args: argparse.Namespace) -> int:
    print(Store(Path(args.folder).resolve()).token())
    return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="willab-ai", description="Learn to build small models, on your own computer.")
    p.add_argument("--version", action="version", version=f"willab-ai {__version__}")
    sub = p.add_subparsers(dest="cmd", required=True)

    s = sub.add_parser("start", help="open the learning tool in your browser")
    s.add_argument("--folder", default=".", help=f"where {FILE_NAME} lives (default: this folder)")
    s.add_argument("--port", type=int, default=8765)
    s.add_argument("--no-browser", action="store_true", help="don't open a browser tab")
    s.set_defaults(fn=_start)

    pr = sub.add_parser("predict", help="answer with your latest trained model")
    pr.add_argument("text", nargs="+")
    pr.add_argument("--folder", default=".")
    pr.add_argument("--model", help="a downloaded model .json instead of the folder's latest")
    pr.set_defaults(fn=_predict)

    t = sub.add_parser("token", help="print the key your scripts send to POST /predict")
    t.add_argument("--folder", default=".")
    t.set_defaults(fn=_token)

    args = p.parse_args(argv)
    return args.fn(args)


if __name__ == "__main__":
    raise SystemExit(main())
