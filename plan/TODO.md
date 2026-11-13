# TODO

## ongoing

### [P2][DISCUSSION] How the evaluation fits together as one design

- description: The owner asked on 2026-11-13 to design the evaluation as a whole in four steps, since it was being settled piece by piece.
  - Step 1, settled on 2026-11-13: the evaluation answers five questions.
    - Is `grafical` good enough: its floor · its ceiling · its red line, asked at each big checkpoint.
    - Did a change make the pictures better or worse, asked at each change.
    - What do agents lack, asked at each round.
    - What does a picture cost in money and time, asked at each round.
    - How does one picture do on each point of the rubric, asked only when wanted since each answer costs money.
  - Step 2, settled on 2026-11-13: who answers each question.
    - Good enough: the owner answers the question written before the round on its blind pages, with reasons from the points of the rubric that bear on it.
      - Machines check the mechanical defects first.
      - A model may rank the pictures first and fill the whole rubric.
    - Better or worse: machines stop any count or defect that gets worse, and the owner decides whether the pictures got better.
      - A model screens the pairs of before and after of a frozen set first, and the owner looks at the pairs it is unsure of.
    - What agents lack: the agents' reflections, tagged by a model and counted by a script.
      - The owner checks a sample of the tags.
    - What a picture costs: the numbers a script records.
    - The rubric of one picture: a model when asked, and the owner checks a sample.
      - Its score passes no picture, since the owner decides how good a picture is.
  - Step 3, open: the material each question uses, such as briefs · reference pictures · a frozen set · fixtures · fuzz seeds.
  - Step 4, open: one pipeline from the steps before, with the issues of evaluation planned again around it.
  - What the design may plan again: 29 issues of evaluation in seven sub-checkpoints.
    - CP3.1: The default look
    - CP4.1: A check before stopping
    - CP4.2: Command use
    - CP8.2: Errors and cost
    - CP8.3: Copying a picture
    - CP8.4: The MVP bar
    - CP8.5: Every kind of diagram
  - No agent has run since the command line was rebuilt on 2026-11-10: the last runs are of 2026-11-06, and the last full round of 2026-10-18.
  - The talks on how the model's screening works and on which measure states each fault are parts of it.
  - The review's suggestions still open on evaluation, tests and CI:
    - CI renders the fixtures before and after, side by side.
    - A gate on speed in CI.
    - One or two agent runs of each round kept as replay tests.
    - A frozen set of 30 to 50 diagrams that every change draws again.
    - Refusals counted apart as friction and as protection.
    - `pnpm bench diff` prints a paragraph to paste into a commit.
    - The best picture of the last round among the blind pictures, as a ruler.
    - A fine picture written as statements drawn from the reference pictures once they are chosen, proposed to drop since O2: A picture reads at a glance already gives each point a good example.
- created: 2026-11-13
- updated: 2026-11-13
- status: OPEN
- found: the owner, talking through the review's suggestions on evaluation, 2026-11-13.
- next: step 3, the material each question uses.

### [P2][DISCUSSION] How the model's screening works

- description: The owner agreed on 2026-11-13 to a pipeline in which a model judges pictures by the rubric, and how it judges is not settled.
  - Pairs or scores: the review of 2026-11-12 proposed that the model picks the better of two pictures as the owner does and gives no score.
  - Calibration: the review proposed measuring its agreement with the owner once about 100 of the owner's pairs exist.
  - Its weight: whether the model only screens a round for the owner or may pass a picture, while GOALS says the owner's verdict passes or fails every goal on quality.
  - Each point or the whole: whether it judges a pair on each point of the rubric or once.
- created: 2026-11-13
- status: OPEN
- found: the owner, talking through a vision model as a first screen, 2026-11-13.
- blocks: I71: A model judges pairs by the rubric · I72: The model's agreement with the owner.

### [P1][DISCUSSION] Which crossings the counts count

- description: The code counts crossings in three places and two ways, and the two give different numbers.
  - `crossingsOf` in `src/layout/index.ts` counts the points where edges cross, and the counts an agent reads use it.
  - `routeStats` in `src/layout/stats.ts` counts points too, for the layout and the tests.
  - `countCrossings` in `src/check/taste.ts` counts the pairs of edges that cross, and only `pnpm bench` and the tests use it, so M3: Routing cases is counted by pairs.
  - Bends are counted in three more places, one of them in `bench/diff-measure.ts`.
  - The fixture grocer has 174 crossings counted by points and 166 by pairs, on 2026-11-13.
  - Proposed: one way only, by points as an agent reads them, with the bench following and the old values of M3: Routing cases marked as counted by pairs.
  - Proposed issue: one way to count crossings and bends, in CP4.3: Clean up beside I6: One function for each sort of fact of the drawing.
