# F3: Editing

```
F3: Editing
├── F3.1: Operations — one named command per change
├── F3.2: Trying a change — see counts before writing
├── F3.3: IDs — the caller names every element
│   └── F3.3.1: IDs from the engine — an object given no ID takes one the engine makes
├── F3.4: Refusals — a wrong operation is refused with facts
├── F3.5: Merging — several nodes become one
├── F3.6: More combinations of operations — one operation for a common edit
├── F3.7: Moving — objects placed in a stated order
│   └── F3.7.1: Moving a group across layers — a group goes up or down some layers in one command
└── F3.8: Speed — every operation and command answers fast
```

An agent changes a diagram only through named operations, and `grafical` checks each one before it writes anything. The agent sends one command at a time, can try a change before making it, and names every element itself. When something is wrong, the write is refused, the file stays as it was, and the refusal says what happened and which commands can change it.

Every failure leaves the file as it was and says what happened, in the block described under [F3.4: Refusals](#f34-refusals).

- **An operation is wrong:** refused with a code, the facts and the commands that can change it ([F3.4: Refusals](#f34-refusals)).
  - The ones about names are in [F3.3: IDs](#f33-ids).
- **The picture would draw wrong:** the write is refused as a defect.
  - `overflow` for a label that does not fit ([F1.1.2: Labels and sublabels](F1-elements.md#f112-labels-and-sublabels)).
  - `label-blocked` for a label with no place ([F2.7: How edges are drawn](F2-layout.md#f27-how-edges-are-drawn), [F1.3.6: Walls](F1-elements.md#f136-walls) and [F1.3.7: Notes](F1-elements.md#f137-notes)).
  - `title-blocked` for a group's label ([F1.3.1: Groups](F1-elements.md#f131-groups)).
- **The picture holds a measured condition:** written, and reported as a warning ([F5.3: Warnings](F5-checking.md#f53-warnings)).
- **A file cannot be read:** nothing is drawn from it.
  - A line `grafical` cannot read is `bad-line` with its number.
  - A missing stylesheet fails every command that reads the diagram ([F4.4: A stylesheet of your own](F4-look.md#f44-a-stylesheet-of-your-own)).
  - A file written by a newer `grafical` is refused rather than guessed at ([F6.1: The diagram file](F6-output.md#f61-the-diagram-file)).
- **A command line is wrong:** a usage error prints a block, and a command that does not exist is refused with the one it most likely means ([F7.1: Help](F7-help.md#f71-help)).

## F3.1: Operations

Every change to a diagram is one named operation, run as a command. The diagram file is `<name>.grafical` by convention.

- **Commands:**
  - [`diagram`](../CLI.md#diagram)
  - [`node`](../CLI.md#node)

- An operation is a command such as `node --set` that names its file, a noun and a verb.
- Every noun takes `--set` to make or change an object and `--remove` to remove it, and a noun with a place takes `--move`.
  - `--set` changes only the attributes it names, and run twice it changes nothing.
- One command is one write, and a shell chains many commands in one call.
- Every write says what happened and names each object it made, changed or removed.
- A block follows for each problem.
  - A block says what the write is refused for, or which measured condition the picture holds ([F3.4: Refusals](#f34-refusals) and [F5.3: Warnings](F5-checking.md#f53-warnings)).
  - A refused write changes nothing.
- The command line refuses an unknown option, a missing argument and an unknown command with a block like any refusal.

- **Stance:** [What does a change do?](../PHILOSOPHY.md#what-does-a-change-do)
- **Design:** [1. Operations are the only way a diagram changes](../DESIGNS.md#1-operations-are-the-only-way-a-diagram-changes)
- **How it works:**
  - [The command line](../specs/ARCHITECTURE.md#the-command-line)
  - [The operations](../specs/operations.md)
- **Why:**
  - [001. Operations over whole-file rewrites](../specs/decisions/001-operations-over-whole-file-rewrites.md)
  - [107. Every noun is changed by `--set`, `--move` and `--remove`](../specs/decisions/107-every-noun-is-changed-by-set-move-and-remove.md)
  - [069. One name for each thing, and a name says what it is](../specs/decisions/069-one-name-for-each-thing-and-a-name-says-what-it-is.md)
  - [105. One command is one write, and running it twice changes nothing](../specs/decisions/105-one-command-is-one-write-and-running-it-twice-changes-nothing.md)

**Stories:**

- An agent changes a diagram with one named command, to move only what it named.

## F3.2: Trying a change

See what a command would do before making it.

- **Commands:** [Global flags](../CLI.md#global-flags)

Every command that writes takes `--try`, which writes nothing. It shows the changes the write would make with the drawing's counts before and after it. The agent decides what to try, and `grafical` measures.

- A command that the write would refuse is refused the same way.

- **Design:**
  - [3. The engine never chooses for the agent](../DESIGNS.md#3-the-engine-never-chooses-for-the-agent)
  - [8. Answers are data a script can read](../DESIGNS.md#8-answers-are-data-a-script-can-read)
- **How it works:** [How `grafical` answers](../specs/answers.md)
- **Why:**
  - [022. Records over prose](../specs/decisions/022-records-over-prose.md)
  - [033. The agent states every order](../specs/decisions/033-the-agent-states-every-order.md)
  - [105. One command is one write, and running it twice changes nothing](../specs/decisions/105-one-command-is-one-write-and-running-it-twice-changes-nothing.md)

**Stories:**

- An agent tries a move with `--try`, to see whether crossings fall before it writes the move.

## F3.3: IDs

The caller names every layer, group, lane, column, wall, node, edge and text, and a name never changes while the element exists.

- A rename changes the label, never the ID.
- An edge's ID such as `api-db` is the agent's too, and follows the rule of every other ID.
  - An edge whose ends change keeps its ID.
- `--set` on an ID that exists changes that object.
  - An ID another sort of object holds is refused as `duplicate-id`.

- **Design:** [1. Operations are the only way a diagram changes](../DESIGNS.md#1-operations-are-the-only-way-a-diagram-changes)
- **How it works:** [The operations](../specs/operations.md)
- **Why:** [001. Operations over whole-file rewrites](../specs/decisions/001-operations-over-whole-file-rewrites.md)

**Stories:**

- An agent names every element, to refer to it later without it ever changing.

### F3.3.1: IDs from the engine

An object the agent gives no ID takes one the engine makes, so the agent names only what it will refer to.

- `--set` with `--id` makes the object when the ID is new and changes it otherwise.
- `--set` without `--id` makes a new object each time, and the answer gives its ID.
- No two objects share an ID, and an ID the agent gives that the engine already made is refused as `duplicate-id`.
- The blocks of marks · edges' labels · orders take their IDs this way too, so no node can take one of them.
  - Today the engine names them such as `api-top-left` · `x-z-label` · `a-order`, and `node --set a-order` is written beside such a block while `check` answers `OK`.
- How the engine makes an ID and how a mark is named on the command line are not designed yet.

- **Why:** [141. An object takes the agent's ID and otherwise one the engine makes](../specs/decisions/141-an-object-takes-the-agent-s-id-and-otherwise-one-the-engine-makes.md)

## F3.4: Refusals

A wrong operation is refused at once, and nothing is written. Each problem is a block that says what happened and what caused it, gives the facts and names the commands that can change it.

- **Commands:** [Output formats](../CLI.md#output-formats)

```text
REFUSED
<problems>
  ERROR unknown-type
    description: No type has the name, or it is a type of another sort of object.
    source: grafical -f arch.grafical node --set db --layer storage --label DB --type database
    detail:
      field: type
      found: database
      likely: store
      near: -
      allowed: service, store, queue, external, actor, state, terminal, decision, initial, final, choice
    next: type --set
</problems>
```

- The description says what happened and never what to do.
- The detail carries what the agent needs to find the change itself, such as the first and last layers a group's frame covers.
  - No refusal writes the change for it.
- A typo gets the closest IDs and the value it most likely meant.

- **Design:** [7. A refusal gives the facts, and the agent writes the fix](../DESIGNS.md#7-a-refusal-gives-the-facts-and-the-agent-writes-the-fix)
- **How it works:** [How `grafical` answers](../specs/answers.md)
- **Why:**
  - [043. Help for the tool, guides for best practice](../specs/decisions/043-help-for-the-tool-guides-for-best-practice.md)
  - [047. Refusals say what happened and which commands can change it](../specs/decisions/047-refusals-say-what-happened-and-which-commands-can-change-it.md)

**Stories:**

- An agent that asks for something wrong gets what happened and which commands can change it, to fix it alone.

## F3.5: Merging

Several nodes become one, and a node goes with its edges.

- **Commands:** [`node`](../CLI.md#node)

- `node --merge` replaces nodes with one new node where the first one was.
  - It keeps each of their edges once and drops the edges between them.
  - It may reuse a merged node's ID.
  - Nodes aligned to a merged node lose the alignment.
  - Nodes attached to a merged node are attached to the new one.
- `node --remove` takes the node's edges with it and reports their IDs.
  - A node that others are attached to stays while they are (`attach-anchor`).

- **Design:**
  - [1. Operations are the only way a diagram changes](../DESIGNS.md#1-operations-are-the-only-way-a-diagram-changes)
  - [3. The engine never chooses for the agent](../DESIGNS.md#3-the-engine-never-chooses-for-the-agent)
- **How it works:** [The operations](../specs/operations.md)
- **Why:** [013. Curation stays with the agent](../specs/decisions/013-curation-stays-with-the-agent.md)

**Stories:**

- An agent merges nodes, to change the picture without redrawing it.

## F3.6: More combinations of operations

One operation for a common edit or a common shape, such as "put a cache between the API and the database".

- **Design:** [1. Operations are the only way a diagram changes](../DESIGNS.md#1-operations-are-the-only-way-a-diagram-changes)

**Stories:**

- An agent makes a common edit in one operation, to spend fewer steps.

## F3.7: Moving

`--move` places objects in the order it names them, so one command states a whole layer's order.

- **Commands:**
  - [`node`](../CLI.md#node)
  - [`layer`](../CLI.md#layer)
  - [`group`](../CLI.md#group)
  - [`lane`](../CLI.md#lane)
  - [`column`](../CLI.md#column)

- Every noun with an order takes `--move`: nodes · layers · groups · lanes · columns · styles.
  - A region with an order moves to one of four places: first · last · before another · after another.
  - Several objects keep the order given among themselves.
  - One that cannot move refuses them all.
- A swap is one move, such as `node --move b --before a`.
- A move changes only a place: an order, and for a node its layer or the side of the node it is attached to.
  - A member joins or leaves a group, a lane or a column with `--set`.

- **Stance:** [Why does a diagram get worse as it grows?](../PHILOSOPHY.md#why-does-a-diagram-get-worse-as-it-grows)
- **Design:** [1. Operations are the only way a diagram changes](../DESIGNS.md#1-operations-are-the-only-way-a-diagram-changes)
- **Why:**
  - [107. Every noun is changed by `--set`, `--move` and `--remove`](../specs/decisions/107-every-noun-is-changed-by-set-move-and-remove.md)

**Stories:**

- An agent moves several nodes in one command, to rearrange a picture in one step.

### F3.7.1: Moving a group across layers

A group goes up or down some layers in one command, with every member it holds.

- Today a group moves as one block within the layers it spans.
  - To other layers its members go by `node --move --layer`, one command for each layer the group spans.
- How the command reads is not designed yet.

- **Stance:** [Why does a diagram get worse as it grows?](../PHILOSOPHY.md#why-does-a-diagram-get-worse-as-it-grows)
- **Design:** [1. Operations are the only way a diagram changes](../DESIGNS.md#1-operations-are-the-only-way-a-diagram-changes)

**Stories:**

- An agent moves a whole system one layer down, to make room for what calls it.

## F3.8: Speed

Every operation and every command answers fast enough that an agent never waits on `grafical`, at any size of picture it draws.

- An operation and a command answer within the time the goals set for speed.
- How it is made fast is not designed yet.

- **Design:** [4. A change keeps every fact it does not name](../DESIGNS.md#4-a-change-keeps-every-fact-it-does-not-name)

**Stories:**

- An agent tries a dozen orders of a layer in a row, to pick the best without waiting.
