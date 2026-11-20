# TODO

## ongoing

### [P1][DISCUSSION] Which layer of `src` may import which

- description: The folders of `src` import one another in one ring, so the cycles between folders that `broom` counts cannot be cleared folder by folder, and I68: Every smell `broom` finds is cleared cannot reach zero without an order of layers.
  - `broom smells --only folder_cycle` counted 104 on 2026-11-19 at `29bdb8e`: `src/model` 42 · `src/layout` 32 · `src/render` 15 · `src/theme` 7 · `src/check` 4 · `test/layout` 2 · the root of `src` 1 · `test/fuzz` 1.
  - The workers of the clean-up found the ring on their own, each from its own folder: `render` · `theme` · `theme/shapes` · every folder of `model` and of `layout` · `check` · the root of `src`.
  - On 2026-11-20 at `3899945` 48 files hold such imports, after the clean-up split the long files: `src/layout` 30 · `src/check` 11 · `src/model` 4 · `src/render` 1 · `src/theme` 1 · the root of `src` 1.
  - `broom`'s check refuses a commit that changes a line importing across the ring, so a split that carried such a line into a new file accepted it as known, with the reason that it waits on this talk.
  - Only 28 import lines run against the order proposed below: the model to the layout 2 · the model to the looks 11 · the root of `src` to the folders 15.
  - Three knots hold the ring:
    - The root of `src`: `src/index.ts` exports from `check` · `layout` · `render` · `model` · `text`, while 71 files import `scene.ts`, 60 import `errors.ts`, 16 import `geometry.ts` and 5 import `records.ts`, counted on 2026-11-20.
      - `src/scene/index.ts` takes six types from `src/model/objects/` and one from `src/layout/route/steer.ts`, so the scene cannot move under the model as it stands.
    - The model with the looks: 9 files of `src/model` import from `src/theme`, and 7 files of `src/theme` import from `src/model`.
      - The model takes the weights from `theme/paint.ts`: `WEIGHT_MIN` · `WEIGHT_MAX` · `WEIGHT_LEVEL` · `edgeWidth`.
      - It takes the names of the stylesheets and their checks from `theme/themes.ts`: `THEMES` · `themeOf` · `stylesOf` · `stylesheetProblem` · `STYLESHEET_SUFFIX`.
      - It takes `shapeOf` from `theme/shapes/index.ts`, so that a node's type is refused when it names no shape.
    - The model with the layout: `src/model/schema.ts` imports `layout/steps.ts`, and `src/model/apply/index.ts` imports `layout/index.ts`, since the model asks the layout where nodes land for its checks.
      - I65: Where nodes land is found once for each write measured that these checks cost about a fifth of one layout.
      - I62: A node placed by steps vanishes on a text's cell comes from places found in two ways.
  - Proposed on 2026-11-20, after the owner asked for the best structure and not only an order: nine layers that follow one write, where a layer imports only the layers under it.

    ```
    cli        a command read and its answer printed
    engine     new: one write from reading the file to writing it
    render     the scene as SVG and PNG
    check      defects and every measure of a scene
    layout     stages · place · route · labels · the fixed sizes
    scene      the drawn picture's types
    look       stylesheets · paint · the outlines of shapes
    model      objects · the file · operations · the difference
    text       the text measurer
    core       new: points and boxes · problem codes · records
    ```

    - The owner found it much more reasonable on 2026-11-20, and nothing of it is decided yet.
    - Six changes carry it, and all but the third only move code:
      - `core` takes `errors.ts` · `records.ts` · `geometry.ts` with `Point` and `Rect`, and the scene becomes a layer of its own under the layout.
      - `src/style/` splits three ways: its fixed sizes in `geometry.ts` go to the layout, the ranges and names the model checks against go to the model, and the rest is the look.
        - 43 files of the layout import `theme/geometry.ts`.
        - The name `look` for the rest is open, since I21: The code's names as on the command line holds the renames.
      - The three checks that ask whether a diagram can be placed are called by the engine, and the model checks what facts alone can say.
        - `src/model/apply/index.ts` calls `validateAlignments` · `validateGroups` · `validateSteps` of the layout after each operation.
        - `checkIntegrity` in `src/model/schema.ts` calls `placeSteps` to learn the layer of each node placed by steps.
        - Not yet checked: whether that layer follows from the steps down and up alone, without the column grid.
        - This is where I65: Where nodes land is found once for each write would land, and it takes away the cause of I62: A node placed by steps vanishes on a text's cell.
      - `engine` takes the write path of `src/cli/pipeline.ts`, which 5 files of `bench/` and 4 tests import from the command line today.
      - The files of the layout go into folders by its three parts, which specs/ARCHITECTURE.md names: placement · routing · text placement.
      - Every measure of a scene goes to the checker, once the talk on which crossings the counts count is settled.
  - The decision touches specs/ARCHITECTURE.md, which states how the parts fit.
