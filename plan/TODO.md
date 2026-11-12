# TODO

## ongoing

### [P2][ISSUE] An edge meets a bar off the line of its other end

- description:
  - The decision on bars says each edge meets a bar straight past its other end, and two edges in the fixture order-bus do not.
  - With the consumers in the order Mailer · Analytics · Ledger, the edge from Payments meets the lower bar 32 px right of its port.
  - The edge from the upper bar leaves it 48 px right of its port on Analytics.
  - The two jog in the gutter between the bars and cross, where two straight edges would not.
  - The order Mailer · Ledger · Analytics draws every edge straight.
- created: 2026-11-11
- status: OPEN
- found: trying stacked bars for CP2.6: Regions, 2026-11-11.
- evidence: [bar-end-off-line.png](evidence/bar-end-off-line.png), drawn from the fixture order-bus after `node --move mail,stats,ledger --first`.
- next: the owner says whether the router keeps the decision here or the decision changes.
- related: [038. A layer with no node as one bar](../specs/decisions/038-a-layer-with-no-node-as-one-bar.md)

### [P2][ISSUE] An edge's label sits on a bar that the edge passes

- description:
  - An edge with `--pass on` runs through a bar, and its label may be seated inside the bar.
  - In a diagram of seven commands the label's box lies 4 px under the bar's top border, beside the bar's own name.
  - `check --all` answers `OK` and names no defect.
  - In a drawing of the fixture dispatch with a bar for its events, such a label covers the bar's lower border.
- created: 2026-11-12
- status: OPEN
- found: checking a review of the code against the engine, 2026-11-12.
- evidence: [label-on-bar.png](evidence/label-on-bar.png), drawn by seven commands.
  - `diagram --set --title T` · `layer --set top,bus,low` · `layer --set bus --label events --look box`
  - `node --set a --label a --layer top` · `node --set b --label b --layer low`
  - `edge --set a-bus --from a --to bus --label locations` · `edge --set b-a --from b --to a --label "offer trip" --pass on`
- next: the owner says whether the label keeps clear of the bar or a check names it.
- related: [038. A layer with no node as one bar](../specs/decisions/038-a-layer-with-no-node-as-one-bar.md)

### [P2][ISSUE] A style on a bar changes nothing and the write answers `WRITTEN`

- description:
  - `layer --set bus --style warm` answers `WRITTEN` with `CHANGED layer=bus fields=style`, where `warm` sets a fill · a border · a text color.
  - The SVG holds the same bytes before and after, while the same style on a node changes it.
  - The help of `style --set` says an option that does not apply is left out, and the answer names none that was.
  - An agent that styles a bar is told that the bar changed.
- created: 2026-11-12
- status: OPEN
- found: checking a review of the code against the engine, 2026-11-12.
- next: the owner says whether a bar takes the looks of a style or the answer names what was left out.
- related: [111. An attribute means the same on every object it fits](../specs/decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)

### [P2][ISSUE] A legend's sample differs from the edges it explains

- description:
  - An entry `type:async` draws its sample in the type's own color, `#6f7681` in the default stylesheet.
  - An edge of that type that marks a style with another color is drawn in the style's color, so the key matches no edge.
  - An entry of a style that sets only a color draws a solid sample, while the dashed edges that mark it stay dashed.
  - No warning names either difference.
- created: 2026-11-12
- status: OPEN
- found: checking a review of the code against the engine, 2026-11-12.
- next: the owner says whether a sample follows what is drawn or a warning names the difference.
- related: [034. The legend says only what the agent named](../specs/decisions/034-the-legend-says-only-what-the-agent-named.md)

### [P2][ISSUE] A node may take the ID of a label's block or of an order's

- description:
  - The label of the edge `x-z` is written as the block `<label> x-z-label`, and the order of the layer `a` as `<order> a-order`.
  - `node --set x-z-label` and `node --set a-order` are accepted, and the file then holds two blocks of one ID.
  - The file still reads, and `check` answers `OK`.
- created: 2026-11-12
- status: OPEN
- found: checking a review of the code against the engine, 2026-11-12.
- next: the owner says whether such an ID is refused or the blocks of labels and orders lose their IDs.
- related: [086. The file is blocks of attributes, and a reference carries @](../specs/decisions/086-the-file-is-blocks-of-attributes-and-a-reference-carries.md)