- created: 2026-11-13
- status: OPEN
- found: looking into the names of the layout's files, 2026-11-13.

### [P1][DISCUSSION] Whether the layout's files are split and renamed

- description: The names of the files of `src/layout/` do not say what each holds.
  - `compose.ts` holds about twenty helpers with nothing in common in 444 lines and no opening comment.
  - `side.ts` lays out edges between neighbours of one layer, and `route/sides.ts` picks the side an edge leaves or enters by.
  - `placeAcross` in `place.ts` and the stage `compute/across.ts` share a name and do different work.
  - Five comments still name `grid.ts`, which is `grid/index.ts` now, and three files have no opening comment.
  - `src/check/taste.ts` keeps its name only because `pnpm bench diff` loads it by its path from older engines.
  - Proposed issue: the files split by what they do and named after it, with `pnpm bench diff` trying the new path first and the old one after, in CP5.5: Clean up beside I64: The column grid's builder in parts.
- created: 2026-11-13
- status: OPEN
- found: the review of 2026-11-12, looked into again on 2026-11-13.

### [P2][DISCUSSION] Which suggestions of the review of 2026-11-12 become work

- description: The review left suggestions the owner never agreed to, and they go through in batches of about ten.
  - The owner chose on 2026-11-13 that each batch comes sorted into an idea to keep or a suggestion to drop, and the owner answers once a batch.
  - The details of each are in the owner's local `_archive/report/46-migration-inventory.md`, which git does not track.
  - Code and the command line, still to talk through one by one:
    - Our own parser of the command line in place of commander, proposed to drop.
    - The prompt of a first draft says "layered architecture diagram", proposed to drop.
    - Two cases where a stuck badge still finds no place: a label beside its edge · a badge two labels block, proposed to drop until a picture meets them.
    - A write that changes nothing drawn says so: a style that sets only `size` marked on an edge answers `CHANGED edge=e fields=style`, proposed to keep as an idea.
    - Answers that leave out what did not change: a write still prints `new=0 cleared=0 total=1` · `check` lists every warning in full, proposed to keep for F5.5: A clearer command line.
    - `library` folded into the help and `--sizing` · `--split` · `--merge` · `--copy` kept only if agents use them, proposed to drop since M4: Command use counts what nobody calls.
    - `--straight` · `--bend-at` · `--stretch` removed before the form is frozen if no round uses them, proposed to keep for CP5.3: Steering an edge.
  - Drawing more:
    - What the review could not say: a node across columns · groups clear of other layers · shadows · letter spacing · a title's size by command.
    - A column grid in half columns, so that a parent sits between its children.
    - A group with a grid of its own.
    - Shadows under nodes, and a `mono` stylesheet that keeps today's grey.
    - The help's example is a picture composed well.
    - `--try` with several candidates at once.
    - The scene as a list of drawn elements with stable IDs.
    - Nested containers in place of one grid.
    - A stylesheet drawn by hand, and a page to try `grafical` in a browser.
  - Documents and the file form:
    - The philosophy read again at each big change of phase.
    - The tables of CLI.md and of the file's spec made from the attribute tables.
    - The rule of one comma and its kin checked by a script.
    - A label of text alone written in its owner's block, and `<order>` without its `axis`.
    - The form's version in two parts, and a refusal that names the version a file needs.
    - The commands of `package.json` checked against CONTRIBUTING.md, and a sweep of terms after a rename.
    - Which exports of `src/index.ts` a library may rely on.
    - Each flag's words, default and exit code in CLI.md run against the program.
    - The glossary gains problem and block.
  - For people outside:
    - A gallery · a tutorial of five minutes · a comparison with other tools.
    - The owner's other projects draw their pictures with `grafical`.
    - A library of the owner's verdicts on pictures, each with its words and its point of the sixteen.
    - An article on the layout and the router · a public benchmark · a public proof of determinism.
    - A GitHub Action that renders the diagrams of a pull request before and after.
    - Trying Lark's board CLI.
- created: 2026-11-13
- status: OPEN
- found: moving report/ into the documents, 2026-11-13.

