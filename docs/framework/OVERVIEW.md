# willab, willpowerlab.com and dev.willpowerlab.com

Three different things. This page says what each one is, what it is not,
and how they connect.

| | What it is | Who uses it | Server, login, database? |
|---|---|---|---|
| **willab** (specified in this folder) | A lightweight, local, open-source framework for building small, honestly tested models from your own labelled examples | Builders: Artur first, then anyone who needs a small private model fast | **No.** Runs on your own machine. A backend is optional, through a small connector |
| **willpowerlab.com** | The voice-coaching app | Speakers and coaches | **Yes.** People log in; it has a server and a database |
| **dev.willpowerlab.com** | willpowerlab's admin part: users and the other admin tasks | Artur and the admins | **Yes**, as part of willpowerlab |

## willab

- A framework, not an app and not a website you have to build.
- It takes your examples (text or audio first), lets you label them
  Yes / No / Unclear / Skip, keeps a sealed test set, trains a small model on top
  of a big pretrained one, scores it honestly, compares versions mistake by
  mistake, and serves the model locally.
- Its labelling screen is generated from the type of your data, so you embed
  it in an admin page instead of building one.
- Everything is stored in one local project folder, with training and test data
  kept apart.
- Full description: [SPEC.md](SPEC.md).

## willpowerlab.com

- The voice-coaching product people log into.
- It uses models built with willab, starting with the vocal-tremble detector.
  It receives them as exported model files, or calls a running willab
  through its local API or MCP.
- It does not train models itself.

## dev.willpowerlab.com

- The admin side of willpowerlab: users and the other admin tasks.
- Its current AI section (Admin → AI labelling and the tremble training code)
  is to be removed and cleaned out. Its labels were already deleted, so no data
  is lost by removing it.
- When labelling is needed in the admin, it embeds willab's generated labelling
  screen instead of having its own.

## How they connect

```mermaid
flowchart LR
  subgraph willab["willab · local framework (spec in docs/framework)"]
    L[Generated labelling screen] --> E[Engine: seal, train, score, compare]
    E --> M[Model file + local API / MCP]
  end
  subgraph wpl["willpowerlab"]
    A["dev.willpowerlab.com · admin"]
    U["willpowerlab.com · app (login, server, database)"]
  end
  A -- embeds --> L
  M -- model file or API --> U
  E -. optional connector .-> DB[(Supabase + Railway or your own backend)]
```

## Decisions still to record

These are founder decisions made in conversation. The backend repository's
rules require each one in its decisions log (`docs/SPEC-DECISIONS-LOG.md` in
`wilplus/backend-cursor`):

1. **willpowerlab.com is an app with logins, a server and a database.** This
   reverses N812 ("local, static, nothing hosted for now").
2. **willab is a separate framework,** specified here in `docs/framework` and built from scratch.
3. **The AI section of dev.willpowerlab.com is removed;** labelling moves to
   willab's embedded screen.
