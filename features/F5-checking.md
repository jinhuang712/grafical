# F5: Checking

```
F5: Checking
├── F5.1: Show — the diagram as facts
│   └── F5.1.1: Everything about one object — `show <id>` gives an object's place, ties, looks and problems
├── F5.2: Counts — facts about how the picture is drawn
├── F5.3: Warnings — measured conditions a write reports
│   ├── F5.3.1: Bent edges — `bent-edge`
│   ├── F5.3.2: Edges passing a layer — `passing-layer`
│   ├── F5.3.3: Edges across a group — `edge-across-group`
│   ├── F5.3.4: Tight edges — `tight-edges`
│   ├── F5.3.5: Crowded labels — `crowded-label`
│   ├── F5.3.6: Lonely nodes — `lonely-node`
│   ├── F5.3.7: An edge per member — `edge-per-member`
│   ├── F5.3.8: Crossings — `crossing`
│   ├── F5.3.9: Nodes aside — `node-aside`
│   └── F5.3.10: The faults a reader meets — a warning for each fault the owner's eye found
├── F5.4: Check — defects, warnings and counts on demand
└── F5.5: A clearer command line — answers, status and the viewer read at a glance
```

How an agent knows a diagram came out right. It reads the diagram as facts, counts and warnings, and checks the file on demand.

## F5.1: Show

The agent's view of a diagram, in place of reading the file.

