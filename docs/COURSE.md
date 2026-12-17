# Love Learning: the course (MVP)

The one document that says what the course is, how it is built, what is live,
what users told us, and what comes next. When something changes, it changes
here first. Dated decisions with the founder's words stay in
[LOVE-LEARNING-DECISIONS.md](LOVE-LEARNING-DECISIONS.md); this page links to
them by number.

Last updated: 17 December 2026.

---

## 1. What it is

A free, hands-on course where people learn how small AI models are built by
building one in their browser. No account, no install, no data leaves the
computer.

- **Live:** [willonski.com/love-learning](https://www.willonski.com/love-learning)
- **Code, lessons, tests, docs:** this repository, `wilplus/love-learning`
- **The website copy:** `wilplus/willonski-lab`, folder `public/love-learning`
  (copied from `willab_ai/static` here)
- **Offline version:** the Python package in this repository (`willab-ai start`)
  serves the same lessons on 127.0.0.1 and saves the learner's model

## 2. Who it is for

| Audience | What they get | Status |
|---|---|---|
| Learners: kids (8 to 12), teens (13 to 17), adults | The idea of a model, honest testing, and its limits, by doing | Lesson 1 adapts its words and topics to kid, teen or adult |
| Instructors of ML courses | Ready lessons for a class on the lessons courses find hard to make tangible: held-out tests, leakage, confidence | Not yet offered to anyone |
| Instructors of agentic-AI courses | The gate lesson: a cheap model in front of an LLM | Lesson not built |

## 3. Principles (how every lesson is built)

1. **One idea and one action per screen.** A screen asks for one tap.
2. **Learn by doing, guess first.** The learner predicts before seeing the result.
3. **Every number is computed live.** Nothing on screen is written in; the model trains in the browser.
4. **Honest testing is the spine.** Hidden test data, no peeking, and say plainly when a score flatters.
5. **Show the limits.** Word-counting is a shortcut, sure is not right, a draw can happen.
6. **New words are introduced one at a time** with a "New word" tag, and collected on the last screen.
7. **Quizzes let you try again** and explain the wrong answer.
8. **Back goes one step back.** Every screen is its own address (`#step-N`).
9. **Works on a phone.**
10. **The founder approves the words on screen.**

## 4. Structure: the lessons

### Lesson 1 · Teach a computer
`/love-learning` · about 30 screens · decisions N817 to N820

| Chapter | Screens |
|---|---|
| Start | Who's learning (kid, teen, adult) · Pick a topic · Train a model to … · A model learns from examples · It answers one question |
| Teach | You are the teacher · 8 labels, one per screen · Nicely labelled (the data set) |
| Test | Hide some · Guess first · Now it learns (training) · Right on X of 12 · There's more than one way to learn (pick an algorithm) · Which one won |
| Use | Did it copy you? · A mistake (tap the word that fooled it) · Look inside its head · Try it yourself · Sure is not the same as right · ChatGPT is a huge version of this idea · You built a model! |

- **Topics,** each 60 written examples with a trap word: gaming scams ("free", kid), spoilers ("ending", teen), server log errors ("error", adult), refunds ("refund", adult).
- **Algorithms:** Weigh the words (logistic regression) first; then one of One simple rule (a hand-written baseline), Copy the closest (nearest neighbours), Ask yes/no questions (decision tree).
- **Terms learned:** model, classifier, label, data set, test, training, prediction, algorithm, large language model.

### Lesson 2 · Your model is worse than you think
`/love-learning/leak` · 13 screens · decision N825

| Chapter | Screens |
|---|---|
| Start | Your model is worse than you think · Meet the customers (6 people, 60 messages) |
| Shuffle | Way 1: shuffle, then hide 20 · Train and test (17 of 20) · Who wrote the test? (quiz) |
| Apart | Way 2: keep people apart (hide 2 people) · Guess first · Train and test (11 of 20, side by side) |
| Why | What did it really learn? (each top word belongs to one person) · A new customer, through its eyes · Not a lucky draw (30 shuffles vs every pair) · The voice case (quiz) · You caught it |

- **Terms learned:** random split, group split, data leakage.
- **Honesty note on screen:** the messages are written to make the gap easy to see; in real data it is often smaller.
- **Guarded by a test:** keeping people apart must score at least 4 lower than the shuffle.

### Planned

| # | Lesson | Idea | Blocked on |
|---|---|---|---|
| 3 | Build a gate in front of your LLM | Yes / No / Unclear; only Unclear goes to the LLM (cost, speed, safety) | willab-filter is not on GitHub yet |
| 4 | Your model is worse than you think, with voices | Lesson 2 on real recordings: random split vs speakers kept apart | Pitch model in the browser, and a dataset whose licence allows it (RAVDESS is non-commercial) |
| 5 | What a pitch model hears | Pitch extraction running in the browser | A lesson around the working demo |

## 5. How we will know it works

For the MVP, by talking to people, not by numbers on screen.

- **Instructors:** do they use a lesson in class, and do they ask for the next one?
- **Learners:** can they explain, in their own words, why a shuffled test can lie?
- **Where they stop:** which screen they give up on (asked, not tracked).

There is no analytics and no feedback form yet. The end of lesson 1 has a slot
for a form link once there is one.

## 6. Feedback log

What users said, newest first. One row per conversation or session. Say who
(role, not name, unless they agree), which lesson, what they said, and what we
changed.

| Date | Who | Lesson | What they said | What we changed |
|---|---|---|---|---|
| 16 Dec 2026 | Founder (testing) | 1 | Labels didn't matter; "No refund needed" came out Yes and looked like a bug; quizzes locked; Back jumped; no bridge to LLMs and nothing to do at the end | Learner's labels kept out of the test and a "Did it copy you?" screen; a note when a negation fools it; quizzes retry; one-step Back; the LLM screen, next lesson and feedback slot (N818) |
| 16 Dec 2026 | Founder | 1 | It never asks about the kind of algorithm | Two algorithm screens (N819); Count the words swapped for One simple rule (N820) |

## 7. Open questions

- Which 2 or 3 instructors get the lessons first (ML course, agentic-AI bootcamp, speech science)?
- What should a student walk away with: the terms, the habit of asking "who will it meet that it never saw?", or a model they keep?
- Is lesson 1 too long for one class period?
- The words on lesson 2's screens: not yet read through by the founder as a whole.
- A feedback form: which tool, and what to ask.
- The package and command are still called `willab-ai`. Rename them?
- `wilplus/willab-ai` still exists, one commit behind this repository. Keep, archive or delete?

## 8. How to change the course

1. Change the lesson in `willab_ai/static/` here and run `python3 -m unittest discover -s tests`.
2. Update this page: the structure, the feedback log row, and the open questions.
3. Record a founder decision in [LOVE-LEARNING-DECISIONS.md](LOVE-LEARNING-DECISIONS.md) as the next L number, with their words.
4. Copy the changed files to `wilplus/willonski-lab` under `public/love-learning/` (asset paths in the two HTML files start with `/love-learning/`). Merging there deploys willonski.com.
