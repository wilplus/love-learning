# Love Learning

Try it without installing anything: [willonski.com/love-learning](https://www.willonski.com/love-learning).
The course, lesson by lesson: [docs/COURSE.md](docs/COURSE.md). Decisions: [docs/LOVE-LEARNING-DECISIONS.md](docs/LOVE-LEARNING-DECISIONS.md).

Learn to build a small model by building one. You ask a yes-or-no question,
collect and label real messages, train five different algorithms in your
browser, test them fairly on messages they never saw, and then use the model
from your own scripts.

Everything stays on your computer. There is no account and no cloud.

## Install and start

```bash
pip install willab-ai
```

```bash
willab-ai start
```

`start` opens the tool in your browser at `http://127.0.0.1:8765` and keeps
your work in `dataset.sqlite` in the current folder. Use `--folder` to pick
another folder, `--port` for another port and `--no-browser` to stay in the
terminal.

You can also open `willab_ai/static/index.html` on its own. Then your work is
kept in that browser only, and `POST /predict` is not there.

## Use your model

From Python, with the `.json` file you downloaded on the Use step:

```python
from willab_ai import load

model = load("refund-request.json")
print(model.predict("I was charged twice, please refund"))
# {'answer': 'Yes', 'sure': 91}
```

From the terminal, with the latest model in this folder:

```bash
willab-ai predict "I was charged twice, please refund"
```

From any language, while `willab-ai start` runs. The key is made once per
folder; `willab-ai token` prints it. It only answers on this computer.

```bash
curl -s http://127.0.0.1:8765/predict \
  -H "X-Willab-Token: $(willab-ai token)" \
  -H "Content-Type: application/json" \
  -d '{"text": "I was charged twice, please refund"}'
```

Send `{"texts": [...]}` to get many answers at once. With no trained model
yet, `/predict` answers 409.

## What's inside

| File | What it does |
|---|---|
| `willab_ai/static/` | The page: the five steps, and the algorithms (`lab.js`) |
| `willab_ai/model.py` | Loads a saved model and answers like the page does |
| `willab_ai/store.py` | `dataset.sqlite`: examples, labels, models |
| `willab_ai/server.py` | The local server at 127.0.0.1 |
| `willab_ai/cli.py` | `start`, `predict`, `token` |

## Tests

```bash
python -m unittest discover -s tests -v
```

The parity test runs `lab.js` in Node to check that Python gives the same
answer as the page; it is skipped when Node is missing.
