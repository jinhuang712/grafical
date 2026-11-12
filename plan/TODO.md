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

### [P2][ISSUE] A note's card may lie on a bar

- description:
  - A card lies wholly inside or wholly outside each group, lane and band, and a bar counts as a band there, so a card wholly inside a bar is clear.
  - The decision on bars says a bar is one thing across the picture, as a node is, and since 2026-11-12 no label lies on one.
  - With a row gap of 32 px and no room beside or above its node, the card of a note on a node above a bar is drawn inside the bar.
  - Neither the write nor `check` says so.
  - Over fuzz seeds 1 to 700 no card met a bar, among 264 cards and 39 diagrams with a bar and a card.
- created: 2026-11-12
- status: OPEN
- found: checking a note after the label on a bar was fixed, 2026-11-12.
- evidence: [note-on-bar.png](evidence/note-on-bar.png): three nodes over three nodes over a bar, an edge down each column and one from the last node to the bar, a style with `--row-gap 32` on the diagram, and a note on the first node above the bar.
- next: the owner says whether a card keeps off a bar as a label does, since that changes pictures.
- related:
  - [038. A layer with no node as one bar](../specs/decisions/038-a-layer-with-no-node-as-one-bar.md)
  - [030. Notes as callouts or footnotes](../specs/decisions/030-notes-as-callouts-or-footnotes.md)

### [P2][ISSUE] A diagram cannot be without a title

- description:
  - The owner said on 2026-11-12 that a diagram's title is to be optional.
  - Today a file's `<diagram>` block must hold a `title`, and `diagram --set` makes a file only with `--title`.
  - The layout seats the title at the top and the legend beside it, and the SVG takes its name from it.
  - What stands at the top with no title, where the legend sits then and which command makes the file are not designed.
