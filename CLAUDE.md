# Love Learning

A free, hands-on course for learning how small AI models are built, live at
willonski.com/love-learning.

- **Start with [docs/COURSE.md](docs/COURSE.md).** It is the one page that
  says what the course is: who it is for, its principles, every lesson's
  structure, the feedback log, the open questions and how to change it.
- **Founder decisions** go in [docs/LOVE-LEARNING-DECISIONS.md](docs/LOVE-LEARNING-DECISIONS.md)
  as the next L number, with the founder's words and date.
- **When the founder passes on what users said,** add a row to the feedback
  log in docs/COURSE.md (role, not name, unless they agree), and update the
  structure and open questions if anything changes.
- **Words on screen** need the founder's OK.
- **Tests:** `python3 -m unittest discover -s tests` before pushing.
- **Publishing:** the live site is `wilplus/willonski-lab`, which serves a copy
  of `willab_ai/static` in `public/love-learning/`. Merging there deploys
  willonski.com.
- `docs/framework/` is the spec of the willab framework, kept by its own
  session.
