# willab: framework specification

**One line:** build a small, private model on top of a big pretrained one, from
your own labelled examples, tested honestly, all on your own machine. No
servers, no setup.

**User number one:** Artur. He needs a vocal-tremble detector fast, without
setting up infrastructure. The framework is good only if it gets him there
faster than building it by hand. Other builders come after.

---

## 1. Principles

1. **Local first.** Everything works on one computer, in one project folder.
   A backend is an optional add-on, never a requirement.
2. **No setup.** Install, point it at your data, label, train. No website to
   build, no server, no login when used locally.
3. **Honest by construction.** The test set is sealed, never trained on, and
   kept apart by group. Thresholds are chosen on validation data, never on the
   test. These rules live in the framework, so no integration can skip them.
4. **Shaped by the data.** The data type (text, audio, image) decides the
   labelling screen, the features and the checks. The builder doesn't code
   screens.
5. **A bicycle before a car.** Build the smallest version that works for the
   tremble case, then generalise only what was actually used.

---

## 2. Concepts

| Concept | What it is |
|---|---|
| **Project** | One yes/no question ("Is there vocal tremble in this moment?"), one data type, one folder |
| **Example** | One item to judge: a text, or an audio clip (optionally a time window inside a longer recording). Has an `id`, a `group` (speaker, patient, customer, thread) and optionally a `date` |
| **Label** | `yes`, `no`, `unclear` or `skip`, by a named labeller, with a time. For audio, a `yes` may carry an interval (`start_ms`, `end_ms`) marking exactly where it happens |
| **Split** | Each example's side: `train` or `test`. Stored, and changed only by the sealing rules (section 4) |
| **Version** | One training run: plug-in, settings, a hash of the training data, the time, scores, thresholds, and every test example's result. Never edited after it is saved |
| **Model file** | What a version exports for use elsewhere: features' settings, the small model's numbers, the thresholds. No raw data |
| **Review queue** | Examples waiting for a human: unlabelled ones, and inputs the model answered Unclear in use |

**Label meanings:**
- `unclear`: the labeller can't tell. Kept and counted, never trained on or scored.
- `skip`: leave this example out entirely (for tremble: a blocked or strained
  voice without trembling).

Other label set-ups (one choice out of several, several labels at once, a
scale, a number) are out of scope for the MVP.

---

## 3. Data in and storage

**Import (MVP):**
- **Text:** a CSV with a `text` column and optional `label`, `group`, `date`.
- **Audio:** a folder of audio files plus a CSV with `file`, optional
  `start_ms` / `end_ms` (a window inside the file), `group` (the speaker),
  `date`, `label`, and for `yes` optional `mark_start_ms` / `mark_end_ms`.
- The same input twice is imported once, so it can't sit on both sides of the
  test.

**Storage:** one project folder:

```
my-project/
  project.sqlite   examples, labels, splits, versions, log
  media/           copied audio (or references to the originals)
  cache/           computed features (e.g. pitch tracks), rebuildable
  models/          exported model files
```

Nothing leaves the machine unless a connector is configured. The cache holds
features derived from people's voices: it is private (file mode 0600) and can be
deleted at any time.

---

## 4. The loop

### 4.1 Label
- The labelling screen is generated from the project's data type:
  - **text:** the text, and Yes / No / Unclear / Skip buttons with keyboard keys;
  - **audio:** a player with a waveform, Yes / No / Unclear / Skip, and for Yes
    a draggable interval to mark where it happens;
  - **image:** later.
- Examples answered Unclear in use come first in the queue.
- Changing the label of a test example is allowed (labels have mistakes) and is
  written to the log.

### 4.2 Seal the test set
- Drawn once, at the first training: about 20% of the Yes examples and 20% of
  the No examples, with a fixed seed stored in the project. Alternatively, the
  newest 20% by date.
- **Whole groups go to one side.** A speaker's clips are all in training or all
  in the test, never both.
- After the seal, a newly labelled example takes its group's side if the group
  already has one; otherwise every Nth new example (N = 5 by default, chosen at
  project creation) goes to the test.
- Only an explicit `unseal` re-draws it. It warns, asks for confirmation and logs
  that earlier versions are no longer comparable.
- Needs at least 5 Yes and 5 No.

### 4.3 Train
- Reads only the training side. Yes and No only.
- The plug-in (section 5) turns each example into features; a small classifier
  (logistic regression in the MVP) learns on them.
- For audio, a `yes` with a marked interval trains on the windows inside that
  interval; a `no` trains on the whole example.

### 4.4 Validate and set thresholds
- Cross-validation inside the training side only (5 folds, whole groups
  together) gives a score for every training example from a model that didn't
  see it.
- Those scores calibrate the model's probabilities (Platt scaling) and choose
  two thresholds for a **target precision** set by the builder (default 0.95):
  Yes at or above the high one, No at or below the low one, Unclear between.
- The sealed test is never used for this.

### 4.5 Score
On the sealed test:
- confusion counts, precision, recall, F1 (Yes is the positive class);
- **coverage:** the share answered Yes or No rather than Unclear, and how often
  those answers are right;
- an **error bar**, from resampling groups, so one speaker can't hide behind the
  average;