- created: 2026-11-19
- updated: 2026-11-20
- status: OPEN
- found: the workers of the clean-up of 2026-11-19, each from its own folder.
- next: the owner's talk, saved for later on 2026-11-19; the last batch of I68: Every smell `broom` finds is cleared waits on it.

### [P1][DISCUSSION] What the clean-up of 2026-11-19 left for the owner to say

- description: The clean-up of I68: Every smell `broom` finds is cleared landed on 2026-11-20, and six points of it need the owner's word.
  - Whether the files split out of the layout go into folders.
    - The root of `src/layout/` holds 29 files, among them five of the gutter and seven of placement across.
    - Decision 133 "One file for each sort of object in every part of the code" gave the router and the column grid a folder each.
    - Two files are named `edge-label.ts`, one at the root of `src/layout/` and one in `src/layout/stages/`.
    - `BESIDE_SLACK` names 4 px in `label-beside.ts` and half a pixel in `seat/badge-place.ts`.
    - Recommended: a folder each for the gutter and for placement across, which only moves files.
  - Whether `CODES` in `src/cli/codes.ts` goes, since only a test uses it and the test can read the codes of `DESCRIPTIONS`.
  - What the reason is of each number the clean-up named and could not explain, since CONTRIBUTING asks that a named number says why it has its value.
    - `src/layout/labels/`: `INTO_RADII` · `PAIR_RADII` · `NUMBER_OFF_NEAR` · `NUMBER_OFF_FAR` · `NUMBER_NEAR_END` · `NUMBER_FAR_END` · `NUMBER_CLEAR`.
    - `src/layout/stages/`: `ON_LINE_ROOM` · `RUN_TOUCH` · `BAR_PASSES` · `ROUTE_REACH`.
    - The root of `src/layout/`: `BESIDE_SLACK` · `WIDTH_HALVINGS` · `REWRAPS` · `CANVAS_CLEAR`.
    - Five more carry a reason that was inferred and not confirmed: `LINK_INSET` · `BESIDE_EXTRA` · `BESIDE_SLACK` of `seat/badge-place.ts` · `SPACE_MAX` · `BORDER_WIDTH_MAX`.
  - Whether the modules the clean-up split out get tests of their own, since the tests of the layout and the fuzz test reach them and none calls the column grid or the gutter directly.
  - Whether the tenth of speed the clean-up cost is won back now or in CP7.1: Speed.
    - `pnpm bench speed` measured a median of 23.0 ms an operation against 20.4 ms at `9b1abd2`, one run each on 2026-11-20.
    - 180 layouts of fuzz seeds 1 to 60 took 2419 to 2438 ms of CPU time against 2127 to 2283 ms, four runs each.
    - Where the time goes was not profiled.
  - How the stages of the layout share their state: the column grid took a class of its own, and the other splits pass objects of their own shapes, while I22: One context for the layout's stages asks for one context.
    - Recommended: leave it to that issue, since one context changes what every stage takes.
- created: 2026-11-20
- status: OPEN
- found: landing the clean-up, 2026-11-20.

### [P2][DISCUSSION] How the help, the guides and what comes next fit together

