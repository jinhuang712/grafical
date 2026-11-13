# TODO

## ongoing

### [P2][DISCUSSION] Whether `compact` sets no margin on a node

- description:
  - `compact` sets every margin to 24 px, and a node's margins are 0 unless set, so `compact` marked on a node gives it more room.
  - One way: `compact` sets no margin on a node.
  - The other: a margin means on a node what it means on every object, and the issue is settled another way.
- created: 2026-11-12
- updated: 2026-11-13
- status: OPEN
- found: reading what the built-in styles set, 2026-11-12.
- blocks: I2: `compact` gives a node more room.
- related: [111. An attribute means the same on every object it fits](../specs/decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)

### [P2][DISCUSSION] Which way the rules for a commit are checked

- description: No check in the repository holds the form of a commit, and three ways hold up:
  - A check in the repository for the form · the length · attribution · the address, which the private hook calls.
  - The same check, with the private hooks read and changed by an agent.
  - The rules in the handbook alone.
- created: 2026-11-12
- updated: 2026-11-13
- status: OPEN
- found: asking whether the private hooks should move into the repository, 2026-11-12.
- blocks: I54: A check for the rules of a commit.
- related: [CONTRIBUTING.md](../CONTRIBUTING.md#commit-messages)

### [P2][DISCUSSION] Which of the router's repeated tries go

- description:
  - The owner judged on 2026-11-12 that code which tries again until nothing is left to mend is over-designed, and removed the guideline that capped it.
  - Two loops of the router are such code: one places the ports again after a side exit misses its port, and one sends an edge back below its layer.
  - Three ways to take them out were measured, and the issue holds the numbers.
  - Dropping the check alone adds needless bends, which the decision on who is punished says the engine must avoid.
  - The way above a layer is a guess, so the check goes cleanly only when the guess goes too.
- created: 2026-11-12
- status: HALT
- found: the owner removing the guideline on capped searches, 2026-11-12.
- blocks: I23: Fewer repeated tries in the router.
- next: take it up when CP5.5: Clean up starts, with pictures of each way before and after.
- related: [032. Who chose is punished](../specs/decisions/032-who-chose-is-punished.md)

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
- related: [T1: Speed](GOALS.md#t1-speed)

### [P2][DISCUSSION] Whether edges share a run only when every pair it implies is real

- description: A run that two edges share implies an edge between every start and end it joins, and some of those pairs are not real edges. The rule proposed is that edges share a run only when every pair it implies is real. Whether such false edges count as a hard number is open too.
- created: 2026-11-11
- status: HALT
- found: the rules for clean edges, 2026-11-07.
- evidence: [false-line.png](evidence/false-line.png)
- blocks: I7: What clean edges leave open.
- next: take it up when CP5.2: Clean edges and labels starts.

### [P2][IDEA] A person adjusts a picture by drags that state facts

- description:
  - A magical need the owner named on 2026-11-11: after the agent draws, a person adjusts the picture by simple drags on a canvas.
  - Today a person steers a diagram only by telling the agent, and loses the feel of holding it.
  - PHILOSOPHY "Who draws?" · PROPOSAL "A canvas where people drag nodes" · FEATURES *Not planned* "A board where people edit the diagram" all rule it out.
  - The owner held on 2026-11-12 that the philosophy stays and nothing is built now, and kept the need as an idea.
  - A drag that only states facts such as moving a node to another layer as `node --move` does might keep "Places are facts", and nobody has tried one.
- created: 2026-11-11
- updated: 2026-11-12
- found: the owner sorting the requirements before CP5: Layout.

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
  - T1: Speed asks 50 ms an operation at 50 nodes, and one took up to 90.5 ms on 2026-11-11.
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
- related: [T1: Speed](GOALS.md#t1-speed)
