# F7: Help

```
F7: Help
├── F7.1: Help — the agent's whole reference
├── F7.2: Guides — what a good picture means and how each kind can be drawn
│   └── F7.2.1: A check before stopping — look at the picture and check it against a list
└── F7.3: What comes next — every answer names the commands and pages that can follow
```

Where an agent starts and what it may look up, all on the command line: help for the tool and guides for common kinds of diagram. The rest it learns from what `grafical` answers while it draws.

## F7.1: Help

How to use `grafical`: the agent's whole reference for the tool.

- **Commands:** [Global flags](../CLI.md#global-flags)

The entry page and one page per command hold everything an agent needs to use `grafical`.

- `--help` says what `grafical` is and what it does not draw.
- It says how to work and lists every way to draw, one line each by the story it tells.
  - Examples: a node beside a node · one path in order · two parts kept apart.
- Each command's help adds: its options · when to use it · what it draws · common mistakes · limits · an example.
- A command's arguments and options are named as its operation's fields.
- No page says what a refusal means, since the refusal's block says it.
- The help does not say how a kind of diagram is drawn, since the guides do.
- `--help` is the one way to a page, and there is no `grafical help <command>`.
- A command `grafical` does not have is refused with the word it most likely means.
  - `grafical help node` gives `ERROR unknown-command` with `found: help` and `likely: --help`.
  - `grafical node.set --help` gives `found: node.set` and `likely: node --set`.

- **Stance:** [How does an agent learn `grafical`?](../PHILOSOPHY.md#how-does-an-agent-learn-grafical)
- **Design:** [12. The command line comes first, and it holds all an agent needs](../DESIGNS.md#12-the-command-line-comes-first-and-it-holds-all-an-agent-needs)
- **How it works:** [How `grafical` answers](../specs/answers.md)
- **Why:**
  - [043. Help for the tool, guides for best practice](../specs/decisions/043-help-for-the-tool-guides-for-best-practice.md)

**Stories:**

- An agent reads `--help`, to start without being told how.

## F7.2: Guides

Guidance for an agent that wants it: what a good picture means to its reader, and how each common kind of diagram can be drawn. A guide guides and gives no orders, so the choice stays the agent's.

- **Commands:** [`guide`](../CLI.md#guide)

- `grafical guide` gives the general guidance for any diagram and names no command.
- At its foot it names the guide of each kind as reading the agent may also want.
- `grafical guide <name>` gives the guide of one kind, by what a diagram is about:

| About | Guides |
|---|---|
| what exists | architecture · C4 · infrastructure · dependency |
| what moves | data flow · event flow |
| a process | flowchart · swimlane |
| one thing's states | state machine |

- A guide of a kind says how such a diagram can or might be drawn and which conventions its reader knows, in `grafical`'s words.
- A guide of one kind names no other.
- A few other names find a guide too, such as `cloud` or `states`.
- A name that is no guide is refused as `unknown-guide` with the likely ones.
- The entry page names `grafical guide` once, and no command page names it.
- Today the guides give orders such as which edges to label, and `grafical guide` lists the guides before it guides.

- **Design:** [12. The command line comes first, and it holds all an agent needs](../DESIGNS.md#12-the-command-line-comes-first-and-it-holds-all-an-agent-needs)
- **How it works:** [How `grafical` answers](../specs/answers.md)
- **Why:**
  - [043. Help for the tool, guides for best practice](../specs/decisions/043-help-for-the-tool-guides-for-best-practice.md)
  - [143. A guide guides and is no manual](../specs/decisions/143-a-guide-guides-and-is-no-manual.md)

**Stories:**

- An agent reads how a kind of diagram can be drawn, to choose its own way with the conventions a reader knows.
- An agent checks its picture against a list before it stops, to catch more than one fault.

### F7.2.1: A check before stopping

An agent looks at its picture and checks it against a list before it stops.

- **Commands:** [`guide`](../CLI.md#guide)

- `grafical guide` holds the points of a good picture, written for an agent.
- The last step of the entry page's way of working tells an agent to look at the picture and check it against `grafical guide` before it stops.

- **Why:** [099. An agent checks its own picture against a list](../specs/decisions/099-an-agent-checks-its-own-picture-against-a-list.md)

## F7.3: What comes next

Every answer ends with what can follow it, so an agent learns where it can go from wherever it stands.

- **Commands:** [Output formats](../CLI.md#output-formats)

- An answer names the commands that can come next and the pages that say more.
- It names them and never says which to choose.
- A write's answer · a read's answer · a page of help · a guide each end with it.
- A problem's block keeps its `next`, which names the commands that can change that problem.
- A guide is named only at the foot of `grafical guide`.
- How each answer picks what it names is not designed yet.

- **Stance:** [How does an agent learn `grafical`?](../PHILOSOPHY.md#how-does-an-agent-learn-grafical)
- **Design:** [16. Every answer names what can come next](../DESIGNS.md#16-every-answer-names-what-can-come-next)
- **Why:** [142. Every answer names what can come next](../specs/decisions/142-every-answer-names-what-can-come-next.md)

**Stories:**

- An agent reads what can follow a write, to find a way it did not know `grafical` has.