- description: The owner asked on 2026-11-13 to study the help, the guides and what comes next together as one module, since each guides an agent in its own way.
  - The owner wants what comes next to become a formal module of its own, since it needs to be reworked.
    - Proposed: a group of its own in FEATURES with F7.3: What comes next in it · a sub-checkpoint of its own for the rework · a spec once it is built.
    - Proposed for it: the end of every answer · the `next` of a refusal's and a warning's block, while the `likely` and `near` of a wrong word stay with refusals.
    - Its name stays What comes next, and the owner calls it advice in talk.
  - A first draft of what each does, not yet agreed:
    - The help answers how to say a thing and what a flag does, and every agent reads a page the first time it uses a command.
    - A guide answers what a good picture means and how a kind can be drawn, and only an agent that wants it reads it.
    - What comes next answers where an agent can go from here, and every agent reads it at every step.
    - Proposed from it: the more often a thing is read, the shorter and the more factual it is.
  - Proposed steps of the talk: what each does · what each holds and leaves out · how they point to each other · how to tell they work · the features and issues it plans.
  - The help is the tool's reference, which an agent looks up.
  - A guide is guidance on a good picture and on each kind of diagram, which an agent reads when it wants.
  - What comes next ends every answer, so every agent meets it at every step.
  - Settled so far: decision 142 "Every answer names what can come next" · decision 143 "A guide guides and is no manual" · F7.2: Guides · F7.3: What comes next.
  - Four lines of the help's Good to know order a taste, among 63 on 27 pages on 2026-11-13:
    - `diagram --set`: "Leave --stylesheet, --sizing and --style out unless the user asks."
    - `node --set`: "Leave --size out … Shorten a long label rather than reaching for a large node."
    - `node --set`: "Compare two orders with --try on node --move and keep the one with fewer."
    - `edge --set`: "Prefer a level: levels read the same across a diagram."
  - The owner named two faults on 2026-11-12 that these lines may feed: nothing stands out · every card has one size.
  - One more line orders the work: "layers first, then nodes, then groups and lanes, then edges", as the entry page's How to work does in four steps.
  - The help holds 14 examples, and the one of `diagram --set` is a whole draft that I59: Layer labels the help's example never draws points at.
  - The review of 2026-11-12 suggested that the help's example be a picture composed well, and that `library` fold into the help.
  - Related work that stays where it is:
    - I3: One declaration for each attribute, whose flags the help lists in the block's order.
    - I59: Layer labels the help's example never draws.
    - I60: One name for a node's text, which the help calls its name.
    - The badge looks of CP6.1: Looks, which give a mark's colors new words.
    - The task A check before stopping of CP4.1: A check before stopping.
    - F11.3: A skill for agents, which meets an agent before the help does.
  - Whether these guide agents well shows in the tags of I77: A round answers what agents lack and what a picture costs, such as what an agent read and whether an answer helped.
- created: 2026-11-13
- status: OPEN
- found: the owner, talking through the help's example, 2026-11-13.
- next: agree what each does, then what each holds.

### [P2][DISCUSSION] How the model's screening works

- description: The owner agreed on 2026-11-13 to a pipeline in which a model judges pictures by the rubric, and how it judges is not settled.
  - Pairs or scores: the review of 2026-11-12 proposed that the model picks the better of two pictures as the owner does and gives no score.
  - Calibration: the review proposed measuring its agreement with the owner once about 100 of the owner's pairs exist.
  - Its weight: whether the model only screens a round for the owner or may pass a picture, while GOALS says the owner's verdict passes or fails every goal on quality.
  - Each point or the whole: whether it judges a pair on each point of the rubric or once.
- created: 2026-11-13
- status: OPEN
- found: the owner, talking through a vision model as a first screen, 2026-11-13.
- blocks: I78: A model screens pictures by the rubric.

### [P1][DISCUSSION] Which crossings the counts count

