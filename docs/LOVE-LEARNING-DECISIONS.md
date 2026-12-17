# Love Learning: decisions

The founder's dated decisions about Love Learning, the lessons at
[willonski.com/love-learning](https://www.willonski.com/love-learning). This repository,
wilplus/love-learning, is their home: the lessons, the package, the tests and these docs. The
willonski.com site (wilplus/willonski-lab) serves a copy of `willab_ai/static` in
`public/love-learning`.

Entries N814 to N820 and N825 were moved here on 17 December 2026 from `docs/SPEC-DECISIONS-LOG.md`
in wilplus/backend-cursor, at the founder's ask: "all the documents, all the data, all connected to
it should be there, and not in backend-cursor". Their numbers are kept as they were, so references
between them still hold. Where they name willab-ai or willpowerlab.com, that was true on the day.

New decisions go at the end of this file, numbered L1, L2, and so on.

## L1 · Love Learning gets its own repository and lives on willonski.com (founder, the Claude Code chat, 17 December 2026)

1. **Name:** the lessons are called Love Learning ("love learning is actually cool too"). The Python package and its command keep the name willab-ai for now.
2. **Home on the web:** willonski.com/love-learning (lesson 1) and willonski.com/love-learning/leak (lesson 2): "we will just host it on the willonski.com/love-learning".
3. **Home for the work:** this repository, with every document and decision about it; none stay in backend-cursor ("all that is connected to this, please delete it from the backend cursor").
4. **willpowerlab.com/learn** redirects to willonski.com/love-learning, not permanently.

## Moved from the backend log

**N814 · The learning tool is a Python package that runs on the person's own computer and opens in their browser** (founder, the Claude Code chat, 15 December 2026, adopting a written proposal with "ok so it should work that way": "your tool is distributed as a Python package or GitHub repo that the user installs in one command and opens in their web browser"; "Your target users (agent builders, software engineers, coding bootcamp students) already use pip, git, and a browser every day"; "When someone does want to host their trained model ... you run the exact same Python server in a container"; "you do not need that [a desktop app] at all to launch and validate"). This is how the learning tool of N812 and N813 is delivered. N813 item 4 stands: nothing is hosted for others.

1. **Install in one command, start in one command:** `pip install` (or `git clone`), then a start command run inside the person's project folder.
2. **A small local web server** on the person's computer, at `127.0.0.1` only, serves the tool's pages to their own browser and reads and writes a `dataset.sqlite` file in that folder. Their recordings, labels and models stay in that folder.
3. **The same local server answers their own scripts:** `POST /predict` lets their code or local automations call the model they trained. It is their model on their machine, not a service WillpowerLab runs.
4. **No desktop installer** (no `.dmg` or `.exe`, no code signing) for the launch. A desktop wrapper is a later step, if ever.
5. **For people who already use pip, git and a browser:** builders, engineers and coding students.
6. **Hosting later reuses the same server,** run in a container; when and by whom is N812 item 2's later step.

Not decided here: the package's name (neither `willlab` nor `willpowerlab` is taken on PyPI today); whether the tool's pages are the admin and the chat of N813, and what happens to the hosted admin and chat on dev.willpowerlab.com; how the local server keeps other websites in the same browser from calling it (Jupyter uses a token); whether the trembling model's heavy dependencies (PyTorch, penn) are an optional extra; whether Artur's trained trembling model may ship, given that it was learned from speakers' recordings and their consent; the licence. As N812 says, every pending account and project deletion is completed before anything that holds personal data is removed.

No migration. No rules page yet.


**N815 · The first build of the learning tool is willab-ai: the approved design, served by the N814 package** (founder, the Claude Code chat, 15 December 2026, after reviewing the design canvas "Learning tool MVP (plan A)": "Terminology you learned not words ... And the rest is fine go and build it"; then, asked how to square the design with N814, choosing "Both: package serves the page"). How N812, N813 and N814 become the first thing built.

1. **A new repository, `willab-ai`,** separate from this one and from the frontend.
2. **The screens are the approved design, desktop and phone:** What we build, Your models, then five steps (Ask, Collect, Label, Train, Use) and Learn ("Terminology you've learned"). One idea per step, a check-yourself question beside it. The founder approved the words on those screens.
3. **The MVP model:** text messages, Yes or No answers, the 60 refund messages as the sample, or the person's own (pasted or a `.csv`).
4. **Five ways to learn, each trained in the page:** Weigh the words (logistic regression), Count the words (Naive Bayes), Nearest neighbours, Decision tree, My own rule (a baseline). Compare all tests each on the same five hidden sets of 12 and says when the difference is too small to call. Every number on screen comes from that training, none is written in.
5. **Use:** type any message and see which words decide; a slider shows which messages the small model would answer and which it would hand to an LLM. The LLM is not called.
6. **Delivered as N814 says:** one `pip install`, one start command, a local server at `127.0.0.1` only that serves the page and keeps the person's examples, labels and model in `dataset.sqlite` in their folder, and `POST /predict` for their own scripts. The page also opens on its own, without the server.
7. **Not in this build:** the Smart and Sound recipes, more than two answers, table data, real LLM calls, accounts, and the trembling model.

Not decided here: the licence; the PyPI name; the admin and the chat of N813 and what becomes of dev.willpowerlab.com.

No migration. No rules page.


**N816 · Build willab-filter: a local detector builder for people who put an LLM agent behind a filter** (founder, the Claude Code chat, 16 December 2026, after sending a prospect a description of it and asking "do we have it built?"; told that only part of it was, saying "build what the message promises ... and host it also on the github with a separate link to it", and confirming it needs no Supabase or Railway). The message promised: "You label real examples from your data as Yes, No or Unclear, train a small detector on them, and compare each version against the last one using precision, recall and F1 ... serve the detector on a local API, or as an MCP tool, and put it in front of your agent as a filter ... a sealed test set keeps you honest."

1. **A new repository, `willab-filter`,** separate from `willab-ai` (N815), which stays as it is.
2. **Three labels: Yes, No, Unclear.** Unclear examples are kept but not trained on or scored. The detector answers Unclear when it is less sure than a threshold the person sets; those are the cases the LLM sees.
3. **A sealed test set,** drawn once per project and never trained on. Drawing it again takes an explicit unseal, which is logged, because earlier results stop being comparable.
4. **Versions:** every training run is kept with its precision, recall and F1 on the sealed set, and compared with the one before: mistakes fixed, mistakes new, mistakes still there.
5. **Serving:** `POST /predict` on `127.0.0.1` with a token, and an MCP tool, so an agent calls the detector before the LLM. No network calls when predicting.
6. **Local only,** as N814: no Supabase, no Railway, no accounts.

Not decided here: the licence (the message says open-source; it is not until one is chosen); the PyPI name; whether willab-filter and willab-ai become one product.

No migration. No rules page.


**N817 · willab-ai becomes a lesson: one idea and one action per screen, simple enough for a 12-year-old** (founder, the Claude Code chat, 16 December 2026, looking at the live page: "is this as simple as for a 12 years old? can you make it an action per screen and that it is focused on teaching you"). This replaces N815 items 2, 4 and 5; the rest of N815 stands.

1. **Twenty screens in four chapters,** Learn, Teach, Test and Use. Each screen gives one idea in a sentence or two and asks for one thing: a tap, a choice, or typing.
2. **The learner meets seven words, one at a time:** model, classifier, label, data set, test, training, prediction.
3. **The path:** the learner labels 8 of the sample's messages; the other 52 come labelled, and the screen says so. They hide 12 for the test, guess the score, train, see the real score, tap the word that fooled it in one mistake, look at the words it learned, try their own messages, and learn that sure is not the same as right.
4. **One way to learn:** Weigh the words (logistic regression), trained in the page. With `willab-ai start` the trained model is saved, so `POST /predict` keeps working.
5. **What stops:** the four other algorithms and Compare all, the learner's own messages and `.csv`, the LLM slider, download and code snippets, saving or opening a file. They can come back as later lessons.

No migration. No rules page.


**N818 · The lesson fits the learner: kid, teen or adult, and four topics with a built-in trap** (founder, the Claude Code chat, 16 December 2026: "we define how old are you and what do you do and we adjust the few scenarios we have to the needs of the user"; then "go with your 4 and kid/teen/adult split"; and, after testing, asking that labels visibly matter, that quizzes allow a retry, that Back go one step back, and for "a bridge ('ChatGPT is a huge version of this that predicts the next word') and something to do at the end"). Adds to N817.

1. **Two taps first:** who's learning (kid 8 to 12, teen 13 to 17, adult), then a topic. Only the band is asked, never an age, and it is used only to choose examples and wording.
2. **Four topics,** each 60 written examples with a trap word that usually means Yes but not always: game-chat scams ("free") for kids, spoilers ("ending") for teens, server log errors ("error") and refund requests ("refund") for adults. Any topic can be picked by anyone.
3. **The learner's labels matter, visibly:** their 8 never go into the test, which is marked with the right answers, and a screen shows what their labels changed and the score on their labels against ours.
4. **A bridge to large language models** (they predict the next word, at a vastly bigger scale), then a next lesson (another topic) and a link to a feedback form, once the founder gives one.
5. **Not in it:** feedback saved inside the page, because people who only view a shared link cannot save anything there.

No migration. No rules page.


**N819 · The lesson names the algorithm and lets the learner compare another one** (founder, the Claude Code chat, 16 December 2026: asked "and at which step does it ask about the type of an algorithm", then "yes" to two screens after the result). Adds to N817 and N818.

1. **New word: algorithm,** a recipe for learning. The first model is named "Weigh the words"; teens and adults also see its real name, logistic regression.
2. **The learner picks one of three others:** Count the words (Naive Bayes), Copy the closest (nearest neighbours), Ask yes/no questions (decision tree). Kids see only the plain names.
3. **Which one won:** the chosen algorithm is trained on the same examples and tested on the same hidden 12; both scores sit side by side, with one test text where they disagree and the chosen one's reason. The lesson: no algorithm is best everywhere, so professionals try several on the same hidden test.

No migration. No rules page.


**N820 · One simple rule replaces Count the words** (founder, the Claude Code chat, 16 December 2026: "swap Count the words for something less alike"). Changes N819 item 2.

1. Count the words (Naive Bayes) mostly got the same texts right as Weigh the words, so the comparison often showed a draw.
2. **The third card is now One simple rule** (a hand-written rule, the baseline): it learns nothing and says Yes whenever the text has the topic's trap word. It makes clearly different mistakes and shows what learning from examples adds over a rule.

No migration. No rules page.


**N825 · Lesson 2: "Your model is worse than you think", text version** (founder, the Claude Code chat, 17 December 2026: "build the text version of lesson 1", the first of the course lessons the framework session handed over). Adds to N817.

1. **The lesson:** 60 messages from 6 customers who each write their own way; the question is whether the customer is happy. The same model is tested twice: on a shuffled 20 (a random split), then on 20 messages from 2 people it never met (a group split). The gap is the lesson; it is checked over 30 shuffles against every pair of people, so it is not a lucky draw.
2. **Why:** it shows what the model really learned (each person's own words), names data leakage, and ends with the voice case: keep each speaker on one side.
3. **Said on screen:** the messages were written to make the gap easy to see; in real data it is often smaller.
4. **Where:** willab-ai (leak.html), linked from the end of lesson 1, and willpowerlab.com/learn/leak.

No migration. No rules page.
