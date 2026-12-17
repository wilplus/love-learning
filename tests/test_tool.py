"""What a learner and their scripts rely on: the page's model and Python's answer agree,
the folder keeps their work, and only this computer with the key can use the server."""
from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

from willab_ai import load
from willab_ai.model import Model
from willab_ai.server import WillabServer
from willab_ai.store import Store

STATIC = Path(__file__).resolve().parent.parent / "willab_ai" / "static"
PROBES = [
    "I was charged twice, please refund",
    "No refund needed, just fix the export please",
    "Love the new dark mode",
    "refund",
    "",
    "zzz unknown words only",
]

# Trains every kind of model on the sample in lab.js, as the page does, and prints
# the exported models with the page's own answers for the probes.
NODE = r"""
const L = require(process.argv[1] + '/lab.js');
global.window = {}; require(process.argv[1] + '/sample.js');
const S = window.WillabSample;
const data = S.examples.filter(e => e.label !== null).map(e => [e.text, e.label]);
const probes = JSON.parse(process.argv[2]);
const out = [];
for (const [kind, opt] of [['lr', {}], ['nb', {}], ['knn', {}], ['tree', {depth: 3}], ['tree', {depth: 8}], ['rule', {word: 'refund'}]]) {
  const m = L.fit(kind, data, data.map((_, i) => i), opt);
  out.push({ model: L.exportModel(m, S.question), answers: probes.map(t => { const p = L.predict(m, t); return { answer: p.yes ? 'Yes' : 'No', sure: p.sure }; }) });
}
console.log(JSON.stringify(out));
"""


@unittest.skipUnless(shutil.which("node"), "node is not installed")
class PageAndPythonAgree(unittest.TestCase):
    def test_every_kind_answers_the_same(self):
        res = subprocess.run(["node", "-e", NODE, str(STATIC), json.dumps(PROBES)], capture_output=True, text=True, check=True)
        for case in json.loads(res.stdout):
            model = Model(case["model"])
            with self.subTest(kind=case["model"]["kind"]):
                self.assertEqual([model.predict(t) for t in PROBES], case["answers"])


LEAK = r"""
const dir = process.argv[1], L = require(dir + '/lab.js'), D = require(dir + '/leakdata.js');
const all = D.rows.map((r, i) => i), score = (test) => L.testOn(L.fit('lr', D.rows, all.filter((i) => !test.includes(i))), D.rows, test).filter((r) => r.ok).length;
const apart = score(all.filter((i) => D.newPeople.includes(D.who[i])));
let s = 2 >>> 0; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const a = all.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
console.log(JSON.stringify({ shuffled: score(a.slice(0, 20)), apart }));
"""


@unittest.skipUnless(shutil.which("node"), "node is not installed")
class LessonTwoShowsTheLeak(unittest.TestCase):
    def test_keeping_people_apart_scores_clearly_lower(self):
        res = subprocess.run(["node", "-e", LEAK, str(STATIC)], capture_output=True, text=True, check=True)
        got = json.loads(res.stdout)
        self.assertGreaterEqual(got["shuffled"] - got["apart"], 4, got)


class FolderKeepsTheWork(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)

    def test_examples_labels_senders_and_models_survive_a_restart(self):
        s = Store(self.dir.name)
        s.save({"question": "Refund?"}, [
            {"text": "refund me", "label": 1, "group": "ana"},
            {"text": "  ", "label": 1},
            {"text": "hello", "label": None, "skip": True},
        ])
        s.add_model({"format": "willab-ai/1", "kind": "rule", "word": "refund"}, 9, 12)
        token = s.token()
        s.close()
        s = Store(self.dir.name)
        st = s.state()
        self.assertEqual(st["project"], {"question": "Refund?"})
        self.assertEqual(st["examples"], [
            {"text": "refund me", "label": 1, "skip": False, "group": "ana"},
            {"text": "hello", "label": None, "skip": True, "group": ""},
        ])
        self.assertEqual(st["model"]["word"], "refund")
        self.assertEqual(s.token(), token)
        s.close()


class OnlyThisComputerWithTheKey(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.store = Store(self.dir.name)
        self.srv = WillabServer(0, self.store)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.addCleanup(self.dir.cleanup)
        self.addCleanup(self.store.close)
        self.addCleanup(self.srv.server_close)
        self.addCleanup(self.srv.shutdown)
        self.base = f"http://127.0.0.1:{self.srv.port}"

    def call(self, method, path, body=None, token=True, host=None):
        headers = {"Content-Type": "application/json"}
        if token:
            headers["X-Willab-Token"] = self.srv.token if token is True else token
        if host:
            headers["Host"] = host
        req = urllib.request.Request(self.base + path, method=method, headers=headers,
                                     data=None if body is None else json.dumps(body).encode())
        try:
            with urllib.request.urlopen(req) as r:
                return r.status, r.read(), dict(r.headers)
        except urllib.error.HTTPError as e:
            return e.code, e.read(), dict(e.headers)

    def test_page_carries_the_key_and_a_strict_policy(self):
        status, body, headers = self.call("GET", "/", token=False)
        self.assertEqual(status, 200)
        self.assertIn(f'content="{self.srv.token}"'.encode(), body)
        self.assertIn("frame-ancestors 'none'", headers["Content-Security-Policy"])
        self.assertNotIn("Access-Control-Allow-Origin", headers)

    def test_refuses_without_the_key_or_from_another_host(self):
        self.assertEqual(self.call("GET", "/api/state", token=False)[0], 401)
        self.assertEqual(self.call("POST", "/predict", {"text": "x"}, token="wrong")[0], 401)
        self.assertEqual(self.call("GET", "/", token=False, host="evil.example:80")[0], 403)
        self.assertEqual(self.call("GET", "/../store.py", token=False)[0], 404)

    def test_save_train_predict(self):
        self.assertEqual(self.call("POST", "/predict", {"text": "refund"})[0], 409)
        ok = self.call("PUT", "/api/state", {"project": {"question": "Refund?"}, "examples": [{"text": "refund me", "label": 1}]})
        self.assertEqual(ok[0], 200)
        self.assertEqual(self.call("POST", "/api/models", {"model": {"kind": "nope"}})[0], 400)
        model = {"format": "willab-ai/1", "kind": "rule", "word": "refund"}
        self.assertEqual(self.call("POST", "/api/models", {"model": model, "test_right": 7, "test_total": 12})[0], 200)
        status, body, _ = self.call("POST", "/predict", {"text": "Please refund me"})
        self.assertEqual((status, json.loads(body)), (200, {"answer": "Yes", "sure": 100}))
        status, body, _ = self.call("POST", "/predict", {"texts": ["refund", "hi"]})
        self.assertEqual([a["answer"] for a in json.loads(body)["answers"]], ["Yes", "No"])
        state = json.loads(self.call("GET", "/api/state")[1])
        self.assertEqual(state["examples"][0]["text"], "refund me")


class LoadAFile(unittest.TestCase):
    def test_load_reads_the_downloaded_json(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "m.json"
            p.write_text(json.dumps({"format": "willab-ai/1", "kind": "rule", "word": "refund"}))
            self.assertEqual(load(p).predict("no thanks")["answer"], "No")


if __name__ == "__main__":
    unittest.main()