- created: 2026-11-12
- status: OPEN
- found: the owner reading how the diagram's attributes are declared, 2026-11-12.
- next: it comes as the task A diagram with no title of CP6.1: Looks, and its design goes to the owner with its options.
- related: [139. An attribute is declared once, and its order is its block's](../specs/decisions/139-an-attribute-is-declared-once-and-its-order-is-its-block-s.md)

### [P2][ISSUE] The name `format` does not say that it is the file form's version

- description:
  - A file's first line of its `<diagram>` block is `format: 1`, the version of the file's form, which lets a `grafical` refuse a file written by a newer one.
  - The owner could not tell from the name what it is, on 2026-11-12.
  - The model holds the same number as `grafical`, a second name for one thing.
- created: 2026-11-12
- status: OPEN
- found: the owner reading how the diagram's attributes are declared, 2026-11-12.
- next: the owner picks the name, such as `format-version`, in CP7.3: A tuned file form, where the owner put it on 2026-11-12.
- related: [069. One name for each thing, and a name says what it is](../specs/decisions/069-one-name-for-each-thing-and-a-name-says-what-it-is.md)

### [P2][ISSUE] A mark names its colors `--bg` and `--fg` where every other object says `--fill` and `--color`

- description:
  - `mark --set` takes `--bg` · `--fg` · `--border` for a text mark's plate, text and outline.
  - A node, a group, a lane, a label, a text and a type take `--fill` · `--color` · `--border` for the same three.
  - One name for each thing asks for one word, and an attribute is to mean the same on every object it fits.
  - The planned change to a mark renames its shapes only.
- created: 2026-11-12
- status: OPEN
- found: reading the command reference against the program, 2026-11-12.
- next: the owner says whether a mark takes `--fill` and `--color` before the first release fixes the names.
- related:
  - [069. One name for each thing, and a name says what it is](../specs/decisions/069-one-name-for-each-thing-and-a-name-says-what-it-is.md)
  - [111. An attribute means the same on every object it fits](../specs/decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)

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

### [P2][DISCUSSION] Which of the router's repeated tries go

- description:
  - The owner judged on 2026-11-12 that code which tries again until nothing is left to mend is over-designed, and removed the guideline that capped it.
  - Two loops of the router are such code: one places the ports again after a side exit misses its port, and one sends an edge back below its layer.
  - Three ways to take them out were measured, and the task holds the numbers.
  - Dropping the check alone adds needless bends, which the decision on who is punished says the engine must avoid.
  - The way above a layer is a guess, so the check goes cleanly only when the guess goes too.
- created: 2026-11-12
- status: HALT
- found: the owner removing the guideline on capped searches, 2026-11-12.
- blocks: the task Fewer repeated tries in the router of CP5.5: Clean up.
- next: take it up when CP5.5: Clean up starts, with pictures of each way before and after.
- related: [032. Who chose is punished](../specs/decisions/032-who-chose-is-punished.md)

### [P2][TASK] The proposal shows no picture

- description:
  - The proposal is read outside the project too, and a case for a tool that draws shows no picture.
  - A comment in the proposal marks the place: after the paragraph on the two sides the usual tools sit on.
  - One pair was looked at on 2026-11-12: the facts of the fixture dispatch drawn by Mermaid and by `grafical`.
  - That pair was made in a review: the `grafical` picture uses a stylesheet of its own, and no agent of a round composed it.
  - A drawing by hand of the same facts looks tidy at a glance, so it does not show that a strong model draws badly.
- created: 2026-11-12
- status: HALT
- found: the owner asking whether the proposal holds as a pitch, 2026-11-12.
- next: the owner picks the pictures, and they go in with what each one is.

### [P2][DISCUSSION] Whether three goals still measure what the stances want

- description:
  - M3: Better every round rests on the rating of 25, which reached 24 and no longer tells pictures apart.
  - T1: Operation errors caps refused operations at 5%, while the stance has an agent learn from refusals.
  - That goal holds a second half that is not measured: each refusal recovered within 1 retry.
  - B2: Scale asks for a picture of 50 nodes, and Haiku merged that brief into 15 to 19 nodes with a clarity of 5, 5 and 4.
  - The stance holds that choosing what to show is the work, so the goal counts as not shown what the stance wants.
  - What was proposed for the three in turn: pictures of two rounds side by side · the share of refusals mended in one step · a fixed file of 50 nodes.
- created: 2026-11-12
- status: OPEN
- found: going through the goals against the stances of 2026-11-12.
- next: the owner says which of the three change.
- related:
  - [M3: Better every round](GOALS.md#m3-better-every-round)
  - [T1: Operation errors](GOALS.md#t1-operation-errors)
  - [B2: Scale](GOALS.md#b2-scale)

### [P2][DISCUSSION] Whether symmetry and even space fit the stance on taste

- description: The goal A picture reads at a glance asks the owner to read symmetry and even space from a picture. PHILOSOPHY holds that no score settles a picture for everyone and that `grafical` does not supply the taste. Whether a small model can see these faults is not measured.
- created: 2026-11-11
- status: HALT
- found: writing the sixteen points of a good picture, 2026-11-07 to 2026-11-09.
- blocks: the task Taste and the sixteen points of CP8.4: The MVP bar.
- related: [098. A picture is judged by how it reads](../specs/decisions/098-a-picture-is-judged-by-how-it-reads.md)
- next: take it up when CP8.4: The MVP bar starts.

### [P2][DISCUSSION] Whether three kinds of diagram stay out now that any kind is in

- description:
  - The stance takes any kind of diagram that shows structure or workings, and the proposal follows it since 2026-11-12.
  - FEATURES rules three kinds out as not architecture diagrams: Gantt charts · mind maps · overlapping sets.
  - That reason no longer holds, and whether each kind shows structure or workings is not settled.
  - FEATURES also rules out ports and end labels as of little gain for architecture diagrams.
  - A planned kind, the entity-relationship diagram, writes a count at each end of an edge by convention.
- created: 2026-11-12
- status: OPEN
- found: writing the stances on what a diagram is and on what makes `grafical` good, 2026-11-12.
- next: the owner says which of the three stay out and why.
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
- next: the owner says which of the two the package takes when CP9.1: The npm package starts.
- related: [T2: Speed](GOALS.md#t2-speed)

### [P2][IDEA] An attribute of an object is declared once

- description:
  - A new sort of object takes about six files of its own and a line in about ten lists, as the decision on one file for each sort of object counts.
  - One attribute is written out in many of them: the alignment of a label stands in 19 files of `src/`.
  - `OWN_KEYS` in `src/model/objects/style.ts` declares an object's looks once, and six helpers read the schema · the file form · an operation's fields from it.
  - Since 2026-11-12 `src/model/attribute.ts` does the same for any attribute, and a style and the diagram are declared in such a table, each attribute once.
    - The type · the schema · the file form · an operation's fields come from the table.
    - A style's outputs are the same bytes as before.
    - The diagram's come in the order of its block wherever they are told, where its schema, its copy from a file and its operation each had an order of its own.
    - Its format and its title head the block and are still written out.
  - What a command does · the difference as commands · a flag's help · `show` still write each attribute out.
    - They differ by attribute: a difference resets `lines` with `square`, `sizing` with `auto` and the legend's run with `-`.
  - The same table would also give the tables of CLI.md and of the file's spec.
  - Thirteen of the fifteen files of `src/model/objects/` are still to follow.
- created: 2026-11-12
- updated: 2026-11-12
- found: a review of the code, 2026-11-11 to 2026-11-12.
- next:
  - The other sorts follow one by one: first the table with every output the same, then one order and one word for a default, which the owner sees as a list.
  - The help's list of flags and the line of `show` follow the block's order too, as the owner said on 2026-11-12, once the table gives them.
- related:
  - [139. An attribute is declared once, and its order is its block's](../specs/decisions/139-an-attribute-is-declared-once-and-its-order-is-its-block-s.md)
  - [133. One file for each sort of object in every part of the code](../specs/decisions/133-one-file-for-each-sort-of-object-in-every-part-of-the-code.md)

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
  - A warning that names the node is planned since 2026-11-12, and a guide that teaches it is not agreed.
  - The stance on how an agent learns ranks them: what the tool says and lets the agent inspect comes before a guide.
  - Room stays in pixels, and no built-in style gives one node room.
  - `compact` and `airy` are made for a whole diagram: marked on one node each adds room on every side, 24 px for `compact` too.
- created: 2026-11-12
- status: OPEN
- found: the owner settling where the engine's work ends, 2026-11-12.
- next: the owner says whether a built-in style gives one node room.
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
- blocks: the task What clean edges leave open of CP5.2: Clean edges and labels.
- next: take it up when CP5.2: Clean edges and labels starts.

### [P2][DISCUSSION] Whether a person may drag on a canvas

- description:
  - A magical need the owner named on 2026-11-11: after the agent draws, a person adjusts the picture by simple drags on a canvas.
  - Today a person steers a diagram only by telling the agent, and loses the feel of holding it.
  - It conflicts with PHILOSOPHY "Who draws?" · PROPOSAL "A canvas where people drag nodes" · FEATURES *Not planned* "A board where people edit the diagram".
  - A drag that only states facts such as moving a node to another layer as `node --move` does might keep "Places are facts".
- created: 2026-11-11
- status: HALT
- found: the owner sorting the requirements before CP5: Layout.
- next: the owner says whether the stance on who draws changes, before any design.

### [P2][DISCUSSION] Whether an SVG a model tunes by the pixel fits the philosophy

- description:
  - An exported SVG with IDs and groups would let a model tune a picture by the pixel after `grafical` stops.
  - PHILOSOPHY says "Nobody places anything by the pixel", and only the owner can say how the two sit together.
  - On 2026-11-11 the owner named the same need a magical "custom mode": a picture that is nearly right gets its last details by the pixel, much later.
- created: 2026-11-11
- status: HALT
- found: the owner asking for an SVG a model can tune.
- blocks: the task An SVG a model can tune of CP10.5: Other outputs.
- next: take it up when CP10.5: Other outputs starts.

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
- next: take it up when CP7.1: Speed starts, with options such as a target that counts both layouts or laying out the old diagram only when a warning could change.
- related: [T2: Speed](GOALS.md#t2-speed)