### [P2][DISCUSSION] What only the owner can settle from the review of 2026-11-12

- description: Each needs the owner's word, and none has a date.
  - An early preview as 0.0.x.
  - The class of F3.3.1: IDs from the engine, proposed as must have · not urgent and not yet confirmed.
  - A new node with no place goes last in its layer, which decision 033 rules out.
  - One process reads many commands from standard input, which decision 105 took away.
  - Commands for a stylesheet of one's own, which today is written by hand.
  - 0.1.0 makes no promise that the file form is stable.
  - A review by another window at the end of each checkpoint.
  - Doors for people outside: a gallery in the README · a preview on npm · a public site · templates for issues · SECURITY.md · a code of conduct.
  - A picture of a change, moved ahead of CP10.9: Magical.
  - Small labels on cards: the owner missed them on 2026-11-12, and FEATURES rules out ports and tags under *Not planned*.
  - Three kinds of fraction: a label's place takes any value from 0 to 1, and `--bend-at` and offsets take three.
  - Whether the documents of `bench/` are checked for the tool's name too.
  - A finished picture and a comparison with Mermaid and `d2` in the README.
- created: 2026-11-13
- status: OPEN
- found: moving report/ into the documents, 2026-11-13.

### [P2][DISCUSSION] Tasks of the roadmap that break the skill's rules

- description: Each needs the owner to say which side moves.
  - CP10.5: Other outputs schedules "An HTML export" and "An SVG a model can tune", and FEATURES holds no feature for either.
  - CP5.3: Steering an edge schedules "A curve end to end", and FEATURES holds no feature for it.
  - CP5.4: Rearranging in one command holds "How freely an agent adjusts a picture", a question still open, which the ROADMAP guide sends to TODO.
  - CP5.4: Rearranging in one command holds "What a move needs", a question still open while moving and trying a move are built.
  - CP6.1: Looks schedules "Every look in a style", and FEATURES holds no feature for it.
- created: 2026-11-13
- status: OPEN
- found: moving the roadmap's work into plan/ISSUES.md on 2026-11-13, and two more on cutting build steps from it the same day.

### [P2][DISCUSSION] Which measure states each of the nine faults

- description: Each of the nine faults the owner named on 2026-11-12 gets a warning only where a measure can state it, and no measure is chosen.
  - The review of 2026-11-12 offered three for even space and balance: the share of white space · the largest hole · the balance of left and right.
  - A warning judges nothing, and one that sounds on a picture with nothing to mend is not kept.
  - The rubric of I69: The sixteen points as a rubric a reader applies by looking says which point each fault belongs to.
- created: 2026-11-13
- status: HALT
- found: the review of 2026-11-12, talked through on 2026-11-13.
- blocks: the task Warnings for the faults a reader meets of CP4.1: A check before stopping.
- next: take it up when CP4.1: A check before stopping starts.
- related: [F5.3.10: The faults a reader meets](../features/F5-checking.md#f5310-the-faults-a-reader-meets)

### [P2][DISCUSSION] Whether `d2` joins the other ways

- description: The other ways that the goals set `grafical` against are Mermaid and SVG written directly, and `d2` is not among them.
  - With its server `d2mcp` it is the tool most like `grafical` in the proposal's table: a text file · a layout engine · operations on one element.
  - The owner said on 2026-11-12 that the line is the cost and time of the other ways, the ways of the competitors.
  - The review of 2026-11-12 asked for a win rate against `d2` and Mermaid of at least 80%, and the goals set no such number on a picture.
  - The review's six other missing goals were dropped on 2026-11-13, since a goal or a suggestion already holds each.
- created: 2026-11-13
- status: HALT
- found: the review of 2026-11-12, talked through on 2026-11-13.
- next: take it up when CP8.4: The MVP bar starts.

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
  - A review of 2026-11-12 offered one more way: keep the last write's warnings in a cache under the file's hash, outside the file.
  - The same review proposed a looser target for one operation, with two goals in its place: a command's time with its start · layouts a second in a process that stays up.
- created: 2026-11-10
- updated: 2026-11-12
- status: HALT
- found: `pnpm bench speed` on the branch that built decision 108 against main: median 11.0 to 19.8 ms and worst 43.9 to 87.3 ms.
- next: take it up when CP7.1: Speed starts, with options such as a target that counts both layouts or laying out the old diagram only when a warning could change.
- related: [T1: Speed](GOALS.md#t1-speed)
