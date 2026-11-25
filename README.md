# `grafical`

![How grafical works: a coding agent sends operations to grafical, which validates and applies them, writes the diagram file, lays out and routes the picture, renders SVG and PNG, and checks it, sending facts and counts back to the agent.](docs/images/pipeline.png)

> Diagrams that coding agents build in small, checked steps.

[![CI](https://github.com/jinhuang712/grafical/actions/workflows/ci.yml/badge.svg)](https://github.com/jinhuang712/grafical/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

An agent states what a diagram says, one operation at a time: this node is in that layer, connected to that one, colored like this. `grafical` decides where everything goes and lays the picture out again after every change. **The agent never gives a coordinate**, so only what it named changes and the picture is always aligned and tidy.

`grafical` drew the picture above itself, from [docs/images/pipeline.grafical](docs/images/pipeline.grafical).

## What it does

- 🪜 **Small steps:** every change is one command, such as `node --set` or `edge --set`.
  - A change keeps every fact it does not name.
  - `--try` shows what a change would do and writes nothing.
- ⚙️ **The engine does the dirty work:** it sizes, places and spaces every node.
  - It routes every edge and checks every write for defects.
  - A mistake is refused at once, with the facts to fix it.
- 🎨 **Looks are free, places are facts:** an agent may pick any color or edge width.
  - It states a node's place as a fact such as a layer, never as a coordinate.
- 📁 **A file in git:** the diagram is one `.grafical` file.
  - The same file gives the same SVG and PNG on any machine.
  - `grafical diff` shows a change as operations.
- 🤖 **Made for agents:** an agent learns `grafical` from `grafical --help`.
  - Every reply is facts and counts, never advice.

## Install

```sh
git clone https://github.com/jinhuang712/grafical.git && cd grafical && pnpm install
```

[INSTALL.md](INSTALL.md) has what it needs first and how to check it worked.

## How to use

An agent's prompt only has to say to draw with `grafical`. Here is what an agent does to draw a service and its database:

```sh
grafical -f arch.grafical diagram --set --title "Order flow"
grafical -f arch.grafical layer --set app,data
grafical -f arch.grafical node --set api --label "Order API" --type service --layer app
grafical -f arch.grafical node --set db --label Postgres --type store --layer data
grafical -f arch.grafical edge --set api-db --from api --to db --label writes
grafical -f arch.grafical render --png arch.png
```

Adding a cache later is two more steps, and the API and Postgres keep their layers and their order:

```sh
grafical -f arch.grafical node --set cache --label Redis --type store --layer data --after db
grafical -f arch.grafical edge --set api-cache --from api --to cache --label reads
```

| Before | After |
|---|---|
| ![Order flow: the Order API writes to Postgres.](docs/images/order-flow-before.png) | ![Order flow with a cache: the Order API writes to Postgres and reads from Redis.](docs/images/order-flow-after.png) |

To watch an agent draw, open a window that redraws on every change:

```sh
grafical -f arch.grafical view
```

> 💡 From a clone, write `node src/cli/main.ts` in place of `grafical`.

## Architecture

Every write runs the same parts, and only the agent's operations go in:

```text
agent ──────command───────> command line ──records──> agent
                              │    └──writes──> diagram file (.grafical, in git)
                              │ one write
                              ▼
                            pipeline ── problems ──> command line
                              │ operations
                              ▼
                            operations ── refusals ──> pipeline
                              │ facts
                              ▼
  text measurer ──> layout: placement ⇄ routing ──> text placement <── theme
                              │ laid-out picture
                              ├──> checker ── defects, warnings, counts ──> command line
                              └──> renderer ──> SVG ──> PNG
```

## Docs

- [PROPOSAL.md](PROPOSAL.md): why `grafical` exists and what it won't do.
- [PHILOSOPHY.md](PHILOSOPHY.md): the questions `grafical` takes a stance on.
- [DESIGNS.md](DESIGNS.md): what every design change must meet.
- [FEATURES.md](FEATURES.md): what it does and will and won't do.
- [CLI.md](CLI.md): every command, what it prints and how it fails.
- [plan/GOALS.md](plan/GOALS.md): the checks that say whether it works.
- [plan/ROADMAP.md](plan/ROADMAP.md): what is done and what comes next.
- [plan/ISSUES.md](plan/ISSUES.md): the agreed work that adds no feature, such as a fix or a refactor.
- [plan/TODO.md](plan/TODO.md): the questions and ideas nobody has agreed to yet.
- [specs/ARCHITECTURE.md](specs/ARCHITECTURE.md): the parts and how they connect.
  - [specs/operations.md](specs/operations.md): the operations.
  - [specs/grafical-file.md](specs/grafical-file.md): the .grafical file.
  - [specs/placement.md](specs/placement.md): placement.
  - [specs/routing.md](specs/routing.md): routing.
  - [specs/labels.md](specs/labels.md): text placement.
  - [specs/text.md](specs/text.md): the text measurer.
  - [specs/theme.md](specs/theme.md): the theme.
  - [specs/checks.md](specs/checks.md): the checker.
  - [specs/rendering.md](specs/rendering.md): the renderer.
  - [specs/answers.md](specs/answers.md): how `grafical` answers.
  - [specs/benchmark.md](specs/benchmark.md): how the benchmarks run.
- [specs/decisions](specs/decisions/README.md): each fork taken and what was not chosen.
- [GLOSSARY.md](GLOSSARY.md): one name for each thing.
- [INSTALL.md](INSTALL.md): how to install, update and remove it.
- [CHANGELOG.md](CHANGELOG.md): what changed in each release.
- [AGENTS.md](AGENTS.md): what an agent must know before it acts here.
- [CONTRIBUTING.md](CONTRIBUTING.md): how a change is made and checked.

## License

[MIT](LICENSE).
