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

### [P2][ISSUE] No edge moves apart for its label, and the decision says it does

- description:
  - The decision on labels that sit on their edges says a label wraps first and the edges then move apart for it, and it rejects keeping the refusal.
  - The spec of text placement says a label moves no edge, and a label with no clear seat still refuses the write as `label-blocked`.
  - Over 2,000 fuzz seeds the refusal fell from 50 to 0 once labels sat on their edges, so the gap shows only in crowded gutters.
- created: 2026-11-12
- status: OPEN
- found: cleaning up the decisions, 2026-11-12.
- next: the owner says whether the edges are to move apart or the decision drops that step.
- related:
  - [066. An edge's label sits on its edge](../specs/decisions/066-an-edge-s-label-sits-on-its-edge.md)
  - [061. A label moves no node and no edge](../specs/decisions/061-a-label-moves-no-node-and-no-edge.md)

### [P2][DISCUSSION] Whether symmetry and even space fit the stance on taste

- description: The goal A picture reads at a glance asks the owner to read symmetry and even space from a picture. PHILOSOPHY holds that no score settles a picture for everyone and that grafical does not supply the taste. Whether a small model can see these faults is not measured.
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
- found: the owner naming what grafical is for, 2026-11-12.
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
- found: writing the stances on what a diagram is and on what makes grafical good, 2026-11-12.
- next: the owner says which of the four change.
- related:
  - [135. grafical draws structure and workings and never a likeness](../specs/decisions/135-grafical-draws-structure-and-workings-and-never-a-likeness.md)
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
- created: 2026-11-12
- found: checking how long a command takes to start, with the median of nine runs on one Mac, 2026-11-12.
- next: the owner says which of the two the package takes when CP8.1: The npm package starts.
- related: [T2: Speed](GOALS.md#t2-speed)

### [P2][DISCUSSION] How an agent comes to give a busy node its room

- description:
  - A busy node gets its room from the agent, and no saved first draft shows an agent giving it.
  - No warning names a busy node, and room is set as a number of pixels.
  - Three ways were named and none is agreed as a feature: a warning that names the node · a word for room in place of pixels · a guide that teaches it.
  - The stance on how an agent learns ranks them: what the tool says and lets the agent inspect comes before a guide.
  - Two guidelines pull against room in pixels: a node's size may never be in pixels, and a common change comes ready-made so that the agent makes up no value.
- created: 2026-11-12
- status: OPEN
- found: the owner settling where the engine's work ends, 2026-11-12.
- next: the owner says whether the warning and the word become features.
- related: [134. A fact is the agent's and a coordinate is the engine's](../specs/decisions/134-a-fact-is-the-agent-s-and-a-coordinate-is-the-engine-s.md)

### [P2][DISCUSSION] Whether a label's fraction is a fact or an exception to places as facts

- description:
  - A guideline is never traded, and the decision on a region's label calls its fraction a position and an exception to places as facts.
  - Two other fractions count as facts already: a node off its cell and the point where an edge turns, each one of 0.25 · 0.5 · 0.75.
  - A label's fraction takes any number from 0 to 1, so it is the one place stated on a continuous scale.
  - Two lines could be drawn: a place is a fact when it is stated against something the diagram names, or only when it takes one of a few values.
- created: 2026-11-12
- status: OPEN
- found: going through the guidelines of DESIGNS against their decisions, 2026-11-12.
- next: the owner says where the line runs, and the guideline or the decision then changes its words.
- related:
  - [Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)
  - [084. A region's label sits at a fraction of a side](../specs/decisions/084-a-region-s-label-sits-at-a-fraction-of-a-side.md)

### [P2][DISCUSSION] Whether two stances need a guideline of their own

- description:
  - A new design is checked against the guidelines, and two stances that rule on new designs have none.
  - Few kinds of mark, each made well: nothing asks of a new shape or mark whether a picture needs one more kind.
  - Composing again costs as little as adding: nothing asks of a new object whether a whole part of it moves in one step.
  - Three stances have no guideline and need none now: what a diagram is · who draws · what a better picture may cost.
- created: 2026-11-12
- status: OPEN
- found: going through the guidelines of DESIGNS against the stances, 2026-11-12.
- next: the owner says whether either becomes a guideline.
- related:
  - [Is grafical a new way to draw?](../PHILOSOPHY.md#is-grafical-a-new-way-to-draw)
  - [Why does a diagram get worse as it grows?](../PHILOSOPHY.md#why-does-a-diagram-get-worse-as-it-grows)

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
  - An exported SVG with IDs and groups would let a model tune a picture by the pixel after grafical stops.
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
- created: 2026-11-10
- updated: 2026-11-11
- status: HALT
- found: `pnpm bench speed` on the branch that built decision 108 against main: median 11.0 to 19.8 ms and worst 43.9 to 87.3 ms.
- next: take it up when CP6.1: Speed starts, with options such as a target that counts both layouts or laying out the old diagram only when a warning could change.
- related: [T2: Speed](GOALS.md#t2-speed)
