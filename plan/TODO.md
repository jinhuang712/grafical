# TODO

## ongoing

### [P1][DISCUSSION] How a group takes a dashed frame

- description: A group may be drawn with a dashed frame, as a C4 system boundary is. A dash follows the type, and a group has no type of its own.
- created: 2026-11-11
- found: scoping CP2 with the owner, 2026-11-11.
- blocks: the task Dashed group frames of CP2.6: Regions.
- related: [11. Looks are free, while shape and dash follow the type](../DESIGNS.md#11-looks-are-free-while-shape-and-dash-follow-the-type)

### [P2][DISCUSSION] Whether an edge that meets a corner mark is refused or routed clear

- description: A corner mark sits centred on its node's corner, and nothing checks it against the edges that leave the node near it. Either an edge that meets the mark refuses the write, or the router keeps edges clear of it.
- created: 2026-11-11
- found: closing CP2.5: Nodes, 2026-11-11.
- blocks: the task Corner marks checked of CP3.6: Clean edges and labels.

### [P2][DISCUSSION] Whether symmetry and even space fit the stance on taste

- description: The goal A picture reads at a glance asks the owner to read symmetry and even space from a picture. PHILOSOPHY holds that no score settles a picture for everyone and that grafical does not supply the taste. Whether a small model can see these faults is not measured.
- created: 2026-11-11
- found: writing the sixteen points of a good picture, 2026-11-07 to 2026-11-09.
- blocks: the task Taste and the sixteen points of CP4.4: The MVP bar.
- related: [098. A picture is judged by how it reads](../specs/decisions/098-a-picture-is-judged-by-how-it-reads.md)

### [P2][DISCUSSION] Whether a warning says what looks wrong

- description: DESIGNS "8. Answers are data a script can read" says grafical never says what looks wrong, and PHILOSOPHY says it never judges the diagram. DESIGNS "6. Every write is checked, and each defect has an owner" names what the picture draws poorly a warning, such as `crowded-label`.
- created: 2026-11-11
- found: cleaning the core documents, 2026-11-11.
- next: the owner says whether a warning is a fact or a judgement, and the documents follow.

### [P2][DISCUSSION] Whether a new fact must measurably help before it stays

- description: The proposal's risk of a growing vocabulary says each new fact stays only if it measurably helps. CP3.7: Steering proven keeps three facts that no picture has shown to help, and CP2 adds dashed frames, stacked bars and notes anywhere with no model run.
- created: 2026-11-11
- found: cleaning the core documents, 2026-11-11.
- next: the owner says whether the proposal or the practice changes.

### [P2][ISSUE] The test of the help's examples missed an example in an old form

- description: The help page of `group --copy` showed `grafical group copy ha.grafical zone-a zone-b`, a form that no longer exists, and the test that holds every example to name its file first did not catch it. The example now reads `grafical -f ha.grafical group --copy zone-a zone-b`.
- created: 2026-11-11
- updated: 2026-11-11
- found: building `lane --move`, 2026-11-11.
- next: find why the test missed the example.

### [P2][DISCUSSION] Whether the hand drawings of the worst four cases become their targets

- description: Hand drawings of four routing cases such as `ladder` show each with no crossing, reached by placement alone. Whether they become the target pictures of the routing cases is not decided.
- created: 2026-11-11
- found: the routing cases, 2026-11-07.
- evidence: [worst-four-cases.png](evidence/worst-four-cases.png)
- blocks: the task What a move needs of CP3.4: Rearranging in one command.

### [P2][DISCUSSION] Whether edges share a run only when every pair it implies is real

- description: A run that two edges share implies an edge between every start and end it joins, and some of those pairs are not real edges. The rule proposed is that edges share a run only when every pair it implies is real. Whether such false edges count as a hard number is open too.
- created: 2026-11-11
- found: the rules for clean edges, 2026-11-07.
- evidence: [false-line.png](evidence/false-line.png)
- blocks: the task What clean edges leave open of CP3.6: Clean edges and labels.

### [P2][DISCUSSION] The least end run of a main edge

- description: Every end run is at least 16 px, and 24 px at ease. A main edge may need more, and 20 px was proposed.
- created: 2026-11-11
- found: the rules for clean edges, 2026-11-07.
- evidence: [end-runs.png](evidence/end-runs.png)
- blocks: the task What clean edges leave open of CP3.6: Clean edges and labels.

### [P2][DISCUSSION] Whether an SVG a model tunes by the pixel fits the philosophy

- description: An exported SVG with IDs and groups would let a model tune a picture by the pixel after grafical stops. PHILOSOPHY says "Nobody places anything by the pixel", and only the owner can say how the two sit together.
- created: 2026-11-11
- found: the owner asking for an SVG a model can tune.
- blocks: the task An SVG a model can tune of CP6.7: Other outputs.

### [P2][ISSUE] The citation test misses a citation split across two lines

- description: `test/docs/citations.test.ts` checks only a citation that sits on one line, so a decision title cited across a line break in code is never checked.
- created: 2026-11-11
- found: building `lane --move`, where `src/model/apply.ts` cites a decision across a line break, 2026-11-11.
- next: join a comment's lines before matching.

### [P2][ISSUE] A lane whose only layer is empty refuses its own label

- description: `lane --set ops --label Ops`, then `layer --set a1 --lane ops` on a new layer, is refused as `overflow` with `found: Ops`. The same lane takes its layers once they hold a node, and making the lane before its layers is the natural order.
- created: 2026-11-11
- found: trying every region's moves through the command line, 2026-11-11.
- next: find why an empty layer leaves a lane's label no room.

### [P2][ISSUE] `show` prints the styles of no node, edge, group or lane

- description: `show` prints `[style …]` on the diagram, its layers and its columns, and on no node, edge, group or lane, so an agent that reads the whole diagram cannot see which nodes mark `emphasis`. `show <id>` lists them.
- created: 2026-11-11
- found: making emphasis a style, 2026-11-11.
- next: print the styles of every object that marks one.

### [P2][DISCUSSION] Whether `show` gives each value's source

- description: Decision 089 and the file spec say `show` gives each value's source, and the code never did. `show <id>` lists the object's own values and the styles it marks.
- created: 2026-11-10
- found: building the attributes set on the object, 2026-11-10.
- next: the owner chooses between dropping the claim and building it.

### [P2][DISCUSSION] A step's badge keeps its edge type's color

- description: An edge with a color of its own, set on it or through a style, draws its line and arrowhead in that color, and its step badge in its type's.
- created: 2026-11-10
- found: building the attributes set on the object, 2026-11-10.
- next: the owner says whether a badge is part of the edge's ink.

### [P2][ISSUE] A negative number after a flag is refused as an empty value

- description: `node --set y --border-width -1` is refused as `empty-value`, whose description says the field is empty. The parser reads `-1` as an option, so the refusal says nothing about the number.
- created: 2026-11-11
- found: trying border widths of 0 and -1, 2026-11-11.
- next: refuse a negative number for what it is, with the range the flag takes.

### [P2][ISSUE] A style on a label that is not an edge's is dropped when read

- description: A `style:` in a `<label>` block whose owner is not an edge is dropped when the file is read, where DESIGNS "10. What grafical cannot fully read, it refuses" asks for a refusal.
- created: 2026-11-10
- found: building the attributes set on the object, 2026-11-10.
- next: refuse it as an unknown field, as a look on such a label already is.

### [P2][DISCUSSION] How fast one operation must be once a write lays out the diagram twice

- description: T2: Speed asks 50 ms an operation at 50 nodes, and one now takes up to 87.3 ms, since a write lays out the diagram as it was before to tell new warnings from old. A command takes 206 to 211 ms against its 400 ms.
- created: 2026-11-10
- status: HALT
- found: `pnpm bench speed` on the branch that built decision 108, against main: median 11.0 to 19.8 ms, worst 43.9 to 87.3 ms.
- next: the owner takes it up later, with options such as a target that counts both layouts or laying out the old diagram only when a warning could change.
- related: T2: Speed

### [P2][ISSUE] The entry help's descriptions do not start at one column

- description: `grafical --help` prints the description of `show` · `diff` · `check` · `render` · `view` right after the name, and every other command's at one column further right. All of them should start at one column.
- created: 2026-11-10
- status: OPEN
- found: reading `grafical --help` while checking CLI.md, on main too.
- updated: 2026-11-10
- next: find where the commands with no verb get their padding.