### [P2][ISSUE] Moving a node moves its block in the file

- description:
  - The file's spec says blocks of one sort run in the order they were made, and it asks for a stable order.
  - `node --move y --first` in a layer of two nodes swaps the two `<node>` blocks, beside the change in the layer's `<order>` block.
  - A new node's block is written at its place in its layer and not after the last node's.
  - The blocks follow the lists of nodes that each layer holds in memory.
  - Whether two branches that reorder and edit one layer then conflict in git was not tried.
- created: 2026-11-12
- status: OPEN
- found: checking a review of the code against the engine, 2026-11-12.
- next: the owner decides it with the item The model in memory holds objects as the file does.
- related: [The order of the file](../specs/grafical-file.md#the-order-of-the-file)

### [P2][ISSUE] The file writes the default type of a node and of an edge

- description:
  - The file's spec says an attribute that holds its default is left out.
  - A node of the default type is written with `type: @service` and an edge with `type: @call`, while a group of the default type writes none.
- created: 2026-11-12
- status: OPEN
- found: checking a review of the code against the engine, 2026-11-12.
- next: the owner says whether the two are left out or the spec names them as always written.
- related: [The form](../specs/grafical-file.md#the-form)

### [P2][ISSUE] AGENTS.md names snapshots that the tests do not keep

- description:
  - AGENTS.md says SVG output is compared as text snapshots · every changed PNG snapshot is reviewed on its own · test snapshots are tracked.
  - The tests keep no snapshot file, and `test/render/` pins hashes of the SVG and of the PNG.
  - A hash that changes says that a picture changed and shows neither picture, so the rule on reviewing cannot be followed as written.
  - `pnpm bench diff --render` writes the PNGs before and after.
- created: 2026-11-12
- status: OPEN
- found: checking a review of the code against the engine, 2026-11-12.
- next: the owner says whether the rules name `pnpm bench diff --render` or the tests keep the pictures.

### [P2][DISCUSSION] Whether symmetry and even space fit the stance on taste

- description: The goal A picture reads at a glance asks the owner to read symmetry and even space from a picture. PHILOSOPHY holds that no score settles a picture for everyone and that `grafical` does not supply the taste. Whether a small model can see these faults is not measured.
- created: 2026-11-11
- status: HALT
- found: writing the sixteen points of a good picture, 2026-11-07 to 2026-11-09.
- blocks: the task Taste and the sixteen points of CP7.4: The MVP bar.
- related: [098. A picture is judged by how it reads](../specs/decisions/098-a-picture-is-judged-by-how-it-reads.md)
- next: take it up when CP7.4: The MVP bar starts.

### [P1][TASK] Write the goals again from the stance on floor and ceiling

- description:
  - The stance now puts a picture's floor and ceiling before its cost and time.
  - The MVP bar still rests on four goals: cost · time · a small gap between models · copying.
  - C1: Model gap asks for a gap of at most 4, so a strong model that draws a complex diagram better would fail it.
  - C2: Time and C5: Cost ask for less than drawing directly, where the stance asks only for a red line against the other ways to draw.
  - The red line has no number: the owner wants the multiples measured in every round first and sets it before release.
  - What counts as a complex diagram has no definition.
  - Neither objective on how good a picture is has run, and the owner's reference pictures are not chosen.
  - The work takes in three things: the goals · how a round measures them · what the tests hold on every commit.
- created: 2026-11-12
- status: HALT
- found: the owner naming what `grafical` is for, 2026-11-12.
- blocks: CP7.4: The MVP bar.
- next: start once the talk on PHILOSOPHY and DESIGNS ends.
- related:
  - [C1: Model gap](GOALS.md#c1-model-gap)
  - [C2: Time](GOALS.md#c2-time)
  - [C5: Cost](GOALS.md#c5-cost)
  - [136. A picture's floor and ceiling come before its cost](../specs/decisions/136-a-picture-s-floor-and-ceiling-come-before-its-cost.md)

### [P2][DISCUSSION] Whether the proposal and the features not planned follow the new stances

- description:
  - The proposal's first line names architecture diagrams, and the stance now takes any kind of diagram that shows structure or workings.
  - The proposal's second bet says a weak model can match a strong one, and the stance now gives a strong model a higher ceiling.
  - The proposal says the one who draws thinks in sentences, and the stance now says it speaks in facts and can think about space.
  - FEATURES rules three kinds out as not architecture diagrams: Gantt charts · mind maps · overlapping sets.
- created: 2026-11-12
- status: OPEN
- found: writing the stances on what a diagram is and on what makes `grafical` good, 2026-11-12.
- next: the owner says which of the four change.
- related:
  - [135. `grafical` draws structure and workings and never a likeness](../specs/decisions/135-grafical-draws-structure-and-workings-and-never-a-likeness.md)
  - [136. A picture's floor and ceiling come before its cost](../specs/decisions/136-a-picture-s-floor-and-ceiling-come-before-its-cost.md)

### [P2][IDEA] A write says how far the picture moved

- description:
  - A change keeps every fact it does not name, and about half of all single operations still move nodes sideways in layers they did not touch.
  - The agent is not told, so one that tunes a picture sees the side effect only by looking.
  - A count of the nodes that moved would put it in the write's answer.
- created: 2026-11-12
- found: the owner's talk on PHILOSOPHY and DESIGNS, 2026-11-12.
- related: [072. A change keeps the structure and positions may shift](../specs/decisions/072-a-change-keeps-the-structure-and-positions-may-shift.md)

### [P2][IDEA] A command starts in half the time from cached or bundled code

- description:
  - `--help` takes 154 ms where an empty Node process takes 17 ms, since each start loads 191 source files.
  - Node's compile cache took `--help` from 154 ms to 85 ms, with no build step and no new dependency.
  - One bundled file took `--help` to 69 ms and `show` on the fixture dispatch from 161 ms to 75 ms, with the same output.
  - The cache writes files to the user's temporary folder, while a bundle needs a build step and a bundler.
  - Building the schemas takes about 6 ms of a start, so building them only when a command needs them saves little.
- created: 2026-11-12
- found: checking how long a command takes to start, with the median of nine runs on one Mac, 2026-11-12.
- next: the owner says which of the two the package takes when CP8.1: The npm package starts.
- related: [T2: Speed](GOALS.md#t2-speed)

### [P2][IDEA] An attribute of an object is declared once

- description:
  - A new sort of object takes about six files of its own and a line in about ten lists, as the decision on one file for each sort of object counts.
  - One attribute is written out in many of them: the alignment of a label stands in 19 files of `src/`.
  - `OWN_KEYS` in `src/model/objects/style.ts` declares an object's looks once, and six helpers read the schema · the file form · an operation's fields from it.
  - The same table for every attribute would also give the flags and the tables of CLI.md and of the file's spec.
  - It rewrites the fifteen files of `src/model/objects/`, and the type of an operation is inferred from them.
- created: 2026-11-12
- found: a review of the code, 2026-11-11 to 2026-11-12.
- next: the owner says whether it comes before CP6.3: A tuned file form.
- related: [133. Each part of the code keeps one file for each sort of object](../specs/decisions/133-each-part-of-the-code-keeps-one-file-for-each-sort-of-object.md)

### [P2][IDEA] The model in memory holds objects as the file does

- description:
  - The file is a flat list of objects: a node names its layer, an order is a block of its own and so is an edge's label.
  - In memory a node sits in its layer's list, a node placed by steps sits in a second list and an edge carries its label in five fields.
  - The file calls its version `format` and the model calls it `grafical`.
  - So reading a file builds the nested object back and writing takes it apart, with code for each sort of object.
  - A table of objects by ID with the order of each region would be the file's form, and the nodes of each layer a view of it.
- created: 2026-11-12
- found: a review of the code, 2026-11-11 to 2026-11-12.
- next: the owner says whether it goes with the item An attribute of an object is declared once.
- related: [085. A diagram is objects with attributes and relations](../specs/decisions/085-a-diagram-is-objects-with-attributes-and-relations.md)

### [P2][DISCUSSION] How an agent comes to give a busy node its room

- description:
  - A busy node gets its room from the agent, and no saved first draft shows an agent giving it.
  - No warning names a busy node.
  - Two ways are named and neither is agreed as a feature: a warning that names the node · a guide that teaches it.
  - The stance on how an agent learns ranks them: what the tool says and lets the agent inspect comes before a guide.
  - Room stays in pixels, and no built-in style gives one node room.
  - `compact` and `airy` are made for a whole diagram: marked on one node each adds room on every side, 24 px for `compact` too.
- created: 2026-11-12
- status: OPEN
- found: the owner settling where the engine's work ends, 2026-11-12.
- next: the owner says whether the warning becomes a feature and whether a built-in style gives one node room.
- related: [134. A fact is the agent's and a coordinate is the engine's](../specs/decisions/134-a-fact-is-the-agent-s-and-a-coordinate-is-the-engine-s.md)

### [P2][ISSUE] A group cannot move up or down a layer in one command

- description:
  - Composing again is to cost as little as adding, and a whole part is to move in one step.
  - A group moves as one block within the layers it spans, and no command moves it to other layers.
  - Its members change layer by `node --move --layer`, one command for each layer the group spans.
  - No feature and no checkpoint names this.
- created: 2026-11-12
- status: OPEN
- found: checking the stance on composing again against the commands, 2026-11-12.
- next: the owner says whether it becomes a feature.
- related:
  - [Why does a diagram get worse as it grows?](../PHILOSOPHY.md#why-does-a-diagram-get-worse-as-it-grows)
  - [107. Every noun is changed by `--set`, `--move` and `--remove`](../specs/decisions/107-every-noun-is-changed-by-set-move-and-remove.md)

### [P2][DISCUSSION] Whether edges share a run only when every pair it implies is real

- description: A run that two edges share implies an edge between every start and end it joins, and some of those pairs are not real edges. The rule proposed is that edges share a run only when every pair it implies is real. Whether such false edges count as a hard number is open too.
- created: 2026-11-11
- status: HALT
- found: the rules for clean edges, 2026-11-07.
- evidence: [false-line.png](evidence/false-line.png)
- blocks: the task What clean edges leave open of CP3.2: Clean edges and labels.
- next: take it up when CP3.2: Clean edges and labels starts.

### [P2][DISCUSSION] Whether a person may drag on a canvas

- description:
  - A magical need the owner named on 2026-11-11: after the agent draws, a person adjusts the picture by simple drags on a canvas.
  - Today a person steers a diagram only by telling the agent, and loses the feel of holding it.
  - It conflicts with PHILOSOPHY "Who draws?" · PROPOSAL "A canvas where people drag nodes" · FEATURES *Not planned* "A board where people edit the diagram".
  - A drag that only states facts such as moving a node to another layer as `node --move` does might keep "Places are facts".
- created: 2026-11-11
- status: HALT
- found: the owner sorting the requirements before CP3.
- next: the owner says whether the stance on who draws changes, before any design.

### [P2][DISCUSSION] Whether an SVG a model tunes by the pixel fits the philosophy

- description:
  - An exported SVG with IDs and groups would let a model tune a picture by the pixel after `grafical` stops.
  - PHILOSOPHY says "Nobody places anything by the pixel", and only the owner can say how the two sit together.
  - On 2026-11-11 the owner named the same need a magical "custom mode": a picture that is nearly right gets its last details by the pixel, much later.
- created: 2026-11-11
- status: HALT
- found: the owner asking for an SVG a model can tune.
- blocks: the task An SVG a model can tune of CP9.5: Other outputs.
- next: take it up when CP9.5: Other outputs starts.

### [P2][DISCUSSION] How fast one operation must be once a write lays out the diagram twice

- description:
  - T2: Speed asks 50 ms an operation at 50 nodes, and one took up to 90.5 ms on 2026-11-11.
  - A write lays out the diagram as it was before to tell new warnings from old.
  - A command took a median of 253 to 277 ms against its 400 ms.
  - The slowest diagram of `pnpm bench speed` is fuzz seed 31 with 65 edges: one layout takes 39 ms, so its two take the 83 ms of an operation.
  - A CPU profile of that layout puts 79% of its time in `src/layout/gutter.ts`, where each label weighs its seats in a gutter.
  - A layout without text is no faster: 36.6 ms against 37.1 ms on that diagram.
- created: 2026-11-10
- updated: 2026-11-12
- status: HALT
- found: `pnpm bench speed` on the branch that built decision 108 against main: median 11.0 to 19.8 ms and worst 43.9 to 87.3 ms.
- next: take it up when CP6.1: Speed starts, with options such as a target that counts both layouts or laying out the old diagram only when a warning could change.
- related: [T2: Speed](GOALS.md#t2-speed)