- **Commands:** [`show`](../CLI.md#show)

- `show` prints the diagram in the same words as the operations, with every object in its order.
  - A line says what an object is, such as its ID, label, type and members, then each attribute it holds as `flag=value` in the order of its block, `style=a,b` and `like=x` included.
- `show <id>` gives one object with its own values in the words of the file, and [F5.1.1: Everything about one object](#f511-everything-about-one-object) gives the rest.
- `show <id>` gives these on the object as blocks of their own: its label · its marks · its note.
- `show` gives whatever the picture shows, and never a coordinate or how the engine worked.
- `show --drawn` prints how the picture is drawn, as records with no advice:
  - Each node's place: layer · order · size · edges by side.
  - Each edge's route: sides · bends · length · shortest length · layers skipped · edges crossed · layers passed.
  - Each wall's length and the edges through it.
  - What each gap between two layers holds: edges · crossings · tight pairs · crowded labels.
    - It shows the agent which choice of layers costs.
  - How each note is drawn.
  - The edges bundled together, and the totals.

- **Design:**
  - [8. Answers are data a script can read](../DESIGNS.md#8-answers-are-data-a-script-can-read)
  - [12. The command line comes first, and it holds all an agent needs](../DESIGNS.md#12-the-command-line-comes-first-and-it-holds-all-an-agent-needs)
- **How it works:** [How `grafical` answers](../specs/answers.md)
- **Why:**
  - [043. Help for the tool, guides for best practice](../specs/decisions/043-help-for-the-tool-guides-for-best-practice.md)
  - [022. Records over prose](../specs/decisions/022-records-over-prose.md)
  - [117. `show` gives what the picture shows and never the engine's inside](../specs/decisions/117-show-gives-what-the-picture-shows-and-never-the-engine-s-inside.md)

**Stories:**

- An agent reads the diagram as facts, to see what it drew without reading the file.

### F5.1.1: Everything about one object

`show <id>` gives one object of any sort, styles and types too, with as much as it can:

- Its own values.
- Its place: its layer · its order and its neighbours · its group · its lane · its column.
- What it touches: the edges in and out with their other ends · its notes · its marks · its badge · what refers to it.
- Each look with where it comes from: the object · a style · `like` · its type · the stylesheet.
- How it is drawn, as its record under `--drawn`.
- The warnings and defects that name it.
- Today a style cannot be shown, and `show warm` is refused as `unknown-command`.
  - So is the ID of a label, a mark or a note, such as `show api-db-label`, though `show api-db` names it.
- How the answer reads is not designed yet.

- **Why:** [117. `show` gives what the picture shows and never the engine's inside](../specs/decisions/117-show-gives-what-the-picture-shows-and-never-the-engine-s-inside.md)

**Stories:**

- An agent asks why a node is red, to find the style that colors it.

## F5.2: Counts

After `check` and `render`, `grafical` prints the drawing's counts, such as crossings, bends and the canvas's size. They are facts, with no threshold and no advice: what they mean is the agent's to judge.

- **Commands:** [Output formats](../CLI.md#output-formats)

Five counts say how the picture is drawn, and each place they count is also a warning in [F5.3: Warnings](#f53-warnings):

- `bent` counts the edges drawn with more than two bends.
- `passing` counts the edges that run among the nodes of a layer they do not connect.
- `across` counts the edges that cross the frame of a group holding neither of their ends.
- `tight` counts the pairs of runs of two edges closer than 12 px for more than 100 px.
  - Two runs of one bundle are left out.
- `crowded` counts the edge labels with less than 8 px of room on two or more sides.

- **Stance:** [Who owns what?](../PHILOSOPHY.md#who-owns-what)
- **Design:** [8. Answers are data a script can read](../DESIGNS.md#8-answers-are-data-a-script-can-read)
- **How it works:** [The checker](../specs/checks.md)
- **Why:**
  - [022. Records over prose](../specs/decisions/022-records-over-prose.md)
  - [036. Composition counts](../specs/decisions/036-composition-counts.md)

**Stories:**

- An agent reads the counts after a write, to know how the picture is drawn.

## F5.3: Warnings

A write prints a warning block for each measured condition the picture now holds that it did not before, and never refuses for one. A warning judges nothing: whether the condition matters is the agent's to decide.

- A write also says how many warnings it brought and cleared, and how many the picture holds.
- `check` and `render` print every warning.

- **Commands:** [Output formats](../CLI.md#output-formats)

- **Design:** [6. Every write is checked, and each defect has an owner](../DESIGNS.md#6-every-write-is-checked-and-each-defect-has-an-owner)
- **How it works:** [The checker](../specs/checks.md)
- **Why:**
  - [108. An answer says what happened, and a write reports only what it changed](../specs/decisions/108-an-answer-says-what-happened-and-a-write-reports-only-what-it-changed.md)
  - [050. An edge from every node of a group is a warning](../specs/decisions/050-an-edge-from-every-node-of-a-group-is-a-warning.md)

**Stories:**

- An agent reads the warnings, to find the edge or node its choices made awkward.

### F5.3.1: Bent edges

`bent-edge` names an edge with more than two bends.

- Detail: `edge` · `bends` · `skip`, the layers between its ends' layers.

### F5.3.2: Edges passing a layer

`passing-layer` names an edge that passes among the nodes of layers between its ends and meets none of them.

- A bar the agent let the edge pass with `--pass on` is left out, since the edge already says it passes.
- Detail: `edge` · `layers`.

### F5.3.3: Edges across a group

`edge-across-group` names an edge through the frame of a group holding neither of its ends.

- Detail: `edge` · `groups`.

### F5.3.4: Tight edges

`tight-edges` names runs of two edges under 12 px apart for over 100 px.

- Detail: `edges` · `over`, the pixels they share.

### F5.3.5: Crowded labels

`crowded-label` names an edge's label with under 8 px of room on two sides.

- Detail: `edge`.

### F5.3.6: Lonely nodes

`lonely-node` names a node no edge reaches.

- It has no edge of its own and none to its group, layer or lane.
- Detail: `node`.

### F5.3.7: An edge per member

`edge-per-member` names a group of two or more where every node has an edge to one end outside it, or from it.

- The edges are alike in all of these: type · label · weight · arrowheads.
- A group inside one with the same edges is left out.
- Detail: `group` · `edges` ([050. An edge from every node of a group is a warning](../specs/decisions/050-an-edge-from-every-node-of-a-group-is-a-warning.md)).

### F5.3.8: Crossings

`crossing` names a pair of edges that cross, however often.

- Detail: `edges`.

### F5.3.9: Nodes aside

`node-aside` names a node wholly beside every node it connects to, so that its edges reach across.

- Detail: `node` · `nodes`.

- **Why:** [032. Who chose is punished](../specs/decisions/032-who-chose-is-punished.md)

### F5.3.10: The faults a reader meets

A warning for each fault the owner's eye finds in a picture and a measure can state, so that an agent sees what it did not take for a fault.

- On 2026-11-12 the owner named nine faults in four pictures of one diagram, and no warning states any of them:
  - a busy node with its edges crowded round it
  - too many edges
  - layers that do not show
  - no order to read in
  - nothing that stands out
  - shapes that are all alike
  - too little text that explains
  - too few labels
  - edges that are only straight or bent
- A fault gets a warning only where a measure can state it, since a warning judges nothing.
- The owner chose on 2026-11-12 that a warning comes before any guide, since the agent can already give a busy node room with a style or its margins.
- A warning that sounds on a picture with nothing to mend is not kept.
- Which measure states each fault is not designed yet.

- **Stance:** [How does it learn what a good picture is?](../PHILOSOPHY.md#how-does-it-learn-what-a-good-picture-is)
- **Design:** [6. Every write is checked, and each defect has an owner](../DESIGNS.md#6-every-write-is-checked-and-each-defect-has-an-owner)
- **Why:**
  - [121. A warning states a measured condition and judges nothing](../specs/decisions/121-a-warning-states-a-measured-condition-and-judges-nothing.md)
  - [137. An agent learns from the tool's answers and its own looking, before the help and the guides](../specs/decisions/137-an-agent-learns-from-the-tool-s-answers-and-its-own-looking-before-the-help-and-the-guides.md)

**Stories:**

- An agent that drew seven edges into one side of a node reads a warning that names the node, to give it room.

## F5.4: Check

`check` reports the defects the agent can fix, every warning, and the counts. `--all` adds the defects only the engine can avoid, which are engine bugs. A file that every write would refuse gets those errors and nothing else.

- **Commands:** [`check`](../CLI.md#check)

- **Design:** [6. Every write is checked, and each defect has an owner](../DESIGNS.md#6-every-write-is-checked-and-each-defect-has-an-owner)
- **How it works:** [The checker](../specs/checks.md)
- **Why:** [008. Defects owned by who can fix them](../specs/decisions/008-defects-owned-by-who-can-fix-them.md)

**Stories:**

- An agent runs `check`, to know the file is sound.

## F5.5: A clearer command line

What `grafical` prints, the state of a diagram and the live viewer read at a glance, for an agent and for the person who watches.

- How each answer and view gets clearer is not designed yet.

**Stories:**

- The owner glances at the viewer, to see where a drawing stands without reading records.