- description: The code counts crossings in three places and two ways, and the two give different numbers.
  - `crossingsOf` in `src/layout/index.ts` counts the points where edges cross, and the counts an agent reads use it.
  - `routeStats` in `src/layout/stats.ts` counts points too, for the layout and the tests.
  - `countCrossings` in `src/check/measures.ts` counts the pairs of edges that cross, and only `pnpm bench` and the tests use it, so M3: Routing cases is counted by pairs.
  - Bends are counted in three more places, one of them in `bench/diff-measure.ts`.
  - The fixture grocer has 174 crossings counted by points and 166 by pairs, on 2026-11-13.
  - Proposed: one way only, by points as an agent reads them, with the bench following and the old values of M3: Routing cases marked as counted by pairs.
  - Proposed issue: one way to count crossings and bends, in CP3.3: Clean up.
- created: 2026-11-13
- status: OPEN
- found: looking into the names of the layout's files, 2026-11-13.

### [P1][DISCUSSION] Whether `broom`'s limits replace the bar of CONTRIBUTING

- description: CONTRIBUTING holds a bar of two levels the owner set on 2026-11-13, and `pnpm test` fails on its alarms through `test/code/alarms.txt`.
  - On 2026-11-19 the owner asked that every smell `broom` finds be cleared, as decision 145 records, and `broom`'s limits are stricter: a function over 50 lines or a complexity over 10 is a smell.
  - `broom` checks every commit made in Claude Code and, through the private pre-commit hook, every commit on the owner's machine, but a contributor without it is checked by nothing of it.
  - Proposed: decide once I68: Every smell `broom` finds is cleared is done, when both counts stand at zero.
- created: 2026-11-19
- status: OPEN
- found: the owner's call to clear every smell, 2026-11-19.

### [P2][DISCUSSION] Which suggestions of the review of 2026-11-12 become work

- description: The review left suggestions the owner never agreed to, and they go through in batches of about ten.
  - The owner chose on 2026-11-13 that each batch comes sorted into an idea to keep or a suggestion to drop, and the owner answers once a batch.
  - The details of each are in the owner's local `_archive/report/46-migration-inventory.md`, which git does not track.
  - Code and the command line, still to talk through one by one:
    - Our own parser of the command line in place of commander, proposed to drop.
    - Two cases where a stuck badge still finds no place: a label beside its edge · a badge two labels block, proposed to drop until a picture meets them.
    - A write that changes nothing drawn says so: a style that sets only `size` marked on an edge answers `CHANGED edge=e fields=style`, proposed to keep as an idea.
    - Answers that leave out what did not change: a write still prints `new=0 cleared=0 total=1` · `check` lists every warning in full, proposed to keep for F5.5: A clearer command line.
    - `--straight` · `--bend-at` · `--stretch` removed before the form is frozen if no round uses them, proposed to keep for CP5.3: Steering an edge.
  - Drawing more:
    - What the review could not say: a node across columns · groups clear of other layers · shadows · letter spacing · a title's size by command.
    - A column grid in half columns, so that a parent sits between its children.
    - A group with a grid of its own.
    - Shadows under nodes, and a `mono` stylesheet that keeps today's grey.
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
  - The rubric of I78: A model screens pictures by the rubric says which point each fault belongs to.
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
  - A CPU profile of that layout puts 79% of its time in `src/layout/route/gutter.ts`, where each label weighs its seats in a gutter.
  - A layout without text is no faster: 36.6 ms against 37.1 ms on that diagram.
  - A review of 2026-11-12 offered one more way: keep the last write's warnings in a cache under the file's hash, outside the file.
  - The same review proposed a looser target for one operation, with two goals in its place: a command's time with its start · layouts a second in a process that stays up.
  - It also proposed a gate on speed in CI.
- created: 2026-11-10
- updated: 2026-11-12
- status: HALT
- found: `pnpm bench speed` on the branch that built decision 108 against main: median 11.0 to 19.8 ms and worst 43.9 to 87.3 ms.
- next: take it up when CP7.1: Speed starts, with options such as a target that counts both layouts or laying out the old diagram only when a warning could change.
- related: [T1: Speed](GOALS.md#t1-speed)
