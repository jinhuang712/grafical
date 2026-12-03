# Features

What `grafical` does, from the side of the agent that draws and the person who asks. Why each one works the way it does is in [DESIGNS.md](DESIGNS.md) and in the decisions in [specs/decisions](specs/decisions/README.md). [CLI.md](CLI.md) holds every command and flag.

✅ built · 🚧 built, with a gap named beside it · ❔ claimed and not yet run · ⬜ planned

A feature's class follows its name in brackets: must have · magical · better to have. A feature not yet built also shows its urgency, by how much it changes the quality of a picture: urgent · normal · not urgent. [120. A feature is weighed by its class and not by a measure](specs/decisions/120-a-feature-is-weighed-by-its-class-and-not-by-a-measure.md) sets both. An invalid or better-not-to-have feature is under *Not planned*.

## Summary

```
Features
├── 🚧 F1: Elements — what a diagram is made of (gaps in nodes · edges · containers)
│   ├── 🚧 F1.1: Nodes [must have] — the parts of the system (diamond corners and corner marks not checked, and marks by name · more shapes · rich content not built)
│   │   ├── 🚧 F1.1.1: Types and shapes [must have · urgent] — a node's type sets its shape (an edge may still meet a diamond's slanted edge)
│   │   ├── ✅ F1.1.2: Labels and sublabels [must have] — a label and a quieter sublabel
│   │   ├── ✅ F1.1.3: Sizes [must have] — sized to the text, or by a step
│   │   ├── 🚧 F1.1.4: Marks [better to have · urgent] — up to five small marks on a node (a corner mark is not checked against nearby edges)
│   │   ├── ⬜ F1.1.5: Marks by name [better to have · normal] — a mark from one bundled mark set
│   │   ├── ✅ F1.1.6: Emphasis [better to have] — a built-in style makes a node stand out
│   │   ├── ✅ F1.1.7: Node looks [better to have] — colors set on a node or in its styles
│   │   ├── ✅ F1.1.8: Size multiples [better to have] — a multiple of a node's width or height
│   │   ├── ⬜ F1.1.9: More shapes [better to have · urgent] — a parallelogram, a trapezoid, a circle and others
│   │   └── ⬜ F1.1.10: Rich content [magical · normal] — a list of text or a small key inside a node
│   ├── 🚧 F1.2: Edges [must have] — what connects to what (not built: badge looks · end labels)
│   │   ├── ✅ F1.2.1: Types [must have] — an edge's type sets its style
│   │   ├── ✅ F1.2.2: Arrowheads at both ends [better to have] — two-way edges
│   │   ├── ✅ F1.2.3: Weight [better to have] — thicker edges for what matters more
│   │   ├── ✅ F1.2.4: Numbered steps [better to have] — a number on an edge
│   │   ├── ✅ F1.2.5: Ends at a group, a layer or a lane [better to have] — one arrow to a whole system
│   │   ├── ✅ F1.2.6: Edge looks [better to have] — a color set on an edge or in its styles
│   │   ├── ⬜ F1.2.7: Badge looks [better to have · normal] — a step's badge in a look of its own
│   │   └── ⬜ F1.2.8: End labels [better to have · not urgent] — a short text at either end of an edge
│   ├── 🚧 F1.3: Containers [must have] — what gathers nodes (not built: deeper nesting · lanes both ways · group marks)
│   │   ├── ✅ F1.3.1: Groups [must have] — a system drawn as one frame
│   │   ├── ✅ F1.3.2: Copying a group [better to have] — a second zone in one operation
│   │   ├── ⬜ F1.3.3: Deeper nesting [better to have · not urgent] — up to five levels
│   │   ├── ✅ F1.3.4: Lanes [better to have] — bands that say who owns what
│   │   ├── ⬜ F1.3.5: Lanes both ways [better to have · not urgent] — a grid of lanes and phases
│   │   ├── ✅ F1.3.6: Walls [better to have] — space that edges cross only where allowed
│   │   ├── ✅ F1.3.7: Notes [better to have] — a short text on a node, an edge or a group
│   │   ├── ✅ F1.3.8: Container looks [better to have] — colors set on a group, a lane or a drawn layer or in its styles
│   │   ├── ✅ F1.3.9: Dashed frames [better to have] — a group drawn as a boundary
│   │   └── ⬜ F1.3.10: Group marks [better to have · normal] — a small mark on a group
│   └── ✅ F1.4: Texts [better to have] — words on the picture about no single object
├── 🚧 F2: Layout — where everything goes (clean edges and flow direction not built)
│   ├── ✅ F2.1: Placing every node [must have] — grafical works out every node's position
│   ├── ✅ F2.2: Layers and order [must have] — a node's layer and its place in it
│   ├── ✅ F2.3: Alignment [better to have] — one node above or below another
│   ├── 🚧 F2.4: Columns [better to have] — a second placement fact beside layers (dividers not built)
│   │   ├── ✅ F2.4.1: Column headings [better to have] — a label above a column
│   │   └── ⬜ F2.4.2: Column dividers [better to have · normal] — a dashed line between neighbouring columns
│   ├── ✅ F2.5: Spacing [better to have] — margins and gaps set on an object or in its styles
│   ├── 🚧 F2.6: How edges are drawn [must have] — grafical routes every edge (most rules for clean edges are not built)
│   │   ├── ✅ F2.6.1: Edge sides [better to have] — the side an edge leaves or enters by
│   │   ├── ✅ F2.6.2: Edge shapes [better to have] — square or round
│   │   ├── ✅ F2.6.3: Labels on edges [better to have · urgent] — an edge carries its label
│   │   ├── 🚧 F2.6.4: Steering an edge [better to have · urgent] — where an edge passes and turns, as facts (a detour cannot grow the canvas)
│   │   ├── 🚧 F2.6.5: Clean edges [better to have · urgent] — the rules set on 2026-11-07 (only the end run in a gutter is built)
│   │   ├── 🚧 F2.6.6: Straight edges [better to have · urgent] — an edge with no bend (no picture shows it helps yet)
│   │   ├── 🚧 F2.6.7: Bends [better to have · urgent] — where an edge turns (no picture shows it helps yet)
│   │   └── 🚧 F2.6.8: Stretches [better to have · urgent] — how far a detour reaches (no picture shows it helps yet)
│   └── ⬜ F2.7: Flow direction [better to have · normal] — a diagram that reads left to right
├── 🚧 F3: Editing — how a diagram changes (more combinations, moving a group across layers, IDs from the engine and speed not built)
│   ├── ✅ F3.1: Operations [must have] — one named command per change
│   ├── ✅ F3.2: Trying a change [magical] — see counts before writing
│   ├── 🚧 F3.3: IDs [must have] — the caller names every element (IDs from the engine not built)
│   │   └── ⬜ F3.3.1: IDs from the engine [must have · not urgent] — an object given no ID takes one the engine makes
│   ├── ✅ F3.4: Refusals [must have] — a wrong operation is refused with facts
│   ├── ✅ F3.5: Merging [better to have] — several nodes become one
│   ├── ⬜ F3.6: More combinations of operations [better to have · normal] — one operation for a common edit
│   ├── 🚧 F3.7: Moving [must have] — objects placed in a stated order (moving a group across layers not built)
│   │   └── ⬜ F3.7.1: Moving a group across layers [better to have · urgent] — a group goes up or down some layers in one command
│   └── ⬜ F3.8: Speed [better to have · normal] — every operation and command answers fast
├── 🚧 F4: Look — how the picture looks (not built: a legend entry's own look · brand fonts · hues · bold or monospace text · a diagram with no title)
│   ├── 🚧 F4.1: Title, subtitle and caption [must have · normal] — the words around the picture (a diagram cannot be without a title)
│   ├── 🚧 F4.2: Legend [better to have] — a key for colors, shapes, lines, widths and marks (an entry's own look not built)
│   │   └── 🚧 F4.2.1: A legend as a small diagram [better to have · normal] — entries, their layout and their samples (an entry's own look not built)
│   ├── 🚧 F4.3: Built-in stylesheets [must have] — the whole look from one name (colors by hue not built)
│   │   ├── ⬜ F4.3.1: Colors by hue [better to have · normal] — six hues drawn to read on each stylesheet
│   │   └── ✅ F4.3.2: A default look that needs no tuning [must have] — a picture worth keeping from an agent that sets no look
│   ├── ✅ F4.4: A stylesheet of your own [better to have] — colors, widths and type sizes
│   ├── ⬜ F4.5: Brand fonts [better to have · not urgent] — a team's own typeface
│   ├── 🚧 F4.6: Label text [better to have · normal] — breaks and alignment (titles of regions one line, and bold or monospace text not built)
│   │   └── ⬜ F4.6.1: Bold and monospace [better to have · normal] — part of a label set apart
│   ├── ✅ F4.7: Region labels [better to have] — where any region's label sits
│   └── 🚧 F4.8: Label looks [better to have · normal] — a label's background, border and color (an edge's label only)
├── 🚧 F5: Checking — how an agent knows it came out right (not built: everything about one object · warnings for the faults a reader meets · a clearer command line)
│   ├── 🚧 F5.1: Show [must have] — the diagram as facts (everything about one object not built)
│   │   └── ⬜ F5.1.1: Everything about one object [better to have · normal] — `show <id>` gives an object's place, ties, looks and problems
│   ├── ✅ F5.2: Counts [must have] — facts about how the picture is drawn
│   ├── 🚧 F5.3: Warnings [better to have] — measured conditions a write reports (warnings for the faults a reader meets not built)
│   │   ├── ✅ F5.3.1: Bent edges [better to have] — `bent-edge`
│   │   ├── ✅ F5.3.2: Edges passing a layer [better to have] — `passing-layer`
│   │   ├── ✅ F5.3.3: Edges across a group [better to have] — `edge-across-group`
│   │   ├── ✅ F5.3.4: Tight edges [better to have] — `tight-edges`
│   │   ├── ✅ F5.3.5: Crowded labels [better to have] — `crowded-label`
│   │   ├── ✅ F5.3.6: Lonely nodes [better to have] — `lonely-node`
│   │   ├── ✅ F5.3.7: An edge per member [better to have] — `edge-per-member`
│   │   ├── ✅ F5.3.8: Crossings [better to have] — `crossing`
│   │   ├── ✅ F5.3.9: Nodes aside [better to have] — `node-aside`
│   │   └── ⬜ F5.3.10: The faults a reader meets [better to have · urgent] — a warning for each fault the owner's eye found
│   ├── ✅ F5.4: Check [must have] — defects, warnings and counts on demand
│   └── ⬜ F5.5: A clearer command line [better to have · normal] — answers, status and the viewer read at a glance
├── 🚧 F6: Output — what a diagram leaves behind (a tuned file form, watching it drawn and a picture of a change not built)
│   ├── 🚧 F6.1: The diagram file [must have] — one file of facts (a tuned file form not built)
│   │   ├── ✅ F6.1.1: The object model [must have] — objects, types and styles in a file of their own form
│   │   └── ⬜ F6.1.2: A tuned file form [better to have · normal] — the form improved before the first release fixes it
│   ├── ✅ F6.2: Render [must have] — SVG and PNG, the same everywhere
│   ├── 🚧 F6.3: Live viewer [better to have] — a window that redraws as the agent draws (watching it drawn not built)
│   │   └── ⬜ F6.3.1: Watching it drawn [magical · not urgent] — each step drawn in turn with what it changed
│   └── 🚧 F6.4: Diff [magical] — a change as command lines (a picture of a change not built)
│       └── ⬜ F6.4.1: A picture of a change [magical · not urgent] — two versions drawn with what changed marked
├── 🚧 F7: Help — where an agent starts and what it may look up (not built: guides that guide · the check before stopping · what comes next)
│   ├── ✅ F7.1: Help [must have] — the agent's whole reference
│   ├── 🚧 F7.2: Guides [better to have] — what a good picture means and how each kind can be drawn (guidance in place of orders and the check before stopping not built)
│   │   └── ⬜ F7.2.1: A check before stopping [better to have · normal] — look at the picture and check it against a list
│   └── ⬜ F7.3: What comes next [better to have · normal] — every answer names the commands and pages that can follow
├── ⬜ F8: Diagram types — diagrams with a layout of their own
│   ├── ⬜ F8.1: Sequence diagrams [better to have · not urgent] — messages in time order
│   ├── ⬜ F8.2: Pyramids [better to have · not urgent] — layers of a whole
│   ├── ⬜ F8.3: Entity-relationship and class diagrams [better to have · not urgent] — tables and classes
│   ├── ⬜ F8.4: Gantt charts [better to have · not urgent] — items placed and sized by their dates
│   ├── ⬜ F8.5: Mind maps [better to have · not urgent] — ideas that branch from a centre
│   └── ⬜ F8.6: Overlapping sets [better to have · not urgent] — sets drawn with what they share
├── ⬜ F9: Import — a diagram started from an existing file
│   ├── ⬜ F9.1: Mermaid files [better to have · not urgent] — start from a Mermaid file
│   ├── ⬜ F9.2: draw.io files [better to have · not urgent] — start from a draw.io file
│   ├── ⬜ F9.3: Excalidraw files [better to have · not urgent] — start from an Excalidraw file
│   └── ⬜ F9.4: Someone else's picture [magical · not urgent] — redraw a picture that has no source
├── ⬜ F10: Many views — several pictures of one system
│   ├── ⬜ F10.1: Views of one file [better to have · not urgent] — several pictures of parts of one file
│   ├── ⬜ F10.2: Folded groups [better to have · not urgent] — a group drawn as one node
│   └── ⬜ F10.3: One catalog of systems [better to have · not urgent] — one list many diagrams share
└── ⬜ F11: Getting `grafical` — how grafical reaches an agent
    ├── ⬜ F11.1: The npm package [must have · not urgent] — install with one command
    ├── ⬜ F11.2: An MCP server [better to have · not urgent] — operations without a shell
    └── ⬜ F11.3: A skill for agents [must have · not urgent] — an agent finds grafical and knows when to use it
```

