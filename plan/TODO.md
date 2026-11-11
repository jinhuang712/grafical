# TODO

## ongoing

### [P2][ISSUE] An edge meets a bar off the line of its other end

- description: Decision 038 says each edge meets a bar straight past its other end, and two edges in the fixture order-bus do not. With the consumers in the order Mailer · Analytics · Ledger, the edge from Payments meets the lower bar 32 px right of its port. The edge from the upper bar leaves it 48 px right of its port on Analytics. The two jog in the gutter between the bars and cross, where two straight edges would not. The order Mailer · Ledger · Analytics draws every edge straight.
- created: 2026-11-11
- status: OPEN
- found: trying stacked bars for CP2.6: Regions, 2026-11-11.
- evidence: [bar-end-off-line.png](evidence/bar-end-off-line.png), drawn from the fixture order-bus after `node --move mail,stats,ledger --first`.
- next: the owner says whether the router keeps the decision here or the decision changes.
- related: [038. A layer with no node as one bar](../specs/decisions/038-a-layer-with-no-node-as-one-bar.md)

### [P2][ISSUE] A refusal about a text calls it a node

- description: A text placed between the members of a group is refused as `group-split`, whose sentence says "a node" and whose detail lists the text under `node:`. A text is no node, so the refusal should name it as a text.
- created: 2026-11-11
- status: OPEN
- found: building texts for CP2.8: Texts, 2026-11-11.
- next: give `group-split` a text variant, as `duplicate-id` and `placed-elsewhere` have.
- related: [131. A text is the picture's own words, and a note is words about one object](../specs/decisions/131-a-text-is-the-picture-s-own-words-and-a-note-is-words-about-one-object.md)

### [P2][DISCUSSION] Whether symmetry and even space fit the stance on taste

- description: The goal A picture reads at a glance asks the owner to read symmetry and even space from a picture. PHILOSOPHY holds that no score settles a picture for everyone and that grafical does not supply the taste. Whether a small model can see these faults is not measured.
- created: 2026-11-11
- status: HALT
- found: writing the sixteen points of a good picture, 2026-11-07 to 2026-11-09.
- blocks: the task Taste and the sixteen points of CP4.4: The MVP bar.
- related: [098. A picture is judged by how it reads](../specs/decisions/098-a-picture-is-judged-by-how-it-reads.md)
- next: take it up when CP4.4: The MVP bar starts.

### [P2][DISCUSSION] Whether edges share a run only when every pair it implies is real

- description: A run that two edges share implies an edge between every start and end it joins, and some of those pairs are not real edges. The rule proposed is that edges share a run only when every pair it implies is real. Whether such false edges count as a hard number is open too.
- created: 2026-11-11
- status: HALT
- found: the rules for clean edges, 2026-11-07.
- evidence: [false-line.png](evidence/false-line.png)
- blocks: the task What clean edges leave open of CP3.6: Clean edges and labels.
- next: take it up when CP3.6: Clean edges and labels starts.

### [P2][DISCUSSION] Whether a person may drag on a canvas

- description: A magical need the owner named on 2026-11-11: after the agent draws, a person adjusts the picture by simple drags on a canvas. Today a person steers a diagram only by telling the agent, and loses the feel of holding it. It conflicts with PHILOSOPHY "Who draws?" · PROPOSAL "A canvas where people drag nodes" · FEATURES *Not planned* "A board where people edit the diagram". A drag that only states facts, such as moving a node to another layer as `node --move` does, might keep "Places are facts".
- created: 2026-11-11
- status: HALT
- found: the owner sorting the requirements before CP3.
- next: the owner says whether the stance on who draws changes, before any design.

### [P2][DISCUSSION] Whether an SVG a model tunes by the pixel fits the philosophy

- description: An exported SVG with IDs and groups would let a model tune a picture by the pixel after grafical stops. PHILOSOPHY says "Nobody places anything by the pixel", and only the owner can say how the two sit together. On 2026-11-11 the owner named the same need a magical "custom mode": a picture that is nearly right gets its last details by the pixel, much later.
- created: 2026-11-11
- status: HALT
- found: the owner asking for an SVG a model can tune.
- blocks: the task An SVG a model can tune of CP6.6: Other outputs.
- next: take it up when CP6.6: Other outputs starts.

### [P2][DISCUSSION] How fast one operation must be once a write lays out the diagram twice

- description: T2: Speed asks 50 ms an operation at 50 nodes, and one now takes up to 87.3 ms, since a write lays out the diagram as it was before to tell new warnings from old. A command takes 206 to 211 ms against its 400 ms.
- created: 2026-11-10
- status: HALT
- found: `pnpm bench speed` on the branch that built decision 108, against main: median 11.0 to 19.8 ms, worst 43.9 to 87.3 ms.
- next: the owner takes it up later, with options such as a target that counts both layouts or laying out the old diagram only when a warning could change.
- related: T2: Speed
