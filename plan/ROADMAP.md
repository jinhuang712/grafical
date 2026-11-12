# Roadmap

**Current checkpoint:** [CP3: A good picture with nothing tuned](#cp3-a-good-picture-with-nothing-tuned). [CP2: Drawing more](#cp2-drawing-more) ended on 2026-11-11 with its clean-up. On 2026-11-12 the owner put this checkpoint and [CP4: Knowing the picture](#cp4-knowing-the-picture) ahead of [CP5: Layout](#cp5-layout), which stands where its work stopped.

The work comes in groups, and within a group the numbers are the order of the work:

- CP1: Drawing at all, a proof of concept
- CP2: Drawing more, the must-haves
- CP3: A good picture with nothing tuned to CP7: Engineering: one big matter each from the most urgent
- CP8: The hardest pictures, the round of the MVP bar
- CP9: Release 0.1.0
- CP10: Later, what has no plan yet

Every checkpoint ends with a clean-up that makes the code easy to keep and to extend.

## Summary

```
Roadmap
├── ✅ CP1: Drawing at all — what an agent needs to draw with grafical alone
│   ├── ✅ CP1.1: The risky questions — the same pixels on macOS and Linux
│   │   ├── ✅ Our own gap router
│   │   ├── ✅ Text shaping
│   │   ├── ✅ Chinese font subset
│   │   ├── ✅ The npm name
│   │   ├── ✅ Same pixels on both systems
│   │   └── ✅ Package, tests and CI
│   ├── ✅ CP1.2: The loop — a few commands draw a service and its database
│   │   ├── ✅ First operations
│   │   ├── ✅ First render
│   │   ├── ✅ The public brief
│   │   ├── ✅ The full operation set
│   │   ├── ✅ `show`
│   │   ├── ✅ The live viewer
│   │   ├── ✅ New edge types
│   │   └── ✅ Flowchart and state machine types
│   ├── ✅ CP1.3: Stability — a new node leaves every other fact as it was
│   │   ├── ✅ `diff`
│   │   ├── ✅ The stability rule
│   │   └── ✅ `--try`
│   ├── ✅ CP1.4: Replies an agent can act on — records and refusals that name the way out
│   │   ├── ✅ The help
│   │   ├── ✅ The help as the reference
│   │   ├── ✅ Records
│   │   ├── ✅ Every order stated
│   │   ├── ✅ Blocks that name the way out
│   │   ├── ✅ Warnings on every write
│   │   ├── ✅ One entry page of help
│   │   └── ✅ A wrong command names the right one
│   ├── ✅ CP1.5: Speed — 50 ms an operation
│   │   ├── ✅ No slot search
│   │   └── ✅ The worst operation measured
│   ├── ✅ CP1.6: One form for the command line — `grafical -f <file> <noun> --<verb>`
│   │   ├── ✅ The file flag
│   │   ├── ✅ One name for each thing
│   │   ├── ✅ Verbs as flags
│   │   └── ✅ One way for each situation
│   └── ✅ CP1.7: The file form — objects with types and styles
│       ├── ✅ Design the model and its form
│       ├── ✅ Build the model
│       ├── ✅ Stylesheets as .grafical files
│       ├── ✅ The colon after an attribute
│       ├── ✅ The README's pictures in the file form
│       └── ✅ No YAML diagram
├── ✅ CP2: Drawing more — what a picture can hold
│   ├── ✅ CP2.1: Containers — groups · lanes · walls · notes
│   │   ├── ✅ Edges that end at containers
│   │   ├── ✅ Swimlanes
│   │   ├── ✅ Nested groups
│   │   ├── ✅ Walls
│   │   ├── ✅ Notes
│   │   ├── ✅ Copying a group
│   │   └── ✅ Bar names clear of edges
│   ├── ✅ CP2.2: Placement facts — alignment · columns · steps
│   │   ├── ✅ Equal heights in a layer
│   │   ├── ✅ Columns
│   │   ├── ✅ Steps from another node
│   │   └── ✅ Optional layer labels
│   ├── ✅ CP2.3: Kinds of edge — any side · weights · step numbers
│   │   ├── ✅ Edges on any side
│   │   ├── ✅ Hops and dots
│   │   ├── ✅ Edge weights
│   │   ├── ✅ Step numbers
│   │   └── ✅ Edge sides
│   ├── ✅ CP2.4: Commands and styles — one command is one write and styles set spacing
│   │   ├── ✅ One command is one write
│   │   ├── ✅ A `diff` that replays
│   │   ├── ✅ A typo that makes an object
│   │   ├── ✅ `--set` on every noun
│   │   ├── ✅ Answers that say what happened
│   │   └── ✅ Styles set spacing
│   ├── ✅ CP2.5: Nodes — a node takes a multiple of its size and an object holds a style's attributes
│   │   ├── ✅ Marks
│   │   ├── ✅ Attributes on the object
│   │   ├── ✅ Size multiples
│   │   └── ✅ Emphasis as a style
│   ├── ✅ CP2.6: Regions — every region carries its label, a bar runs across a group and a group may be dashed
│   │   ├── ✅ Column headings
│   │   ├── ✅ Bars across groups
│   │   ├── ✅ Dashed group frames
│   │   └── ✅ Stacked bars
│   ├── ✅ CP2.7: The legend — a key the agent lays out as a small diagram
│   │   ├── ✅ The richer legend
│   │   ├── ✅ Design the legend
│   │   └── ✅ Build the legend
│   ├── ✅ CP2.8: Texts — words on the picture about no single object
│   │   ├── ✅ Design texts
│   │   └── ✅ Build texts
│   └── ✅ CP2.9: Clean up — the code after the must-haves
│       └── ✅ Keep and extend
├── 🟨 CP3: A good picture with nothing tuned — a picture worth keeping from facts alone
│   ├── 🟨 CP3.1: The default look — a look that needs no tuning
│   │   ├── ⬜ Pages for the owner's verdicts
│   │   ├── ✅ A default look that needs no tuning
│   │   └── ⬜ Colors by hue
│   ├── ⬜ CP3.2: More shapes — the shapes diagrams use by convention
│   │   └── ⬜ More shapes
│   └── 🟨 CP3.3: Clean up — the code after the default look and the shapes
│       ├── ⬜ Keep and extend
│       └── 🟨 One declaration for each attribute
├── ⬜ CP4: Knowing the picture — an agent sees its faults and knows what it drew
│   ├── ⬜ CP4.1: A check before stopping — the agent knows its picture and checks it against a list
│   │   ├── ⬜ Warnings for the faults a reader meets
│   │   ├── ⬜ Everything in show
│   │   └── ⬜ A check before stopping
│   ├── ⬜ CP4.2: Command use — the commands agents call most, get refused on and never touch
│   │   ├── ⬜ Count a round's commands
│   │   └── ⬜ The first numbers
│   └── ⬜ CP4.3: Clean up — the code after knowing the picture
│       ├── ⬜ Keep and extend
│       └── ⬜ One function for each sort of fact of the drawing
├── 🟨 CP5: Layout — routing · overlap · arrangement, better to have and urgent
│   ├── ✅ CP5.1: The target look — the rules of a hand-drawn target
│   │   ├── ✅ Layers not drawn
│   │   ├── ✅ Groups as systems
│   │   ├── ✅ One column grid
│   │   ├── ✅ Measured rules
│   │   ├── ✅ Edges on the new engine
│   │   ├── ✅ Themes and stylesheets
│   │   ├── ✅ Bundled fan-outs
│   │   └── ✅ Room around stores
│   ├── 🟨 CP5.2: Clean edges and labels — the places given draw clean
│   │   ├── ✅ Labels on straight edges
│   │   ├── ✅ Choice diamonds
│   │   ├── ✅ Footnote numbers
│   │   ├── ✅ Routing cases
│   │   ├── ✅ Labels on edges
│   │   ├── 🟨 Clean edges
│   │   ├── ⬜ What clean edges leave open
│   │   ├── ⬜ Labels in a crowded gutter
│   │   ├── ⬜ Seven labels off their edges
│   │   ├── ⬜ A label on a short run
│   │   ├── ⬜ A hidden arrowhead
│   │   ├── ⬜ A diamond's slanted edges
│   │   ├── ⬜ Badges off a lane's side
│   │   ├── ⬜ Corner marks checked
│   │   ├── ⬜ Return edges off a self-loop
│   │   ├── ⬜ Even ports
│   │   ├── ⬜ The canvas grows for every route
│   │   ├── ⬜ An edge to a bar straight past its other end
│   │   └── ⬜ A card off a bar
│   ├── 🟨 CP5.3: Steering an edge — passage · trunk · shape
│   │   ├── ✅ Edge shapes
│   │   ├── ✅ `--with`
│   │   ├── ✅ `--via`
│   │   ├── ⬜ A curve end to end
│   │   ├── ⬜ `--straight`
│   │   ├── ⬜ `--bend`
│   │   └── ⬜ `--stretch`
│   ├── 🟨 CP5.4: Rearranging in one command — one move takes `same-layer-pair` from 3 crossings to 0
│   │   ├── ⬜ What a move needs
│   │   ├── ✅ Moving
│   │   ├── ✅ A layer's whole order
│   │   ├── ⬜ How freely an agent adjusts a picture
│   │   ├── ⬜ A parent off the middle of its children
│   │   ├── ⬜ Offsets
│   │   └── ⬜ Moving a group across layers
│   └── ⬜ CP5.5: Clean up — the code after the layout
│       ├── ⬜ Keep and extend
│       ├── ⬜ Type in the code as on the command line
│       ├── ⬜ One context for the layout's stages
│       └── ⬜ Fewer repeated tries in the router
├── 🟨 CP6: Looks and marks — the look of every object and marks by name, better to have and normal
│   ├── 🟨 CP6.1: Looks — colors and labels of every object
│   │   ├── ✅ Node looks
│   │   ├── ✅ Edge looks
│   │   ├── ✅ Container looks
│   │   ├── ✅ Region labels
│   │   ├── ✅ Label looks
│   │   ├── 🟨 Label text
│   │   ├── ⬜ Bold and monospace
│   │   ├── ⬜ Looks for every label
│   │   ├── ⬜ Every look in a style
│   │   ├── ⬜ Badge looks
│   │   ├── ⬜ Looks of a legend entry
│   │   ├── ⬜ Marks on a group
│   │   └── ⬜ A diagram with no title
│   ├── ⬜ CP6.2: Marks and dividers — marks by name · column dividers
│   │   ├── ⬜ Marks by name
│   │   └── ⬜ Column dividers
│   └── ⬜ CP6.3: Clean up — the code after the looks and marks
│       └── ⬜ Keep and extend
├── ⬜ CP7: Engineering — speed · a clearer command line · a tuned file form, better to have and normal
│   ├── ⬜ CP7.1: Speed — an operation and a command within the goals
│   │   └── ⬜ Speed
│   ├── ⬜ CP7.2: A clearer command line — answers, status and the viewer at a glance
│   │   └── ⬜ A clearer command line
│   ├── ⬜ CP7.3: A tuned file form — the form settled before the release
│   │   ├── ⬜ A tuned file form
│   │   ├── ⬜ Blocks that never move
│   │   ├── ⬜ No default type in the file
│   │   └── ⬜ IDs from the engine
│   ├── ⬜ CP7.4: Documents to their guides
│   │   └── ⬜ What the check of 2026-11-09 left
│   └── ⬜ CP7.5: Clean up — the code after the engineering
│       └── ⬜ Keep and extend
├── 🟨 CP8: The hardest pictures — every kind of diagram measured with a model
│   ├── ✅ CP8.1: The stage 1 round — Haiku rated 24 of 25 on the public brief
│   │   ├── ✅ The first round
│   │   └── ✅ The rerun
│   ├── 🟨 CP8.2: Errors and cost — cheaper and faster than drawing directly
│   │   ├── ✅ Fewer blocked labels
│   │   ├── ⬜ Measure the rate in a round
│   │   ├── ⬜ Find where Haiku's tokens go
│   │   ├── ⬜ Cut the cost of a first draft
│   │   ├── ⬜ What the first report run asked
│   │   ├── ✅ An edge ID in a shell
│   │   └── ⬜ A render that hung
│   ├── ⬜ CP8.3: Copying a picture — someone else's picture redrawn better
│   │   ├── ⬜ Choose the reference pictures
│   │   ├── ⬜ Hand an agent a picture
│   │   └── ⬜ Copy reference pictures
│   ├── 🟨 CP8.4: The MVP bar — one round says whether grafical succeeds
│   │   ├── ✅ Run Opus at xhigh effort
│   │   ├── ⬜ Measure the context added
│   │   ├── ⬜ Private reference brief
│   │   ├── ⬜ The other ways in a round
│   │   └── ⬜ Set the red line
│   ├── ⬜ CP8.5: Every kind of diagram — each kind in a round
│   │   ├── ⬜ State machine
│   │   ├── ⬜ Flowchart
│   │   ├── ⬜ Dependency graph
│   │   ├── ⬜ Architecture
│   │   ├── ⬜ Swimlane
│   │   ├── ⬜ Data flow
│   │   ├── ⬜ Event flow
│   │   ├── ⬜ C4
│   │   └── ⬜ Infrastructure
│   └── ⬜ CP8.6: Clean up — the code after the hardest pictures
│       └── ⬜ Keep and extend
├── ⬜ CP9: Release 0.1.0 — grafical on npm
│   ├── ⬜ CP9.1: The npm package
│   │   ├── ⬜ A package that can be published
│   │   ├── ⬜ Fix the font name tables
│   │   ├── ⬜ Credit Twemoji
│   │   ├── ⬜ Publish 0.1.0
│   │   ├── ⬜ Install from npm
│   │   └── ⬜ A skill for agents
│   └── ⬜ CP9.2: Clean up — the code before the release
│       └── ⬜ Keep and extend
└── ⬜ CP10: Later — features with no plan yet
    ├── ⬜ CP10.1: Diagram types
    │   ├── ⬜ Sequence diagrams
    │   ├── ⬜ Pyramids
    │   ├── ⬜ Entity-relationship and class diagrams
    │   ├── ⬜ End labels
    │   ├── ⬜ Gantt charts
    │   ├── ⬜ Mind maps
    │   ├── ⬜ Overlapping sets
    │   └── ⬜ A name for a diagram's type
    ├── ⬜ CP10.2: Import
    │   ├── ⬜ Mermaid files
    │   ├── ⬜ draw.io files
    │   └── ⬜ Excalidraw files
    ├── ⬜ CP10.3: For teams
    │   ├── ⬜ One catalog of systems
    │   ├── ⬜ Brand fonts
    │   └── ⬜ An MCP server
    ├── ⬜ CP10.4: More combinations of operations
    │   ├── ⬜ Decide the form
    │   └── ⬜ Test the candidates
    ├── ⬜ CP10.5: Other outputs
    │   ├── ⬜ An HTML export
    │   └── ⬜ An SVG a model can tune
    ├── ⬜ CP10.6: Direction and views
    │   ├── ⬜ Flow direction
    │   ├── ⬜ Views of one file
    │   └── ⬜ Folded groups
    ├── ⬜ CP10.7: Deeper containers — lanes both ways · deeper nesting
    │   ├── ⬜ Lanes both ways
    │   └── ⬜ Deeper nesting
    ├── ⬜ CP10.8: Off the grid
    │   └── ⬜ The space the router works in
    └── ⬜ CP10.9: Magical — rich content · watching it drawn · a picture of a change
        ├── ⬜ Rich content
        ├── ⬜ Watching it drawn
        └── ⬜ A picture of a change
```

## CP1: Drawing at all


**Status:** ✅ (2026-10-11 to 2026-11-09)

What an agent needs to draw with `grafical` alone. Most of it was built before the goals were written down on 2026-10-15, so only some of its parts end on a goal.

**Exit criteria:**

- **Sub-checkpoints**
  - [CP1.1: The risky questions](#cp11-the-risky-questions) is met.
  - [CP1.2: The loop](#cp12-the-loop) is met.
  - [CP1.3: Stability](#cp13-stability) is met.
  - [CP1.4: Replies an agent can act on](#cp14-replies-an-agent-can-act-on) is met.
  - [CP1.5: Speed](#cp15-speed) is met.
  - [CP1.6: One form for the command line](#cp16-one-form-for-the-command-line) is met.
  - [CP1.7: The file form](#cp17-the-file-form) is met.

### CP1.1: The risky questions


**Status:** ✅ (2026-10-11)

Spikes chose our own gap router, `harfbuzzjs`, the 8,105-character Chinese font subset and the npm name `grafical`, and showed the same file gives the same pixels on macOS and Linux. The package, its tests and CI on both systems were set up.

**Tasks:**

- ✅ Our own gap router: A spike chose our own gap router.
- ✅ Text shaping: A spike chose `harfbuzzjs`.
- ✅ Chinese font subset: A spike chose the 8,105-character subset.
- ✅ The npm name: A spike chose the name `grafical`.
- ✅ Same pixels on both systems: The same file gives the same pixels on macOS and Linux.
- ✅ Package, tests and CI: The package and its tests run in CI on both systems.

**Exit criteria:**

- **Constraints**
  - [R3: Determinism](GOALS.md#r3-determinism): ✅ 2026-10-11, the same file gave the same pixels on macOS and Linux.

### CP1.2: The loop


**Status:** ✅ (2026-10-11 to 2026-10-12)

The smallest path from operations to a picture: an agent built the public brief with operations alone, with no defect.

**Tasks:**

- ✅ First operations: Named operations write one diagram file.
- ✅ First render: A diagram file gives a picture.
- ✅ The public brief: An agent built the public brief with operations alone, with no defect.
- ✅ The full operation set: Every editing operation of stage 1 exists.
- ✅ `show`: The diagram prints as facts.
- ✅ The live viewer: A window redraws on every change.
- ✅ New edge types: Edges gained new types.
- ✅ Flowchart and state machine types: Nodes gained the types of these diagrams.

**Delivers:**

- [F2.1: Placing every node](../features/F2-layout.md#f21-placing-every-node)
- [F2.2: Layers and order](../features/F2-layout.md#f22-layers-and-order)
- [F3.1: Operations](../features/F3-editing.md#f31-operations)
- [F3.3: IDs](../features/F3-editing.md#f33-ids)
- [F6.2: Render](../features/F6-output.md#f62-render)
- [F5.1: Show](../features/F5-checking.md#f51-show)
- [F6.3: Live viewer](../features/F6-output.md#f63-live-viewer)
- [F1.1.2: Labels and sublabels](../features/F1-elements.md#f112-labels-and-sublabels)
- [F1.2.1: Types](../features/F1-elements.md#f121-types)
- [F1.2.2: Arrowheads at both ends](../features/F1-elements.md#f122-arrowheads-at-both-ends)

**Exit criteria:** none, since it was built before the goals were written on 2026-10-15.

### CP1.3: Stability


**Status:** ✅ (2026-10-12 to 2026-10-14)

The stability rule enforced by tests, a change printed as command lines, and a change tried before it is written (`bench/results/phase2.md`).

**Tasks:**

- ✅ `diff`: A change prints as command lines.
- ✅ The stability rule: Tests enforce the stability rule.
- ✅ `--try`: A change can be tried before it is written.

**Delivers:**

- [F6.4: Diff](../features/F6-output.md#f64-diff)
- [F3.2: Trying a change](../features/F3-editing.md#f32-trying-a-change)

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability): ✅ 2026-10-12, 0 unnamed changes in 169 single operations.

### CP1.4: Replies an agent can act on


**Status:** ✅ (2026-10-12 to 2026-10-19)

Every reply is records or a block that names the commands that can change it.

**Tasks:**

- ✅ The help: The help teaches the agent `grafical`.
- ✅ The help as the reference: The help holds everything the tool does, and `grafical guide` holds only best practice.
- ✅ Records: Records replace prose in every reply.
- ✅ Every order stated: The agent states every order and the engine picks no slot.
- ✅ Blocks that name the way out: Each problem's block says what happened and what caused it and which commands can change it.
- ✅ Warnings on every write: A write reports the warnings it brings and clears.
- ✅ One entry page of help: One page opens the help.
- ✅ A wrong command names the right one: A wrong command prints the right one.

**Delivers:**

- [F3.4: Refusals](../features/F3-editing.md#f34-refusals)
- [F5.2: Counts](../features/F5-checking.md#f52-counts)
- [F5.3: Warnings](../features/F5-checking.md#f53-warnings)
- [F5.4: Check](../features/F5-checking.md#f54-check)
- [F7.1: Help](../features/F7-help.md#f71-help)

**Exit criteria:** none, since it was built before the goals were written on 2026-10-15.

### CP1.5: Speed


**Status:** ✅ (2026-10-15)

Adding a node without a position took up to 189.7 ms at 50 nodes, against 50 ms.

**Tasks:**

- ✅ No slot search: The agent now states every order, so no slot search runs.
- ✅ The worst operation measured: The worst operation took 18.6 ms on 2026-10-15.

**Exit criteria:**

- **Thresholds**
  - [T1: Speed](GOALS.md#t1-speed): ✅ 2026-10-15, the worst operation took 18.6 ms.

### CP1.6: One form for the command line


**Status:** ✅ (2026-11-06 to 2026-11-08)

Every command names its file the same way, a verb is a flag, each thing has one name and each situation has one shortest way.

**Tasks:**

- ✅ The file flag: Every command takes its file from `-f`, on its own and ahead of the next round.
- ✅ One name for each thing: Every surface uses one name, and the code does except where a word means something else.
- ✅ Verbs as flags: A command is a noun and flags, and the planned commands in the features follow.
- ✅ One way for each situation: `edge --emphasize` went, and the commands were checked for other repeats.

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability): ✅ 2026-11-08, the stability tests passed.

### CP1.7: The file form


**Status:** ✅ (2026-11-06 to 2026-11-09)

A diagram is objects with types and styles, in a form of its own, before the first release freezes the file.

**Tasks:**

- ✅ Design the model and its form: The owner designed them on 2026-11-06.
- ✅ Build the model: `grafical` reads and writes the form · styles · types · `like`.
- ✅ Stylesheets as .grafical files: The built-in stylesheets are `.grafical` files that `grafical library` lists (2026-11-09).
  - A stylesheet of one's own starts from one, and no value of a look is written in the code.
- ✅ The colon after an attribute: The owner kept it on 2026-11-09, since only a change to what the file already holds must come before the release.
- ✅ The README's pictures in the file form: Both pictures are drawn from `.grafical` files (2026-11-09).
- ✅ No YAML diagram: `grafical` reads and writes a diagram only in the file form (2026-11-09).
  - Every alias kept for old saved runs went, and `bench diff` lays out the fixtures and the fuzz seeds.

**Delivers:**

- [F6.1: The diagram file](../features/F6-output.md#f61-the-diagram-file)
- [F6.1.1: The object model](../features/F6-output.md#f611-the-object-model)

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability): ✅ 2026-11-09, the stability tests passed.
  - [R3: Determinism](GOALS.md#r3-determinism): ✅ 2026-11-09, CI run 42601744905 drew the same pixels on macOS and Linux.
  - [R4: A sound file](GOALS.md#r4-a-sound-file): ✅ 2026-11-09, the 9 tests of the file form passed.
- **Do not hold the release**
  - [M2: Diff size](GOALS.md#m2-diff-size): 17.3 changed lines a change step on 2026-11-06.

## CP2: Drawing more


**Status:** ✅ (2026-10-11 to 2026-11-11)

What a picture can hold grows. A test and a fixture accept each item, with no model run.

**Exit criteria:**

- **Sub-checkpoints**
  - [CP2.1: Containers](#cp21-containers) is met.
  - [CP2.2: Placement facts](#cp22-placement-facts) is met.
  - [CP2.3: Kinds of edge](#cp23-kinds-of-edge) is met.
  - [CP2.4: Commands and styles](#cp24-commands-and-styles) is met.
  - [CP2.5: Nodes](#cp25-nodes) is met.
  - [CP2.6: Regions](#cp26-regions) is met.
  - [CP2.7: The legend](#cp27-the-legend) is met.
  - [CP2.8: Texts](#cp28-texts) is met.
  - [CP2.9: Clean up](#cp29-clean-up) is met.

### CP2.1: Containers


**Status:** ✅ (2026-10-11 to 2026-10-19)

What gathers nodes and what an edge may end at.

**Tasks:**

- ✅ Edges that end at containers: An edge ends at a container.
- ✅ Swimlanes: Bands say who owns what.
- ✅ Nested groups: A group sits inside a group.
- ✅ Walls: Edges cross a wall only where allowed.
- ✅ Notes: A short text sits on a node, an edge or a group.
- ✅ Copying a group: A group can be copied.
- ✅ Bar names clear of edges: A bar keeps its name clear of the edges.

**Delivers:**

- [F1.3.1: Groups](../features/F1-elements.md#f131-groups)
- [F1.3.2: Copying a group](../features/F1-elements.md#f132-copying-a-group)
- [F1.3.4: Lanes](../features/F1-elements.md#f134-lanes)
- [F1.3.6: Walls](../features/F1-elements.md#f136-walls)
- [F1.3.7: Notes](../features/F1-elements.md#f137-notes)

**Exit criteria:** none, since it was built before the goals were written on 2026-10-15.

### CP2.2: Placement facts


**Status:** ✅ (2026-10-13 to 2026-11-06)

Places beside a layer and an order.

**Tasks:**

- ✅ Equal heights in a layer: Nodes of a layer share one height.
- ✅ Columns: Columns are a placement fact.
- ✅ Steps from another node: A node sits some cells from another.
- ✅ Optional layer labels: A layer needs no label and a layer with a look is drawn.

**Delivers:**

- [F2.3: Alignment](../features/F2-layout.md#f23-alignment)

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability): ✅ 2026-11-08, the stability tests passed.

### CP2.3: Kinds of edge


**Status:** ✅ (2026-10-12 to 2026-11-06)

What an edge can say past joining two ends.

**Tasks:**

- ✅ Edges on any side: An edge meets a node on any side.
- ✅ Hops and dots: Crossing edges hop and joins take dots.
- ✅ Edge weights: An edge can be thicker.
- ✅ Step numbers: An edge can carry a step number.
- ✅ Edge sides: An agent states the side an edge leaves or enters by, any side of either end.

**Delivers:**

- [F1.2.3: Weight](../features/F1-elements.md#f123-weight)
- [F1.2.4: Numbered steps](../features/F1-elements.md#f124-numbered-steps)
- [F2.7.1: Edge sides](../features/F2-layout.md#f271-edge-sides)

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability): ✅ 2026-11-08, the stability tests passed.

### CP2.4: Commands and styles


**Status:** ✅ (2026-11-10)

One command is one write, every noun makes or changes an object with `--set`, and styles set spacing as CSS does.

**Tasks:**

- ✅ One command is one write: `apply` · batch files · `try` went, every write takes `--try` and `diff` prints command lines (2026-11-10).
- ✅ A `diff` that replays: `diff` orders its lines so that each leaves a diagram the model accepts (2026-11-10).
  - Only a picture in between that would draw wrong refuses one, which the owner holds as expected.
  - Of 90 fuzz diagrams replayed from an empty file, 7 are refused partway against 12 before: `title-blocked` 5 · `label-blocked` 2.
  - At the model level 0 of the diff test's 120 replays fail against 9, and 7 of 900 where a node placed by steps moves with the column grid.
  - A fuzz test keeps the list of refused seeds, which may only shrink.
- ✅ A typo that makes an object: `--set` on a mistyped ID still makes a new object, and the answer now says `MADE` where the agent meant a change (2026-11-10).
  - Refusing a new ID near an existing one was not chosen, since it guesses what the agent meant.
- ✅ `--set` on every noun: Every noun takes `--set` · `--move` · `--remove`, and the model's operations are the commands (2026-11-10).
- ✅ Answers that say what happened: Every answer starts with a keyword and gives its records in tagged sections (2026-11-10).
  - A write names what it made, changed and removed and only the warnings it brought or cleared.
  - A write now lays out the diagram as it was before, and one operation at 50 nodes takes up to 87.3 ms against the 50 ms of T1: Speed.
  - Related: decision 108 "An answer says what happened, and a write reports only what it changed".
- ✅ Styles set spacing: a margin on each side · `row-gap` · `column-gap` · `--style` in four forms · `--stylesheet`, and density and `gap` went (2026-11-10).
  - The default stylesheet and `compact` draw every fixture and fuzz seed as before, and `airy` draws 243 of 2000 seeds shorter.

**Delivers:**

- [F3.1: Operations](../features/F3-editing.md#f31-operations)
- [F3.2: Trying a change](../features/F3-editing.md#f32-trying-a-change)
- [F6.4: Diff](../features/F6-output.md#f64-diff)
- [F2.6: Spacing](../features/F2-layout.md#f26-spacing)
- [F3.7: Moving](../features/F3-editing.md#f37-moving)

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability): ✅ 2026-11-10, the stability tests passed.
  - [R4: A sound file](GOALS.md#r4-a-sound-file): ✅ 2026-11-10, the tests of the file form passed.

### CP2.5: Nodes


**Status:** ✅ (2026-10-13 to 2026-11-11)

A node takes a multiple of its size, and any object holds the attributes of a style itself. Checking a corner mark against the edges beside it moved to [CP5.2: Clean edges and labels](#cp52-clean-edges-and-labels) on 2026-11-11, since it draws marks better and lets a picture hold nothing more.

**Tasks:**

- ✅ Marks: A node carries small marks.
- ✅ Attributes on the object: Every attribute of a style is set on an object it fits with a flag of its name, beats the object's styles and means the same on every object (2026-11-10).
  - A lane's and a column's margins now give room outside their own box instead of reaching their members, and every region takes all four sides.
  - 18 fixtures and 300 fuzz seeds laid out as before.
  - Related: decision 109 "Every attribute of a style may be set on the object itself" · decision 111 "An attribute means the same on every object it fits".
- ✅ Size multiples: `width` · `height` take 0.75 · 1.25 · 1.5 · 2 on a node or in a style, and only the node named grows (2026-11-10).
  - A style also gives a node its size step, and a dot or a `choice` refuses a multiple as `fixed-size`.
  - The owner accepted from a picture how each shape stretches.
  - 18 fixtures and 300 fuzz seeds laid out as before.
  - Related: decision 080 "A node's width and height take a multiple of its size".
- ✅ Emphasis as a style: `--emphasis` and its cap of two nodes went, and any number of nodes mark the built-in style `emphasis` (2026-11-11).
  - An emphasized node draws the same SVG on every built-in stylesheet.
  - 17 fixtures and 300 fuzz seeds kept their bends, crossings and sizes.
  - Related: decision 110 "Built-in hues are color values, and each stylesheet draws them its own way".

**Delivers:**

- [F1.1.6: Emphasis](../features/F1-elements.md#f116-emphasis)
- [F1.1.3: Sizes](../features/F1-elements.md#f113-sizes)
- [F1.1.8: Size multiples](../features/F1-elements.md#f118-size-multiples)
- [F1.1.7: Node looks](../features/F1-elements.md#f117-node-looks)
- [F1.2.6: Edge looks](../features/F1-elements.md#f126-edge-looks)
- [F1.3.8: Container looks](../features/F1-elements.md#f138-container-looks)
- [F2.6: Spacing](../features/F2-layout.md#f26-spacing)

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability): ✅ 2026-11-11, the stability tests passed.
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects): ✅ 2026-11-11, the geometry check found none in the 18 fixtures and in one picture of every shape stretched by a multiple.

### CP2.6: Regions


**Status:** ✅ (2026-11-11)

Every region carries its label, bars run across a group and stack, and a group may be drawn as a dashed boundary.

**Tasks:**

- ✅ Column headings: A column carries a heading above its first layer (2026-11-11).
  - `column --set --label` sets it, and `label --set --at` moves it along the column.
  - An edge near a heading is `title-blocked`, whose sentence now names a region's title.
  - Notes and step badges keep clear of the headings, and the checker finds any text on one.
  - No fixture and no fuzz seed has a heading, so none moved.
  - The owner compared four ways to tie a heading to its column and kept the text alone, and the dashed line between columns went to CP6.2: Marks and dividers.
- ✅ Bars across groups: A bar crosses a group's frame and overlaps no node or label (2026-11-11).
  - The owner picked from three drawings: the bar runs over the group, whole across the picture.
  - A bar that would cover a group's title on its side refuses the write as `bar-in-group`.
  - A bar's name now sits in its middle unless an edge passes there.
  - Over 2,000 fuzz seeds the generator now keeps the bars inside groups it used to drop, and 2 are refused for a title on the side.
  - Related: decision 038 "A layer with no node as one bar".
- ✅ Dashed group frames: A group may be drawn as a boundary with a dashed frame, as a C4 system boundary is (2026-11-11).
  - `group --set --type boundary` dashes the frame, and a group type of the diagram's own starts from `group` or `boundary`.
  - A type now keeps the sort of object it was made for, where a node type could be rebased onto an edge and break the file.
  - Only the drawing of a typed group changed, so no fixture and no fuzz seed moved.
  - Related: decision 088 "A type sets a shape and a dash, and one object cannot change them".
- ✅ Stacked bars: Bars in neighbouring layers stack one above another, such as one bar for each topic of a message bus (2026-11-11).
  - Two reflections of agents asked for it.
  - Bars in neighbouring layers already drew it, so only the help gained a line.
  - An edge let past a bar with `--pass on` no longer brings `passing-layer`, since the edge already says it passes.
  - The fixture order-bus draws two topics and six edges with no crossing and no bend.
  - The owner kept bars apart by a gutter on 2026-11-11, and bars drawn as the tracks of one bus wait for a real picture that needs them.

**Delivers:**

- [F2.4: Columns](../features/F2-layout.md#f24-columns)
- [F2.4.1: Column headings](../features/F2-layout.md#f241-column-headings)
- [F4.7: Region labels](../features/F4-look.md#f47-region-labels)
- [F1.2.5: Ends at a group, a layer or a lane](../features/F1-elements.md#f125-ends-at-a-group-a-layer-or-a-lane)
- [F1.3.9: Dashed frames](../features/F1-elements.md#f139-dashed-frames)

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability): ✅ 2026-11-11, the stability tests passed.
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects): ✅ 2026-11-11, the geometry check found none in the 19 fixtures and in 7 pictures of the new regions.

### CP2.7: The legend


**Status:** ✅ (2026-11-11)

An agent lays out its legend as a small diagram, and it can explain what a picture's colors mean.

**Tasks:**

- ✅ The richer legend: The legend covers styles, widths and marks.
- ✅ Design the legend: The owner designed it as a small diagram on 2026-11-11: what goes in it · how its entries run · how each sample is drawn.
  - A picture may have one legend or none.
  - Its entries may run across, down or in a grid.
  - `legend --set` explains line styles and widths and marks but not a node's fill.
  - A key of small nodes such as "Works" and "Bug" and "Fixed" is drawn as a group of plain nodes.
  - Every one of them gets `lonely-node`, six warnings for a picture that is right.
  - What goes in it: the owner chose colors and shapes on 2026-11-11, from three drawings of one picture.
  - An entry is named by the style or the type it explains, as the owner chose the same day.
  - The entries run as a grid by kind unless the agent chooses across or down, as the owner allowed the same day.
  - A sample is a small swatch beside the agent's words, as the owner chose the same day from two rounds of drawings.
  - The owner kept the columns of the grid lined up, since rows that flow read messy.
  - By default it sits beside the title with no frame, and the owner allowed the other places and a frame the same day.
  - The agent sets the whole legend on `diagram --set`, as the owner chose the same day.
  - Entries keep the order the agent gives them, and the file lists them by the sort of name they take.
  - Related: decision 109 "Every attribute of a style may be set on the object itself" · decision 034 "The legend says only what the agent named" · decision 125 "A legend is a grid beside the title unless the agent states otherwise".
- ✅ Build the legend: The design is built (2026-11-11).
  - ✅ Entries and the grid: names by style and type · lists in the file · the agent's order with `legend --move` · samples · the grid beside the title.
  - `bench diff` changed 2 of 19 fixtures in their legend alone and 0 of 2,000 fuzz seeds.
  - Their bends and crossings, sizes and defects did not change.
  - The old engine cannot read the catalog-sync-help3 fixture since its legend took the new form.
  - ✅ The whole legend: `diagram --set --legend-run` · `--legend-place` · `--legend-frame`.
  - `bench diff` changed 0 of 19 fixtures and 0 of 2,000 fuzz seeds, since the default draws as before.
  - A title at the bottom now takes the legend with it, where the legend had stayed at the top.

**Delivers:**

- [F4.2: Legend](../features/F4-look.md#f42-legend)
- [F4.2.1: A legend as a small diagram](../features/F4-look.md#f421-a-legend-as-a-small-diagram)

**Exit criteria:**

- **Constraints**
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects): ✅ 2026-11-11, the geometry check found none in the 19 fixtures and in 6 pictures of the legend's runs and places.

### CP2.8: Texts


**Status:** ✅ (2026-11-11)

Words of the picture's own stand on it in a cell, at a side or at the foot, apart from the notes on its objects.

**Tasks:**

- ✅ Design texts: How words that belong to no object take their place, as a fact and never a coordinate (2026-11-11).
  - A note today hangs on one object, as a card or a footnote.
  - The owner wants a footnote or a small text box that stands in the picture on its own.
  - Where it sits: in a cell · at a side of the picture · at the foot, all three kept by the owner on 2026-11-11.
  - Such words are a text with an ID of its own and not a note, as the owner agreed the same day.
  - The owner agreed the same day on the commands of `text`, which take the place flags of a node or a region's label or `--foot`.
  - A text is words alone with no box, as the owner chose the same day from three looks.
  - Related: decision 030 "Notes as callouts or footnotes" · decision 131 "A text is the picture's own words, and a note is words about one object".
- ✅ Build texts: The design is built (2026-11-11).
  - `text --set` takes a cell, a side or the foot.
  - `text --move` and `text --remove` work as on every noun.
  - A layer drawn as a bar holds no text, and a layer that holds one is removed only once the text goes.
  - The fuzz generator adds texts to one seed in eight.
  - `bench diff` changed 0 of 19 fixtures, and the 242 of 2,000 fuzz seeds that changed are the 242 the generator now gives a text.

**Delivers:**

- [F1.4: Texts](../features/F1-elements.md#f14-texts)

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability): ✅ 2026-11-11, the stability tests passed with one that adds a text.
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects): ✅ 2026-11-11, the geometry check found none in the 19 fixtures and in 4 pictures of a text in each place.

### CP2.9: Clean up

**Status:** ✅ (2026-11-11)

Once the work of CP2: Drawing more is done, its code is made easy to keep and to extend, which is the only aim of a clean-up.

**Tasks:**

- ✅ Keep and extend: Refactor what the checkpoint's work made tangled · delete what it made dead · settle what it left open (2026-11-11).
  - The function that lays out a picture had grown to 1,663 lines, and every feature of CP2: Drawing more went into it: it is now twelve stages in `src/layout/compute/`.
  - The 3,654 lines of operations split into one file for each sort of object in `src/model/apply/`.
  - Repeated code became one helper each: an object's paint · a type by its ID · the texts of each side · a missing place and its refusal.
  - A text between the members of a group is refused as a text and no longer as a node.
  - A scan found no export that nothing imports and no unused local.
  - `bench diff` after each step changed 0 of 19 fixtures and 0 of 2,000 fuzz seeds.
  - The owner then chose a tree of the code with one file for each sort of object in each part, and each shape of a node in a file of its own.
  - Three files split into folders: the router into `route/` · the diff into `diff/` with a file for each sort of object · the column grid into `grid/`.
  - Each shape of a node took a file in `src/theme/shapes/`.
  - `bench diff` over that series with 200 fuzz seeds changed 0 of 19 fixtures and 0 of 200 seeds.
  - The code then moved to that tree.
    - The model keeps one file for each sort in `objects/` · `apply/` · `diff/`.
    - The renderer and the command line keep one file for each object.
    - The objects that seat their own text went to `layout/seat/`: badges · the legend · notes · texts.
  - `bench diff` over that series with 200 fuzz seeds again changed 0 of 19 fixtures and 0 of 200 seeds.
  - Related: decision 133 "One file for each sort of object in every part of the code".

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability): ✅ 2026-11-11, the stability tests passed.
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects): ✅ 2026-11-11, no picture changed and the geometry check had found none in them the same day.

## CP3: A good picture with nothing tuned

**Status:** 🟨

A diagram whose agent sets no look comes out worth keeping, and a node takes the shape its kind of diagram gives it by convention. The owner made this the most urgent work on 2026-11-12, after ranking two pictures in a tuned look above two in the default look. Neither the default look nor the new shapes are designed, so each starts with its design.

**Exit criteria:**

- **Sub-checkpoints**
  - [CP3.1: The default look](#cp31-the-default-look) is met.
  - [CP3.2: More shapes](#cp32-more-shapes) is met.
  - [CP3.3: Clean up](#cp33-clean-up) is met.

### CP3.1: The default look

**Status:** 🟨

The default stylesheet draws a picture worth keeping from facts alone. The owner judges each candidate on a page that sets pictures side by side.

**Tasks:**

- ⬜ Pages for the owner's verdicts: The pictures of one task stand side by side under blind letters, with the question written above them.
  - The MVP bar judges its pictures on the same pages.
  - `pnpm bench sheet` sets any pictures or diagrams side by side since 2026-11-12, blind with the question above when asked.
  - The rating page of `pnpm bench gallery` still scores a round out of 25 and asks no question written down before it.
- ✅ A default look that needs no tuning: A diagram whose agent sets no look comes out worth keeping (2026-11-12).
  - The owner ranked two pictures in a tuned look above two in the default look on 2026-11-12.
  - The owner saw six candidate rules on one sheet on 2026-11-12, each on and off on one small diagram: a larger title · edges colored by type · larger arrowheads · darker node borders · labels on plates · all five.
  - The owner kept only the larger arrowheads and left the other looks to the agent, with the hues ready-made.
  - A thin edge's arrowhead grew from 7 px long and 6 px wide to 9 and 8 in `default`, and a thick edge's from 9 and 8 to 11 and 10 so that it stays a step larger, and `dark` and `print` take both from it.
  - A sideways label first came to keep clear of the real heads, and a label now makes way for a step badge with no other place, so that the larger heads bring no defect.
  - `bench diff` changed 0 of 20 fixtures and 89 of 2000 fuzz seeds: bends +8 · crossings -11 · width +360 px · height +224 px over all of them, and the defects are the same.
- ⬜ Colors by hue: Every color attribute takes `#red` · `#amber` · `#green` · `#blue` · `#purple` · `#gray`, which each built-in stylesheet draws to read on its own ground.
  - The attribute picks the shade: a fill the soft one · a border the middle one · a text or a line the strong one.
  - The owner kept the values on 2026-11-12 from a sheet of the six hues on `default` · `dark` · `print`, after a stronger `#gray`.
  - `print` keeps the hues in color with stronger borders.
  - Evidence: `plan/evidence/hue-values.txt` holds the 18 values of each stylesheet, and `plan/evidence/hues.png` draws them.
  - Next: build `#hue` once One declaration for each attribute ends, with one check for every color in place of the three of today.
  - Related: decision 110 "Built-in hues are color values, and each stylesheet draws them its own way".

**Delivers:**

- [F4.3.2: A default look that needs no tuning](../features/F4-look.md#f432-a-default-look-that-needs-no-tuning)
- [F4.3.1: Colors by hue](../features/F4-look.md#f431-colors-by-hue)

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)
- **Do not hold the release**
  - [O3: A basic diagram from a weak model](GOALS.md#o3-a-basic-diagram-from-a-weak-model)

### CP3.2: More shapes

**Status:** ⬜

A node takes more of the shapes that diagrams use by convention, each read apart at a glance from the shapes there are.

**Tasks:**

- ⬜ More shapes: Shapes past the eight `grafical` draws such as a parallelogram, a trapezoid and a circle.
  - Which of them come is chosen when the work is planned.

**Delivers:**

- [F1.1.9: More shapes](../features/F1-elements.md#f119-more-shapes)

**Exit criteria:**

- **Constraints**
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)

### CP3.3: Clean up

**Status:** 🟨

Once the work of CP3: A good picture with nothing tuned is done, its code is made easy to keep and to extend, which is the only aim of a clean-up. One task began ahead of that work on 2026-11-12, when the owner found that the code's design stood in the way of every fix.

**Tasks:**

- ⬜ Keep and extend: Refactor what the checkpoint's work made tangled · delete what it made dead · settle what it left open.
- 🟨 One declaration for each attribute: An attribute of an object is written once in a table of its sort, and its type · its schema · its file form · its flag come from the table ([139. An attribute is declared once, and its order is its block's](../specs/decisions/139-an-attribute-is-declared-once-and-its-order-is-its-block-s.md)).
  - It comes ahead of the hues, since they change what every color attribute takes.
  - Thirteen sorts are done, each of their attributes written once: a style · the diagram · a column · a note · a type · a text · a mark · a wall · a lane · a group · a layer · an edge · a node.
  - Two sorts of object are still to follow, and so are what a command does · the difference as commands · a flag's help · `show`.

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)

## CP4: Knowing the picture

**Status:** ⬜

An agent knows its picture from `show` and checks it before it stops, and the harness counts the commands agents use. The warnings for the faults a reader meets come first, since the owner made them urgent on 2026-11-12, and the rest is better to have and normal.

**Exit criteria:**

- **Sub-checkpoints**
  - [CP4.1: A check before stopping](#cp41-a-check-before-stopping) is met.
  - [CP4.2: Command use](#cp42-command-use) is met.
  - [CP4.3: Clean up](#cp43-clean-up) is met.

### CP4.1: A check before stopping


**Status:** ⬜

An agent knows its picture from `show` and checks it against the list in `grafical guide composition` before it stops.

**Tasks:**

- ⬜ Warnings for the faults a reader meets: A warning states each of the nine faults of 2026-11-12 that a measure can state.
  - The owner chose warnings as the first way an agent comes to a good composition, before the guides.
  - The agent can already give a busy node room with a style it marks or with its margins, as the owner held on 2026-11-12.
  - Which measure states each fault is not designed, and some may have none.
  - Next: a candidate measure for each fault, tried on the owner's reference pictures once they are chosen.
- ⬜ Everything in show: `show <id>` takes any object and gives what the picture shows of it and as much of the file as it can.
  - Its place · what it touches · each look with its source · its drawn record · the problems that name it.
  - The owner set on 2026-11-11 that `show` gives no coordinate and nothing of the engine's inner workings.
  - A style cannot be shown today, and `show warm` is refused as `unknown-command`.
  - Next: compare two or three forms of the answer on a real picture before building.
  - Related: decision 117 "`show` gives what the picture shows and never the engine's inside" · decision 089 "An object names the styles it uses".
- ⬜ A check before stopping: `grafical guide composition` holds the list, and the entry page points to it as the last step.

**Delivers:**

- [F5.1.1: Everything about one object](../features/F5-checking.md#f511-everything-about-one-object)
- [F5.3.10: The faults a reader meets](../features/F5-checking.md#f5310-the-faults-a-reader-meets)
- [F7.2: Guides](../features/F7-help.md#f72-guides)
- [F7.2.1: A check before stopping](../features/F7-help.md#f721-a-check-before-stopping)

**Exit criteria:** none yet.

### CP4.2: Command use


**Status:** ⬜

The harness counts which commands agents call most, which they get refused on and which nobody calls, so that the work goes where agents spend their calls.

**Tasks:**

- ⬜ Count a round's commands: A part of `pnpm bench` counts every `grafical` call in a round's transcripts by command and flag at no cost.
  - It counts the refusals and the pairs of commands in a row too.
  - It also lists the commands and flags of the help that no call used.
- ⬜ The first numbers: The counts of a round drawn with today's commands.
  - The last full round on 2026-10-18 used the old form: 434 calls led by `apply` with a batch file · `render` · `check` · `try`.
  - A round with today's commands costs money, so its total goes to the owner first.

**Exit criteria:**

- **Do not hold the release**
  - [M4: Command use](GOALS.md#m4-command-use)

### CP4.3: Clean up

**Status:** ⬜

Once the work of CP4: Knowing the picture is done, its code is made easy to keep and to extend, which is the only aim of a clean-up.

**Tasks:**

- ⬜ Keep and extend: Refactor what the checkpoint's work made tangled · delete what it made dead · settle what it left open.
- ⬜ One function for each sort of fact of the drawing: `drawing` in `src/check/drawing.ts` gathers the facts of the nodes · the edges · the legend · the totals in one function of 216 lines.
  - The owner asked for it on 2026-11-12 ahead of the checkpoint's work, since the warnings for a reader's faults add their facts there.

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)

## CP5: Layout

**Status:** 🟨

Every edge and label is drawn clean, an agent steers an edge with facts, and a picture is rearranged in one command. Everything here is better to have and urgent, since it changes the quality of every picture.

**Exit criteria:**

- **Sub-checkpoints**
  - [CP5.1: The target look](#cp51-the-target-look) is met.
  - [CP5.2: Clean edges and labels](#cp52-clean-edges-and-labels) is met.
  - [CP5.3: Steering an edge](#cp53-steering-an-edge) is met.
  - [CP5.4: Rearranging in one command](#cp54-rearranging-in-one-command) is met.
  - [CP5.5: Clean up](#cp55-clean-up) is met.

### CP5.1: The target look


**Status:** ✅ (2026-10-11 to 2026-10-14)

The engine was rebuilt toward a hand-drawn target that judges scored 57 of 60, against 22 for the first engine: layers not drawn, groups as systems, one column grid and measured rules (`bench/results/phase1b.md`, `bench/results/phase1b2.md`, `bench/results/phase1b3.md`). One name sets the whole look.

**Tasks:**

- ✅ Layers not drawn: A layer places nodes and draws nothing.
- ✅ Groups as systems: A group is drawn as one system.
- ✅ One column grid: Every node sits on one column grid.
- ✅ Measured rules: The look is held by measured rules.
- ✅ Edges on the new engine: The rebuilt engine routes every edge.
- ✅ Themes and stylesheets: One name sets the whole look.
- ✅ Bundled fan-outs: A fan-out leaves as one bundle.
- ✅ Room around stores: Stores keep room around them.

**Delivers:**

- [F4.1: Title, subtitle and caption](../features/F4-look.md#f41-title-subtitle-and-caption)
- [F4.3: Built-in stylesheets](../features/F4-look.md#f43-built-in-stylesheets)
- [F4.4: A stylesheet of your own](../features/F4-look.md#f44-a-stylesheet-of-your-own)

**Exit criteria:** none, since it was built before the goals were written on 2026-10-15.

### CP5.2: Clean edges and labels


**Status:** 🟨 (since 2026-10-30)

The engine draws clean edges and labels for the places the agent gives. Drawing reference diagrams with `grafical`'s own commands showed where a picture still looks wrong though no check fails, and the owner's notes on each round's pictures decide what comes next.

**Tasks:**

- ✅ Labels on straight edges: A label sits on its own straight vertical edge.
- ✅ Choice diamonds: `choice` is a small diamond for an edge that splits.
- ✅ Footnote numbers: A footnote's number stays wholly inside or outside a container.
- ✅ Routing cases: `pnpm bench routes` compares 29 small cases with a saved baseline.
- ✅ Labels on edges: An edge carries its label by default.
- 🟨 Clean edges: Edges meet the rules set on 2026-11-07, built on the router as it is.
  - ✅ An edge runs at least 16 px from a node to the first track of a gutter (2026-11-08).
  - ⬜ The end run beside a gap · the level swap · a side to a side across layers · a way round the outside.
- ⬜ What clean edges leave open: A shared run that implies a false edge · a narrow gap where another route reads.
  - Placement widens a gap for an edge through an empty column, while decision 097 says the router never widens a gap.
  - A stated top in the first layer and a side `via` on a tight layer are refused by how the router is built.
  - Open: [Whether edges share a run only when every pair it implies is real](TODO.md#p2discussion-whether-edges-share-a-run-only-when-every-pair-it-implies-is-real).
  - Evidence: `plan/evidence/end-runs.png` · `plan/evidence/two-layers-skip-jogs.png` · `plan/evidence/false-line.png`.
  - Related: decision 095 "A good route is one the eye can follow".
- ⬜ Labels in a crowded gutter: Labels sit 4 px from the next edge, and two attempts at 8 px made pictures larger or added crossings.
  - Four labelled edges out of one node run side by side in one gutter, and the picture reads crowded though no warning fires.
  - Asking for 8 px everywhere made 421 of 500 fuzz diagrams 5.5% taller and the dispatch fixture 2 crossings worse.
  - Asking for 8 px only where a label finds room left the dispatch fixture 4 crossings worse.
  - An empty layer between the two layers only lengthened the edges.
  - Neither try was landed.
  - Next: look again now that labels sit on their edges.
  - Related: decision 066 "An edge's label sits on its edge".
- ⬜ Seven labels off their edges: 7 of the 54 labels of the fixtures stay off their edges.
  - Classifying the seven costs nothing and comes before any change to the router.
- ⬜ A label on a short run: The `resync` label of the catalog-sync-grouped fixture takes most of its run.
  - The edge shows only two short pieces past the label, and the owner finds it less natural than the others.
  - A seat on a run keeps 8 px from each corner today.
  - Next: try a larger clearance, and a label with a fill now that labels mark styles.
- ⬜ A hidden arrowhead: The dashed edge at the far left of the dispatch fixture barely shows its arrowhead.
  - The edge runs from `push-provider` up the picture's edge and turns into the left side of `rider-app` at the very end.
  - The cause is not known.
  - Next: render it with square edges to see whether the route hides the arrowhead.
- ⬜ A diamond's slanted edges: An edge meets a diamond only at a corner, measured with `pnpm bench diff` before it lands.
- ⬜ Badges off a lane's side: A step's badge keeps off a lane's side, and `step-collision` counts one that touches it.
- ⬜ Corner marks checked: A corner mark is checked against the edges that leave its node near it.
  - Moved from CP2.5: Nodes on 2026-11-11.
  - The owner chose on 2026-11-11 that an edge meeting a corner mark refuses the write as `mark-covers`, and the agent moves the mark or the edge's side.
  - Related: decision 118 "An edge that meets a corner mark refuses the write".
- ⬜ Return edges off a self-loop: The edges that leave and enter a node keep clear of its self-loop.
- ⬜ Even ports: One port sits at the middle of a side and k ports at its k+1 even shares, and a try is parked on the branch `wt-centred-ports`.
  - The parked try of 2026-11-09 stands on a commit that main no longer holds, so it moves onto main before it goes on.
  - The owner kept it in CP5.2: Clean edges and labels on 2026-11-11, after CP2: Drawing more ends.
  - The owner saw arrowheads far from the middle of a side and several on one side spread unevenly, on the dispatch fixture.
  - The code spreads ports evenly first and then pulls each toward the x its edge wants.
  - The features say "spread evenly" today.
- ⬜ The canvas grows for every route: A step after routing grows the canvas as layout does.
- ⬜ An edge to a bar straight past its other end: Each edge meets a bar straight past its other end, as decision 038 says, and two edges of the fixture order-bus do not.
  - With the consumers in the order Mailer · Analytics · Ledger, the edge from Payments meets the lower bar 32 px right of its port.
  - The edge from the upper bar leaves it 48 px right of its port on Analytics.
  - The two jog in the gutter between the bars and cross, where two straight edges would not.
  - The order Mailer · Ledger · Analytics draws every edge straight.
  - Evidence: `plan/evidence/bar-end-off-line.png`, drawn from the fixture order-bus after `node --move mail,stats,ledger --first`.
  - Related: decision 038 "A layer with no node as one bar".
- ⬜ A card off a bar: A note's card keeps clear of a bar, as decision 030 asks of everything drawn.
  - A card counts a bar as a band and lies wholly inside or outside it, so a card wholly inside a bar passes.
  - With a row gap of 32 px and no room beside or above its node, the card of a note on a node above a bar is drawn inside the bar.
  - Neither the write nor `check` says so.
  - Over fuzz seeds 1 to 700 no card met a bar, among 264 cards and 39 diagrams with a bar and a card.
  - Evidence: `plan/evidence/note-on-bar.png`.
    - Three nodes over three nodes over a bar, with an edge down each column and one from the last node to the bar.
    - A style with `--row-gap 32` on the diagram, and a note on the first node above the bar.
  - Related: decision 030 "Notes as callouts or footnotes" · decision 038 "A layer with no node as one bar".

**Delivers:**

- [F2.7: How edges are drawn](../features/F2-layout.md#f27-how-edges-are-drawn)
- [F2.7.3: Labels on edges](../features/F2-layout.md#f273-labels-on-edges)
- [F2.7.5: Clean edges](../features/F2-layout.md#f275-clean-edges)
- [F1.1.1: Types and shapes](../features/F1-elements.md#f111-types-and-shapes)
- [F1.1.4: Marks](../features/F1-elements.md#f114-marks)

**Exit criteria:**

- **Objectives**
  - [O2: A picture reads at a glance](GOALS.md#o2-a-picture-reads-at-a-glance)
- **Constraints**
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)
- **Do not hold the release**
  - [M3: Routing cases](GOALS.md#m3-routing-cases)

### CP5.3: Steering an edge

**Status:** 🟨 (since 2026-11-06)

A strong model steers an edge with facts and draws it square or round. Three of the facts that steer an edge are built, and no picture has shown yet that any of them helps, so each is tried on a picture that needs it.

**Tasks:**

- ✅ Edge shapes: A command draws edges square or round.
- ✅ `--with`: An edge joins another's trunk, which draws a tree with one spine.
- ✅ `--via`: An edge passes a stated object on a stated side.
- ⬜ A curve end to end: A third edge shape with no straight run, and what happens when it meets what lies beside it.
  - Edges are drawn square or round today.
  - A curve through a route's points cuts corners and can meet what lies beside it.
  - Next: the owner designs it.
  - Related: decision 059 "Edges may be drawn square or round".
- ⬜ `--straight`: A picture where an edge with no bend reads better.
- ⬜ `--bend`: A picture where a stated turn reads better.
- ⬜ `--stretch`: A picture where a wider detour reads better.

**Delivers:**

- [F2.7.2: Edge shapes](../features/F2-layout.md#f272-edge-shapes)
- [F2.7.4: Steering an edge](../features/F2-layout.md#f274-steering-an-edge)
- [F2.7.6: Straight edges](../features/F2-layout.md#f276-straight-edges)
- [F2.7.7: Bends](../features/F2-layout.md#f277-bends)
- [F2.7.8: Stretches](../features/F2-layout.md#f278-stretches)

**Exit criteria:**

- **Objectives**
  - [O2: A picture reads at a glance](GOALS.md#o2-a-picture-reads-at-a-glance)
- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)

### CP5.4: Rearranging in one command


**Status:** 🟨 (since 2026-11-07)

The agent fixes a picture by placing nodes, so a move costs one command and shows its effect before the write. On `same-layer-pair` one move of C took crossings from 3 to 0. What a move needs is not settled yet.

**Tasks:**

- ⬜ What a move needs: A move costs one command and shows its effect before the write.
  - Placement alone took `same-layer-pair` · `swapped-pair` · `crowded-gutter` · `ladder` to no crossing with no change to the router.
  - A Haiku session spent its fixes on the order of a layer and could not state the whole order at once.
  - Swap · spacing · order take many nodes in one command and never pair by pair.
  - Next: redraw `pair-both-ways` · `ladder` · `two-layers-skip` with `grafical`'s own commands, and draw as a target only what the commands cannot reach.
  - The owner judged on 2026-11-11 that the earlier drawings of these cases by the engine and by hand all read badly.
  - Evidence: `plan/evidence/ladder-options.png` · `plan/evidence/two-layers-skip-outside.png`.
  - Related: decision 033 "The agent states every order".
- ✅ Moving: Every noun with a place takes `--move`, and `edge --set` sets an edge's ends (2026-11-10).
  - Lanes took `--move` and groups `--first` · `--last` on 2026-11-11, so every region that has an order moves by the same four places.
  - Several groups now move as one block, where `group --move g3,g1 --before g2` had been refused as `group-conflict`.
  - Related: decision 107 "Every noun is changed by `--set`, `--move` and `--remove`".
- ✅ A layer's whole order: `node --move` with every node of a layer states its order (2026-11-10).
- ⬜ How freely an agent adjusts a picture: Where a node sits beside another · where notes and step badges sit.
  - The owner takes this one dimension at a time, and each decided one is a decision.
  - Next: the owner names the next dimension when a real picture shows a gap.
  - Related: decision 136 "A picture's floor and ceiling come before its cost".
- ⬜ A parent off the middle of its children: `tree` and `pyramid` read wrong because the grid packs nodes to the left.
  - The cases draw well by their counts and read wrong.
  - Target: `plan/evidence/pyramid-hand-drawing.png`, the one drawing the owner judged good on 2026-11-11.
  - This is placement and not routing, so the cases may need a class and a number of their own.
  - An offset moves one node at a time, which is much work for a whole pyramid.
- ⬜ Offsets: A node sits a fraction of a cell off the grid, as a placement relative to its cell.
  - Moved from CP10.8: Off the grid on 2026-11-11.
  - A spike on 2026-11-07 drew offsets across with no defect, and offsets down ran edges through nodes.
  - Offsets down wait for the router of CP10.8: Off the grid.
- ⬜ Moving a group across layers: A group goes up or down some layers in one command.
  - A group that spans two layers takes two commands today, the lower layer first.
  - The owner made it a feature on 2026-11-12, since a whole part is to move in one step.
  - Next: the owner designs how the command reads.

**Delivers:**

- [F3.7: Moving](../features/F3-editing.md#f37-moving)
- [F3.5: Merging](../features/F3-editing.md#f35-merging)
- [F2.5: Steps from another node](../features/F2-layout.md#f25-steps-from-another-node)
- [F2.5.1: Offsets](../features/F2-layout.md#f251-offsets)
- [F3.7.1: Moving a group across layers](../features/F3-editing.md#f371-moving-a-group-across-layers)

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)

### CP5.5: Clean up

**Status:** ⬜

Once the work of CP5: Layout is done, its code is made easy to keep and to extend, which is the only aim of a clean-up.

**Tasks:**

- ⬜ Keep and extend: Refactor what the checkpoint's work made tangled · delete what it made dead · settle what it left open.
- ⬜ Type in the code as on the command line: The code says `kind` where the command line says type, in two senses: the shape a type draws and the type itself.
  - Left from CP2.9: Clean up, since it reaches many files and is safer once they are small.
- ⬜ One context for the layout's stages: Each stage hands the next all it holds, so a value one stage writes late can go stale in the next.
  - The column grid's builder is still one function of about 700 lines, since its closures write state they share.
  - It needs the same context.
  - Left from CP2.9: Clean up, where the stages were split.
  - The owner asked for it on 2026-11-12 ahead of the layout's open work, since it stands in the way of every fix there.
- ⬜ Fewer repeated tries in the router: Two loops of the router try again until nothing is left to mend, and the owner asked on 2026-11-12 for less of such code.
  - Each way to take them out changes pictures, as `pnpm bench diff` measured on 20 fixtures and 500 fuzz seeds.
  - Placing the ports once changed no fixture and 32 seeds, each by one bend more.
  - Dropping the check that sends an edge back below its layer changed no fixture and 7 seeds, with 12 needless bends more.
  - Dropping the way above a layer as well changed 2 fixtures and 206 seeds, with 4.5% more crossings.
  - No picture of the three was looked at.
  - Open: [Which of the router's repeated tries go](TODO.md#p2discussion-which-of-the-routers-repeated-tries-go).

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)

## CP6: Looks and marks

**Status:** 🟨

Every object and label takes a look of its own, a node takes a mark by name and a line parts two columns. Everything here is better to have and normal.

**Exit criteria:**

- **Sub-checkpoints**
  - [CP6.1: Looks](#cp61-looks) is met.
  - [CP6.2: Marks and dividers](#cp62-marks-and-dividers) is met.
  - [CP6.3: Clean up](#cp63-clean-up) is met.

### CP6.1: Looks


**Status:** 🟨 (since 2026-11-06)

Every object and every label takes a look of its own.

**Tasks:**

- ✅ Node looks: A node takes its colors from the styles it marks.
- ✅ Edge looks: An edge takes its color from the styles it marks.
- ✅ Container looks: A group or a lane takes its colors from the styles it marks.
- ✅ Region labels: The label of a diagram · a group · a layer · a lane sits at a fraction, and a column's heading came with Column headings.
- ✅ Label looks: An edge's label marks a style for its background, border and color.
- 🟨 Label text: An agent breaks the label of a node · an edge · a lane · a note, and aligns that of a node · an edge · a wall · a lane.
  - The titles of regions are still one line, and the owner chose on 2026-11-11 that they break too.
  - A break in one is refused today as `missing-glyph`, which names no character.
  - Related: decision 067 "An agent sets a label's breaks and its alignment".
- ⬜ Bold and monospace: Part of a label may be bold or monospace.
  - The owner wanted it in CP2: Drawing more or CP5: Layout, and it sits here with the rest of a label's look.
- ⬜ Looks for every label: The label of a node · a group · a lane marks a style as an edge's label does.
- ⬜ Every look in a style: `<style>` holds fill · border · border-width · color · weight, and grows to every look `grafical` draws.
- ⬜ Badge looks: A step's badge becomes an object of its own that follows its line's color and width.
  - By default a solid pill in the line's color.
  - `badge --set` changes its shape, hollow and colors.
  - The number sits optically centred, and tabular figures cannot do it since resvg ignores them.
  - A badge of two digits is wider, so the label beside it makes room.
  - A mark's `square` and `rounded` become `box` and `round`.
  - A mark's `--bg` and `--fg` become `--fill` and `--color`, as the owner chose on 2026-11-12.
  - A mark's colors take `#rrggbb` or a hue such as `#green` as every object's do, and the names `red` · `amber` · `green` · `blue` · `purple` · `gray` · `dark` go, as the owner chose the same day.
  - The colored back of a text mark is called a plate in the help as in the documents.
  - Related: decision 039 "Step badges ride the edge" · decision 111 "An attribute means the same on every object it fits".
- ⬜ Looks of a legend entry: A legend entry takes a fill, a border and a color of its own.
  - The file holds one block for each entry.
  - The owner found the samples about right on 2026-11-11 and asked that one can be tuned, such as the pale frame of a boundary.
  - A sample draws only what its entry explains, so an entry's own look is how an agent makes it match what is drawn.
  - Related: decision 125 "A legend is a grid beside the title unless the agent states otherwise".
- ⬜ Marks on a group: A group carries a small mark as a node does.
- ⬜ A diagram with no title: A diagram may leave its title out, as the owner said on 2026-11-12.
  - Today a file must hold a title, and `diagram --set` makes a file only with `--title`.
  - What stands at the top then, where the legend sits and which command makes the file are designed first, and the design goes to the owner.

**Delivers:**

- [F1.1.7: Node looks](../features/F1-elements.md#f117-node-looks)
- [F1.2.6: Edge looks](../features/F1-elements.md#f126-edge-looks)
- [F1.3.8: Container looks](../features/F1-elements.md#f138-container-looks)
- [F4.6: Label text](../features/F4-look.md#f46-label-text)
- [F4.8: Label looks](../features/F4-look.md#f48-label-looks)
- [F4.6.1: Bold and monospace](../features/F4-look.md#f461-bold-and-monospace)
- [F4.1: Title, subtitle and caption](../features/F4-look.md#f41-title-subtitle-and-caption)
- [F1.3.10: Group marks](../features/F1-elements.md#f1310-group-marks)
- [F1.2.7: Badge looks](../features/F1-elements.md#f127-badge-looks)
- [F4.2.1: A legend as a small diagram](../features/F4-look.md#f421-a-legend-as-a-small-diagram)

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)

### CP6.2: Marks and dividers

**Status:** ⬜

Marks taken by name and a dashed line between columns.

**Tasks:**

- ⬜ Marks by name: A mark can be taken by name.
- ⬜ Column dividers: A dashed line between neighbouring columns, as an aid to the eye.
  - The owner asked for it on 2026-11-11, after comparing four ways to tie a column's heading to its column.
  - Evidence: `plan/evidence/column-heading-options.png`, where the fourth way draws the dividers.

**Delivers:**

- [F1.1.5: Marks by name](../features/F1-elements.md#f115-marks-by-name)
- [F2.4.2: Column dividers](../features/F2-layout.md#f242-column-dividers)

**Exit criteria:**

- **Constraints**
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)

### CP6.3: Clean up

**Status:** ⬜

Once the work of CP6: Looks and marks is done, its code is made easy to keep and to extend, which is the only aim of a clean-up.

**Tasks:**

- ⬜ Keep and extend: Refactor what the checkpoint's work made tangled · delete what it made dead · settle what it left open.

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)

## CP7: Engineering

**Status:** ⬜

`grafical` answers fast, prints clearly and settles its file form before the release. Everything here is better to have and normal.

**Exit criteria:**

- **Sub-checkpoints**
  - [CP7.1: Speed](#cp71-speed) is met.
  - [CP7.2: A clearer command line](#cp72-a-clearer-command-line) is met.
  - [CP7.3: A tuned file form](#cp73-a-tuned-file-form) is met.
  - [CP7.4: Documents to their guides](#cp74-documents-to-their-guides) is met.
  - [CP7.5: Clean up](#cp75-clean-up) is met.

### CP7.1: Speed

**Status:** ⬜

Every operation and every command answers fast enough that an agent never waits on `grafical`.

**Tasks:**

- ⬜ Speed: One operation and one command within the time the goals set, at the size of picture an agent draws.
  - A write lays out the diagram as it was before to tell new warnings from old, and one operation took up to 87.3 ms on 2026-11-10.
  - Open: [How fast one operation must be once a write lays out the diagram twice](TODO.md#p2discussion-how-fast-one-operation-must-be-once-a-write-lays-out-the-diagram-twice).

**Delivers:**

- [F3.8: Speed](../features/F3-editing.md#f38-speed)

**Exit criteria:**

- **Thresholds**
  - [T1: Speed](GOALS.md#t1-speed)

### CP7.2: A clearer command line

**Status:** ⬜

What `grafical` prints, the state of a diagram and the live viewer read at a glance.

**Tasks:**

- ⬜ A clearer command line: Answers · the state of a diagram · the live viewer, each made clearer for an agent and for the person who watches.
  - The owner asked for it on 2026-11-11, after the command line was rebuilt in CP2.4: Commands and styles.

**Delivers:**

- [F5.5: A clearer command line](../features/F5-checking.md#f55-a-clearer-command-line)

**Exit criteria:** none yet.

### CP7.3: A tuned file form

**Status:** ⬜

The file form gets its last improvements before the first release, since after it the form only grows.

**Tasks:**

- ⬜ A tuned file form: What the form holds and how it reads in a diff are improved before CP9.1: The npm package publishes it.
  - The name `format` does not say that it is the form's version, and the model calls the same number `grafical`.
  - The owner put its new name here on 2026-11-12, since nothing needs it before the release.
- ⬜ Blocks that never move: A block keeps its place in the file, and a new one goes after the last of its sort.
  - The owner chose it on 2026-11-12 over blocks sorted by ID, since appending needs no rule of order.
  - The blocks of nodes and of layers follow their places today: moving one node to another layer changes 14 lines, where 2 state the move.
  - An edge's block stays when its ends change.
  - The model holds each layer's nodes as a list, so it has to keep the order their blocks were made in.
  - Lanes and columns were not tried.
  - Related: decision 086 "The file is blocks of attributes, and a reference carries @".
- ⬜ No default type in the file: A node of the type `service` and an edge of the type `call` write no `type`, as every other default is left out.
  - The owner chose it on 2026-11-12 over an exception for the two in the spec.
  - A file without those lines is read and drawn today, and the next write puts them back.
  - The fixture dispatch holds 32 such lines in its 541.
  - A group of the default type writes none already.
- ⬜ IDs from the engine: An object takes the ID the agent gives with `--id` and otherwise one the engine makes, and no two objects share an ID.
  - The owner chose it on 2026-11-12, so that one rule covers every object.
  - `--set` with `--id` makes or changes that object, and running it twice changes nothing.
  - `--set` without `--id` makes a new object each time, and the answer gives its ID.
  - The engine makes the IDs of the blocks of marks · edges' labels · orders today: `api-top-left` · `x-z-label` · `a-order`.
    - A node may take the same ID: `node --set api-top-left` and `node --set a-order` are written beside those blocks, and `check` answers `OK`.
  - The help calls the text of `--label` its name in four flags, and the refusal `unknown-type` calls a type's ID its name.
  - How the engine makes an ID and how a mark is named on the command line are designed first.
  - Related: decision 141 "An object takes the agent's ID and otherwise one the engine makes".

**Delivers:**

- [F6.1.2: A tuned file form](../features/F6-output.md#f612-a-tuned-file-form)
- [F3.3.1: IDs from the engine](../features/F3-editing.md#f331-ids-from-the-engine)

**Exit criteria:**

- **Constraints**
  - [R4: A sound file](GOALS.md#r4-a-sound-file)

### CP7.4: Documents to their guides


**Status:** ⬜

The check of the core documents on 2026-11-09 left points that are not settled. How each is done is not decided.

**Tasks:**

- ⬜ What the check of 2026-11-09 left:
  - Guidelines 5 and 6 name mechanisms.
  - About 70 lines repeat "and" or "or".

**Exit criteria:** none yet.

### CP7.5: Clean up

**Status:** ⬜

Once the work of CP7: Engineering is done, its code is made easy to keep and to extend, which is the only aim of a clean-up.

**Tasks:**

- ⬜ Keep and extend: Refactor what the checkpoint's work made tangled · delete what it made dead · settle what it left open.

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)

## CP8: The hardest pictures


**Status:** 🟨

Each kind of diagram runs through a model, and every goal not yet settled is checked here. Round `p1g` on 2026-10-18 met [B1: Iteration](GOALS.md#b1-iteration) (23 of 24 changes made) and saw 19% to 26% of calls refused on large diagrams and 55% on the private reference brief ([M5: Operation errors](GOALS.md#m5-operation-errors)). Every round measures the cache and the size of each change.

**Exit criteria:**

- **Sub-checkpoints**
  - [CP8.1: The stage 1 round](#cp81-the-stage-1-round) is met.
  - [CP8.2: Errors and cost](#cp82-errors-and-cost) is met.
  - [CP8.3: Copying a picture](#cp83-copying-a-picture) is met.
  - [CP8.4: The MVP bar](#cp84-the-mvp-bar) is met.
  - [CP8.5: Every kind of diagram](#cp85-every-kind-of-diagram) is met.
  - [CP8.6: Clean up](#cp86-clean-up) is met.
- **Do not hold the release**
  - [M2: Diff size](GOALS.md#m2-diff-size)

### CP8.1: The stage 1 round


**Status:** ✅ (2026-10-12)

The first full benchmark round, and its rerun after the edge work (`bench/results/stage1.md`). The MVP bar was not met.

**Tasks:**

- ✅ The first round: The first full benchmark round ran.
- ✅ The rerun: The round ran again after the edge work.

**Exit criteria:** none, since it was built before the goals were written on 2026-10-15.

### CP8.2: Errors and cost


**Status:** 🟨

The refusals of the private reference brief were mostly `title-blocked`. Haiku spends more with `grafical` than drawing directly: on 2026-10-18 its first draft took 36.3 s against 27.8 s, 42.2k fresh tokens against 21.3k and $0.015 against $0.008. The owner ranks the picture first and holds cost and time to a red line, so `grafical` gets cheaper until it stands inside that line.

**Tasks:**

- ✅ Fewer blocked labels: Labels sit on straight vertical edges, and over 2,000 fuzz seeds 62 labels and 3 titles that were blocked before found a place.
  - The fuzz generator shortens or drops what finds no place, so these seeds cannot count what is still blocked.
- ⬜ Measure the rate in a round: A round records the share of Haiku's calls that are refused.
- ⬜ Find where Haiku's tokens go: Split a first draft's fresh tokens by what spent them.
- ⬜ Cut the cost of a first draft: Spend less on what that split shows.
- ⬜ What the first report run asked: What the two sessions of 2026-11-06 ran into.
  - A Haiku session on the catalog-sync brief spent its fixes on the order of a layer and could not state it whole.
  - It compared the `counts` of two writes by hand to see whether crossings fell.
  - `render` writes the SVG beside the PNG though it asked for neither by name.
  - The session took 782 s on a render of 0.24 s, and where that time went is not known.
  - Its picture has 17 crossings.
  - It did not widen a gap, place a label or state a side.
  - It did not see layer labels in its picture, since a layer is not drawn.
  - It could not see the trade between width and crossings, though `--try` shows it.
  - The numbers of both runs are in `bench/results/report-2026-11-06.md`.
- ✅ An edge ID in a shell: An edge's ID follows the rule of every other ID, so no `->` reaches a shell (2026-11-10).
  - An unquoted `->` in an edge ID had made zsh write a stray file.
- ⬜ A render that hung: An agent reported it once on 2026-11-09, and it was not reproduced.
  - Next: render that run's diagram again and time it.

**Exit criteria:**

- **Thresholds**
  - [T2: The red line](GOALS.md#t2-the-red-line)
- **Do not hold the release**
  - [C2: Time](GOALS.md#c2-time)
  - [C4: Cost](GOALS.md#c4-cost)
  - [M5: Operation errors](GOALS.md#m5-operation-errors)

### CP8.3: Copying a picture


**Status:** ⬜

An agent given someone else's picture redraws it with `grafical`, and the result looks better.

**Tasks:**

- ⬜ Choose the reference pictures: The owner picks a fixed set of pictures drawn by others.
- ⬜ Hand an agent a picture: The benchmark harness gives an agent a picture to copy.
- ⬜ Copy reference pictures: The strongest model on sale redraws each reference picture.

**Delivers:**

- [F9.4: Someone else's picture](../features/F9-import.md#f94-someone-elses-picture)

**Exit criteria:**

- **Objectives**
  - [O1: Copy a picture, better](GOALS.md#o1-copy-a-picture-better)

### CP8.4: The MVP bar


**Status:** 🟨

The MVP bar says whether `grafical` succeeds. The owner set it on 2026-10-13, changed it on 2026-11-05 and on 2026-11-12, and alone changes it. An agent uses only the command line and its help and draws with zero mechanical defects. The goals below pass in one round that includes the private reference brief, with the weakest model on sale holding the floor and the strongest reaching for the top, and the round has no engine-owned defect. The owner judges how good the pictures are: each goal on quality fixes the page the owner is shown and the question it answers, and the owner's verdict passes or fails it. The bar of 2026-11-05 was not met on 2026-10-18: in round `p1g` a first draft took more time and money than drawing directly, and one draft had an engine-owned defect.

A round with the owner's approval of its cost first. The owner's budget for stage 1 is $20, mostly on Haiku. The strongest model runs only for the complex tasks and the copied pictures, and both models get the same prompt, word for word. The private reference brief's runs stay on the owner's machine, and only numbers are committed.

**Tasks:**

- ✅ Run Opus at xhigh effort: A run of Opus at xhigh effort drawing directly, rated blind by the owner. (reported on 2026-11-05)
- ⬜ Measure the context added: A scan of the transcripts for the context each diagram adds.
- ⬜ Private reference brief: The round on the private reference brief.
- ⬜ The other ways in a round: A round draws each basic task as Mermaid and as SVG written directly, by the same model.
- ⬜ Set the red line: The owner sets the multiple once a round has measured it.

**Exit criteria:**

- **Objectives**
  - [O1: Copy a picture, better](GOALS.md#o1-copy-a-picture-better)
  - [O3: A basic diagram from a weak model](GOALS.md#o3-a-basic-diagram-from-a-weak-model)
- **Benchmarks**
  - [B1: Iteration](GOALS.md#b1-iteration)
- **Comparisons**
  - [C1: Headroom](GOALS.md#c1-headroom)
- **Thresholds**
  - [T2: The red line](GOALS.md#t2-the-red-line)
- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)
  - [R3: Determinism](GOALS.md#r3-determinism)
  - [R4: A sound file](GOALS.md#r4-a-sound-file)
- **Do not hold the release**
  - [O2: A picture reads at a glance](GOALS.md#o2-a-picture-reads-at-a-glance)
  - [C2: Time](GOALS.md#c2-time)
  - [C3: Context added](GOALS.md#c3-context-added)
  - [C4: Cost](GOALS.md#c4-cost)
  - [C5: Beats the strongest model alone](GOALS.md#c5-beats-the-strongest-model-alone)

### CP8.5: Every kind of diagram


**Status:** ⬜

Diagrams with no container, diagrams that show what belongs together and who owns it, and diagrams that follow a request or a message across systems.

**Tasks:**

- ⬜ State machine: The prompt `order-states` in a round.
- ⬜ Flowchart: The prompt `refund-flow` in a round.
- ⬜ Dependency graph: The prompt `checkout-dependencies` in a round.
- ⬜ Architecture: The public brief drawn with groups.
- ⬜ Swimlane: The prompt `laptop-swimlane` in a round.
- ⬜ Data flow: The prompt `steps-data-flow` in a round.
- ⬜ Event flow: The prompt `delivery-events` in a round.
- ⬜ C4: The prompt `booking-c4` in a round.
- ⬜ Infrastructure: The prompts `photo-cloud` and `catalog-deployment` in a round.

**Exit criteria:**

- **Do not hold the release**
  - [B1: Iteration](GOALS.md#b1-iteration)

### CP8.6: Clean up

**Status:** ⬜

Once the work of CP8: The hardest pictures is done, its code is made easy to keep and to extend, which is the only aim of a clean-up.

**Tasks:**

- ⬜ Keep and extend: Refactor what the checkpoint's work made tangled · delete what it made dead · settle what it left open.

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)

## CP9: Release 0.1.0


**Status:** ⬜

Publish `grafical` on npm once [CP8.4: The MVP bar](#cp84-the-mvp-bar) is met. A recorded decision may recalibrate any target, and only the owner changes what the MVP bar holds.

**Exit criteria:**

- **Sub-checkpoints**
  - [CP9.1: The npm package](#cp91-the-npm-package) is met.
  - [CP9.2: Clean up](#cp92-clean-up) is met.
- **Do not hold the release**
  - [M1: Enough to say](GOALS.md#m1-enough-to-say)
  - [M2: Diff size](GOALS.md#m2-diff-size)

### CP9.1: The npm package


**Status:** ⬜

`grafical` installed from npm.

**Tasks:**

- ⬜ A package that can be published: `package.json` is still private at version 0.0.0.
- ⬜ Fix the font name tables: The subsets' name tables still say "Thin" and the OFL reserved font name "Source" needs checking.
- ⬜ Credit Twemoji: CC-BY 4.0 asks for attribution of its graphics and `LICENSE` does not name it.
- ⬜ Publish 0.1.0: The first version on npm.
- ⬜ Install from npm: The install steps use npm in place of a clone.
- ⬜ A skill for agents: An agent that has `grafical` finds it and knows when a picture calls for it.

**Delivers:**

- [F11.1: The npm package](../features/F11-getting-grafical.md#f111-the-npm-package)
- [F11.3: A skill for agents](../features/F11-getting-grafical.md#f113-a-skill-for-agents)

**Exit criteria:** none yet.

### CP9.2: Clean up

**Status:** ⬜

Once the work of CP9: Release 0.1.0 is done, its code is made easy to keep and to extend, which is the only aim of a clean-up.

**Tasks:**

- ⬜ Keep and extend: Refactor what the checkpoint's work made tangled · delete what it made dead · settle what it left open.

**Exit criteria:**

- **Constraints**
  - [R1: Stability](GOALS.md#r1-stability)
  - [R2: Mechanical defects](GOALS.md#r2-mechanical-defects)

## CP10: Later


**Status:** ⬜

Features with no plan yet wait here, and one moves into a planned checkpoint when a real need brings it forward.

**Exit criteria:** none, since nothing here is planned.

### CP10.1: Diagram types


**Status:** ⬜

Diagrams with a layout of their own.

**Tasks:**

- ⬜ Sequence diagrams: Messages in time order.
- ⬜ Pyramids: Layers of a whole.
- ⬜ Entity-relationship and class diagrams: Tables and classes.
- ⬜ End labels: A short text at either end of an edge, as an entity-relationship diagram writes its counts.
- ⬜ Gantt charts: Items on one axis of time, each placed and sized by its dates.
- ⬜ Mind maps: Ideas that branch from a centre, with depth as the distance from it.
- ⬜ Overlapping sets: Sets drawn so that what two of them share lies where they overlap.
- ⬜ A name for a diagram's type: A diagram's optional type and a node's `type` share a word, and the first needs a name of its own.

**Delivers:**

- [F8.1: Sequence diagrams](../features/F8-diagram-types.md#f81-sequence-diagrams)
- [F8.2: Pyramids](../features/F8-diagram-types.md#f82-pyramids)
- [F8.3: Entity-relationship and class diagrams](../features/F8-diagram-types.md#f83-entity-relationship-and-class-diagrams)
- [F1.2.8: End labels](../features/F1-elements.md#f128-end-labels)
- [F8.4: Gantt charts](../features/F8-diagram-types.md#f84-gantt-charts)
- [F8.5: Mind maps](../features/F8-diagram-types.md#f85-mind-maps)
- [F8.6: Overlapping sets](../features/F8-diagram-types.md#f86-overlapping-sets)

**Exit criteria:** none yet.

### CP10.2: Import


**Status:** ⬜

A diagram started from an existing file.

**Tasks:**

- ⬜ Mermaid files: Start from a Mermaid file.
- ⬜ draw.io files: Start from a draw.io file.
- ⬜ Excalidraw files: Start from an Excalidraw file.

**Delivers:**

- [F9.1: Mermaid files](../features/F9-import.md#f91-mermaid-files)
- [F9.2: draw.io files](../features/F9-import.md#f92-drawio-files)
- [F9.3: Excalidraw files](../features/F9-import.md#f93-excalidraw-files)

**Exit criteria:** none yet.

### CP10.3: For teams


**Status:** ⬜

What a team needs past one diagram in one repository.

**Tasks:**

- ⬜ One catalog of systems: One list many diagrams share.
- ⬜ Brand fonts: A team's own typeface.
- ⬜ An MCP server: Operations without a shell.

**Delivers:**

- [F10.3: One catalog of systems](../features/F10-many-views.md#f103-one-catalog-of-systems)
- [F4.5: Brand fonts](../features/F4-look.md#f45-brand-fonts)
- [F11.2: An MCP server](../features/F11-getting-grafical.md#f112-an-mcp-server)

**Exit criteria:** none yet.

### CP10.4: More combinations of operations


**Status:** ⬜

The form is not decided with the owner yet, such as one operation for a common edit or for a common shape. The first candidates were chosen on 2026-10-15 after a field study of other diagram tools; copying a group and numbered steps were built on 2026-10-16.

**Tasks:**

- ⬜ Decide the form: The owner chooses what one operation may combine.
- ⬜ Test the candidates: A candidate stays only if a round shows it helps.

**Delivers:**

- [F3.6: More combinations of operations](../features/F3-editing.md#f36-more-combinations-of-operations)

**Exit criteria:** none yet.

### CP10.5: Other outputs


**Status:** ⬜

Outputs past SVG and PNG that the owner wants.

**Tasks:**

- ⬜ An HTML export: A diagram exported as HTML.
  - The owner wants it.
- ⬜ An SVG a model can tune: An exported SVG with IDs and groups that a model may tune by the pixel after `grafical` stops.
  - `render --svg` writes no ID on any element and no group, so a model cannot tell one path from another.
  - Its text names the font `Inter`, so another machine may draw it differently.
  - A tuned SVG is lost at the next `render`, since the file stores no position.
  - Open: [Whether an SVG a model tunes by the pixel fits the philosophy](TODO.md#p2discussion-whether-an-svg-a-model-tunes-by-the-pixel-fits-the-philosophy).

**Exit criteria:** none yet.

### CP10.6: Direction and views


**Status:** ⬜

A diagram that reads left to right, and other ways to read one diagram, which build on the nesting of [CP10.7: Deeper containers](#cp107-deeper-containers).

**Tasks:**

- ⬜ Flow direction: Layers become columns, and every fact keeps its meaning.
  - 20 of the 49 reflections agents wrote after benchmark runs mention a picture that runs left to right (2026-11-11).
  - The owner moved it here on 2026-11-11, since it reaches nearly every part of the engine.
  - Next: a spike measures how much of the engine assumes that layers run down.
- ⬜ Views of one file: Several pictures of parts of one file.
- ⬜ Folded groups: A group drawn folded into one node in a view.

**Delivers:**

- [F2.8: Flow direction](../features/F2-layout.md#f28-flow-direction)
- [F10.1: Views of one file](../features/F10-many-views.md#f101-views-of-one-file)
- [F10.2: Folded groups](../features/F10-many-views.md#f102-folded-groups)

**Exit criteria:** none yet.

### CP10.7: Deeper containers

**Status:** ⬜

Lanes that run both ways and groups nested five deep, once a real picture needs them.

**Tasks:**

- ⬜ Lanes both ways: Lanes that run as layers and as columns in one diagram.
- ⬜ Deeper nesting: Groups up to five levels, with the fuzz test holding at five levels.

**Delivers:**

- [F1.3.5: Lanes both ways](../features/F1-elements.md#f135-lanes-both-ways)
- [F1.3.3: Deeper nesting](../features/F1-elements.md#f133-deeper-nesting)

**Exit criteria:** none yet.

### CP10.8: Off the grid


**Status:** ⬜

A router that works outside the layers and the gutters, which offsets down, lanes both ways and copied pictures ask for.

**Tasks:**

- ⬜ The space the router works in: The router sees nodes only in layers and runs only on a gutter's tracks, and offsets down · lanes both ways · copied pictures ask for more.
  - A router over the open space would reach them and would have to win back stability and speed.
  - A search trial on 2026-11-07 cut crossings, and its pictures read worse.
  - A spike of decision 093 "A node may sit off its cell by a fraction" on 2026-11-07 drew offsets across with no defect.
  - In that spike offsets down ran edges through nodes.
  - Next: once rearranging is built, list what each planned capability still needs of the space.
  - Related: decision 005 "Our own gap router".

**Exit criteria:** none yet.

### CP10.9: Magical

**Status:** ⬜

The magical features with no plan yet: what a node holds past its label, and two ways to see a drawing change.

**Tasks:**

- ⬜ Rich content: A node holds a list of text or a small key, as a complex architecture needs.
- ⬜ Watching it drawn: A person plays a drawing step by step, with what each step changed marked.
- ⬜ A picture of a change: Two versions drawn with what changed marked, for a reviewer.

**Delivers:**

- [F1.1.10: Rich content](../features/F1-elements.md#f1110-rich-content)
- [F6.3.1: Watching it drawn](../features/F6-output.md#f631-watching-it-drawn)
- [F6.4.1: A picture of a change](../features/F6-output.md#f641-a-picture-of-a-change)

**Exit criteria:** none yet.