## Groups

- [F1: Elements](features/F1-elements.md)
- [F2: Layout](features/F2-layout.md)
- [F3: Editing](features/F3-editing.md)
- [F4: Look](features/F4-look.md)
- [F5: Checking](features/F5-checking.md)
- [F6: Output](features/F6-output.md)
- [F7: Help](features/F7-help.md)
- [F8: Diagram types](features/F8-diagram-types.md)
- [F9: Import](features/F9-import.md)
- [F10: Many views](features/F10-many-views.md)
- [F11: Getting `grafical`](features/F11-getting-grafical.md)

## Not planned

- **A board where people edit the diagram:** agents draw diagrams worth keeping with `grafical`, and a person asks for a change in words ([Who draws?](PHILOSOPHY.md#who-draws)).
- **Placement by coordinates for anyone:** a free position would break the promise that a change keeps every fact it does not name ([What may the agent set?](PHILOSOPHY.md#what-may-the-agent-set)).
- **A score of how readable a picture is:** readers differ ([What makes `grafical` good?](PHILOSOPHY.md#what-makes-grafical-good)).
- **A declared diagram type that checks its conventions:** `grafical` would be judging content ([049. An optional type sets the diagram's space](specs/decisions/049-an-optional-type-sets-the-diagram-s-space.md)).
- **Real-time collaboration or accounts or a hosted service:** git already shares the file and keeps its history ([009. Git as the history](specs/decisions/009-git-as-the-history.md)).
- **The same facts always giving the same picture whatever order they arrived in:** the file fixes the picture ([024. Same file exact, same facts mostly](specs/decisions/024-same-file-exact-same-facts-mostly.md)).
- **A layer reordered by the engine to tidy it:** the engine does not choose an order, and the agent compares orders with `--try` ([033. The agent states every order](specs/decisions/033-the-agent-states-every-order.md)).
- **Docking to an edge or placement such as "between":** columns and the order of a layer cover them, and a second way to say one thing is one more choice.
- **A node attached to a side of another node:** a node is never a part of another node, and a group says that one node belongs with another ([153. Where a thing sits is said by seven relations, each held exactly](specs/decisions/153-where-a-thing-sits-is-said-by-seven-relations-each-held-exactly.md)).
- **Zones:** walls and groups cover them.
- **Ports and tags:** they add choices with little gain, and a sublabel holds a port.
- **Rules a diagram sets itself:** an agent reads its own picture through `show`, and the owner judged them invalid ([120. A feature is weighed by its class and not by a measure](specs/decisions/120-a-feature-is-weighed-by-its-class-and-not-by-a-measure.md)).
- **Patterns as one operation for a common structure:** the help's examples teach the structures, and the idea lives on in [F3.6: More combinations of operations](features/F3-editing.md#f36-more-combinations-of-operations).