- a **simple-rule baseline** (one feature with a threshold): the model must beat it;
- a warning when the test has fewer than 50 examples or 5 groups.

### 4.6 Compare versions
Each version against the one before: the change in each number, and the test
examples that got **fixed**, are **newly wrong**, or are **still wrong**. If the
test set grew in between, say so and compare only the examples both saw.

### 4.7 Unclear and out of scope
- Answer **Unclear** when the score falls between the thresholds.
- Also answer **Unclear** when the input is unlike the training data, whatever
  the score:
  - text: no word the model has seen;
  - audio (MVP): too short, too quiet, or too little voiced speech;
  - audio (later): features outside the range seen in training.

### 4.8 Serve and export
- **Command line:** `predict`.
- **Local HTTP API:** `POST /predict` on 127.0.0.1 with a token. Answers
  `{answer: yes|no|unclear, score, escalate, model_version, latency_ms}`.
  Optional `--log-unclear` puts inputs answered Unclear into the review queue.
- **MCP server** over stdio, with `classify` and `list_versions` tools.
- **Export:** the model file (and, later, an in-browser build: FCNF0++ has been
  shown to run in a browser through ONNX, matching the original on 288 of 288
  test frames).

---

## 5. Plug-ins: what the data type brings

A plug-in turns one example into a feature vector, plus a fingerprint so the
cache knows when to recompute. The loop doesn't care which plug-in is used.

| Plug-in | Data | Features | MVP? |
|---|---|---|---|
| **words** | text | TF-IDF word weights | Yes (as in the willab-filter prototype) |
| **pitch** | audio | FCNF0++ pitch track and periodicity (10 ms frames), then per window of 200 / 400 / 800 ms: share of voiced frames, mean periodicity, spread of detrended pitch (semitones), median pitch step, rate of pitch direction reversals; the strength of the 3–12 Hz pitch wobble. Example score = the highest window score | Yes |
| **voice quality** | audio | Praat jitter, shimmer, HNR | Later |
| **embeddings** | text, audio, image | A frozen pretrained model's embedding (sentence embeddings, WavLM, DINOv2) | Later |

Audio plug-ins need Python 3.10 or newer (PyTorch, `penn` for FCNF0++). The
FCNF0++ checkpoint is verified by its SHA-256 before use; no model downloads
happen during prediction.

---

## 6. Integration

| Way | For |
|---|---|
| **Command line** | Builders on their own machine |
| **Embeddable labelling screen** (a web component) | Putting labelling inside an existing admin page, such as dev.willpowerlab.com. It talks to a local willab, or to a backend through the connector |
| **Local HTTP API and MCP** | Apps, agents, n8n and other workflows calling the model |
| **Model file** | Apps that run the model themselves (willpowerlab.com) |
| **Connector** (optional) | Storing projects in a backend instead of the local folder. A tiny interface: save and load examples and labels, versions and model files, and the review queue. First adapter: Supabase + Railway |

A connector never changes the honest checks: they always run in the framework.

---

## 7. The MVP (the bicycle)

The smallest version that carries Artur's tremble case, from the command line
plus the generated labelling screen:

1. Project creation, import (text CSV; audio folder + CSV), local storage.
2. The generated labelling screen for **audio** (player, waveform, interval for
   Yes) and **text**.
3. Seal, train (logistic regression), validate and set thresholds, score with
   error bar and simple-rule baseline, compare versions.
4. Plug-ins: **words** and **pitch**, with the pitch-track cache.
5. Unclear, and the simple out-of-scope check for audio.
6. `predict` on the command line, the local HTTP API and the model file.

**Not in the MVP:** images, other label set-ups, embeddings and voice-quality
plug-ins, the connector, browser export, MCP, Jev, hosted anything.

---

## 8. How we know it works

| # | Check | Passes when |
|---|---|---|
| 1 | Faster than building it by hand | First honest result on Artur's labelled tremble clips in about a day |
| 2 | No setup | Install and first run in a few commands on a Mac, no server or login |
| 3 | Data gets in cleanly | Every imported example keeps its group; nothing lost or duplicated |
| 4 | Honest checks hold | No group on both sides; thresholds don't move when test labels change |
| 5 | Quick iteration | One change re-scored in minutes, thanks to the cache |
| 6 | Unclear and out of scope work | Odd clips (whisper, singing, noise, another microphone) come back Unclear |
| 7 | Same answers everywhere | Command line, HTTP API and model file give the same answer for the same input |
| 8 | Really horizontal | A second, different case needs only its plug-in changed |

**Decision rule:** if checks 1, 2 and 5 fail for the tremble case, stop
generalising and build tremble directly.

---

## 9. Reference material

- **willab-filter** (prototype, text only): a working version of the loop for
  text, with a sealed test, versions, compare, Unclear cut-offs chosen on
  cross-validation, a local API, MCP, Docker and an n8n workflow. Apache-2.0.
  Not on GitHub; Artur has it as `willab-filter-0.2.0.zip`. Its design
  (section 4 here) is the starting point.
- **Tremble features:** the window features in section 5 match the earlier
  backend detector (`fcnf0pp-fragments-1`), so results can be compared.
