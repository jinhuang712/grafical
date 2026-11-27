# Issues

The agreed work that adds no feature. A type is the commit type it lands as, from [CONTRIBUTING.md](../CONTRIBUTING.md#commit-messages), and `bench` covers the harness and its rounds as well.

## Summary

```
Issues
├── fix
│   ├── I2: `compact` gives a node more room
│   ├── I7: What clean edges leave open
│   ├── I8: Labels in a crowded gutter
│   ├── I9: Seven labels off their edges
│   ├── I10: A label on a short run
│   ├── I11: A hidden arrowhead
│   ├── I12: A diamond's slanted edges
│   ├── I13: Badges off a lane's side
│   ├── I14: Corner marks checked
│   ├── I15: Return edges off a self-loop
│   ├── I16: Even ports
│   ├── I17: The canvas grows for every route
│   ├── I18: An edge to a bar straight past its other end
│   ├── I19: A card off a bar
│   ├── I20: A parent off the middle of its children
│   ├── I26: Blocks that never move
│   ├── I27: No default type in the file
│   ├── I33: A render that hung
│   ├── I59: Layer labels the help's example never draws
│   ├── I60: One name for a node's text
│   ├── I61: A heavy arrowhead hardly larger than a thick one
│   ├── I62: A node placed by steps vanishes on a text's cell
│   └── I89: A node placed by steps drawn off the cell its steps name
├── refactor
│   ├── I3: One declaration for each attribute
│   ├── I21: The code's names as on the command line
│   ├── I22: One context for the layout's stages
│   ├── I23: Fewer repeated tries in the router
│   ├── I24: A name for the form's version
│   ├── I57: A name for a diagram's type
│   ├── I65: Where nodes land is found once for each write
│   ├── I68: Every smell `broom` finds is cleared
│   ├── I81: A shape is one file and a type of node is data
│   ├── I82: One registry of the sorts of object
│   ├── I83: Each sort is turned into geometry in one place
│   ├── I84: A type of diagram has fixed places
│   ├── I85: A loaded diagram is one value
│   └── I86: A weight level is checked in one place
├── perf
│   └── I31: Cut the cost of a first draft
├── test
│   ├── I73: A test that each built-in stylesheet reads on its ground
│   ├── I90: The tests lean on long sweeps and on the clock
│   └── I91: The test command runs the fuzz tests it leaves out
├── docs
│   ├── I28: What the check of 2026-11-09 left
│   ├── I40: Set the red line
│   ├── I52: Credit Twemoji
│   ├── I53: Pictures in the proposal
│   └── I56: Install from npm
├── build
│   ├── I50: A package that can be published
│   └── I51: Fix the font name tables
├── bench
│   ├── I1: Pages for the owner's verdicts
│   ├── I5: The first numbers
│   ├── I32: What the first report run asked
│   ├── I35: Hand an agent a picture
│   ├── I36: Copy reference pictures
│   ├── I38: Private reference brief
│   ├── I39: The other ways in a round
│   ├── I77: A round answers what agents lack and what a picture costs
│   ├── I78: A model screens pictures by the rubric
│   └── I79: Every kind of diagram in a round
└── chore
    ├── I34: Choose the reference pictures
    ├── I54: A check for the rules of a commit
    ├── I55: Publish 0.1.0
    └── I58: The space the router works in
```

## I1: Pages for the owner's verdicts

- type: bench
- why: The pictures of one task stand side by side under blind letters, with the question written above them.
  - The MVP bar judges its pictures on the same pages.
  - `pnpm bench sheet` sets any pictures or diagrams side by side since 2026-11-12, blind with the question above when asked.
  - The rating page of `pnpm bench gallery` still scores a round out of 25 and asks no question written down before it.
  - On 2026-11-13 `pnpm bench gallery` still rates a round out of 25.
  - The best picture of the round before may stand among the blind pictures as a ruler, as the review of 2026-11-12 suggested and the owner agreed on 2026-11-13.
- touches: [14. A picture is judged by how it reads](../DESIGNS.md#14-a-picture-is-judged-by-how-it-reads)

## I2: `compact` gives a node more room

- type: fix
- why: `compact` sets every margin to 24 px, where the default stylesheet gives a diagram 32 px.
  - A node's margins are 0 unless set, so `compact` marked on a node adds 24 px on every side.
  - The name says less room, and the node gets more.
  - On 2026-11-13 the built-in `compact` still sets 24 on every side.
- found: reading what the built-in styles set, 2026-11-12
- touches: [F2.6: Spacing](../features/F2-layout.md#f26-spacing)
- next: [Whether `compact` sets no margin on a node](TODO.md#p2discussion-whether-compact-sets-no-margin-on-a-node), a discussion in TODO

## I3: One declaration for each attribute

- type: refactor
- why: An attribute of an object is written once in a table of its sort, and its type · its schema · its file form · its flag come from the table, as decision 139 "An attribute is declared once, and its order is its block's" says.
  - A new sort of object took about six files of its own and a line in about ten lists, and the alignment of a label stood in 19 files of `src/`.
  - On 2026-11-13 a label and the legend have no table yet.
  - What a command does · the difference as commands · a flag's help · `show` still write each attribute out, and they differ by attribute.
    - A difference resets `lines` with `square`, `sizing` with `auto` and the legend's run with `-`.
  - The help's list of flags and the line of `show` follow the block's order too, as the owner said on 2026-11-12.
  - Decision 148 "Objects say what a diagram is, the layout says where things go, and each thing has one home" widens it on 2026-11-20.
    - The flags with their help and the line of `show` come from the declaration, with the regular part of setting and comparing.
  - Since 2026-11-26 a sort's file takes all that comes from its table through one call of `table` in `src/objects/file/attribute.ts`, where it called six helpers.
  - Since 2026-11-26 the attributes a style holds lie under the sorts in `src/objects/file/style-attributes.ts`.
    - `OWN_KEYS` there lists which of them each sort holds itself, where each sort's file is to say its own.
  - A survey of 2026-11-20 found that a table holds only the attributes after an object's first ones.
    - Its ID, label, type, sublabel, group and ends are written out in every place.
  - The survey estimated 3,000 to 3,500 of about 10,200 lines in the files of the sorts as plumbing a declaration could give.
  - Related: decision 133 "One file for each sort of object in every part of the code".
- found: a review of the code, 2026-11-11 to 2026-11-12

## I5: The first numbers

- type: bench
- why: The counts of a round drawn with today's commands.
  - The last full round on 2026-10-18 used the old form: 434 calls led by `apply` with a batch file · `render` · `check` · `try`.
  - A round with today's commands costs money, so its total goes to the owner first.

## I7: What clean edges leave open

- type: fix
- why: A shared run that implies a false edge · a narrow gap where another route reads.
  - Placement widens a gap for an edge through an empty column, while decision 097 says the router never widens a gap.
  - A stated top in the first layer and a side `via` on a tight layer are refused by how the router is built.
  - Related: decision 095 "A good route is one the eye can follow".
- evidence: [end-runs.png](evidence/end-runs.png) · [two-layers-skip-jogs.png](evidence/two-layers-skip-jogs.png) · [false-line.png](evidence/false-line.png)
- touches: [F2.7.5: Clean edges](../features/F2-layout.md#f275-clean-edges)
- next: [Whether edges share a run only when every pair it implies is real](TODO.md#p2discussion-whether-edges-share-a-run-only-when-every-pair-it-implies-is-real), a discussion in TODO

## I8: Labels in a crowded gutter

- type: fix
- why: Labels sit 4 px from the next edge, and two attempts at 8 px made pictures larger or added crossings.
  - Four labelled edges out of one node run side by side in one gutter, and the picture reads crowded though no warning fires.
  - Asking for 8 px everywhere made 421 of 500 fuzz diagrams 5.5% taller and the dispatch fixture 2 crossings worse.
  - Asking for 8 px only where a label finds room left the dispatch fixture 4 crossings worse.
  - An empty layer between the two layers only lengthened the edges.
  - Neither try was landed, and nobody looked again since labels came to sit on their edges.
  - Related: decision 066 "An edge's label sits on its edge".
- touches: [F2.7.3: Labels on edges](../features/F2-layout.md#f273-labels-on-edges)

## I9: Seven labels off their edges

- type: fix
- why: 7 of the 54 labels of the fixtures stay off their edges.
  - The count was not taken again on 2026-11-13, since no command counts it.
- touches: [F2.7.3: Labels on edges](../features/F2-layout.md#f273-labels-on-edges)

## I10: A label on a short run

- type: fix
- why: The `resync` label of the catalog-sync-grouped fixture takes most of its run.
  - The edge shows only two short pieces past the label, and the owner finds it less natural than the others.
  - A seat on a run keeps 8 px from each corner today.
  - On 2026-11-13 the label still takes most of its run.
- touches: [F2.7.3: Labels on edges](../features/F2-layout.md#f273-labels-on-edges)

## I11: A hidden arrowhead

- type: fix
- why: The dashed edge at the far left of the dispatch fixture barely shows its arrowhead.
  - The edge runs from `push-provider` up the picture's edge and turns into the left side of `rider-app` at the very end.
  - The cause is not known.
  - On 2026-11-13, since the larger arrowheads of 2026-11-12, the head shows clearly, and the owner has not looked yet.
- touches: [F2.7: How edges are drawn](../features/F2-layout.md#f27-how-edges-are-drawn)
- next: the owner looks at it again, and it is done if the head reads

## I12: A diamond's slanted edges

- type: fix
- why: An edge meets a diamond only at a corner.
- touches: [F1.1.1: Types and shapes](../features/F1-elements.md#f111-types-and-shapes)

## I13: Badges off a lane's side

- type: fix
- why: A step's badge keeps off a lane's side, and `step-collision` counts one that touches it.
  - On 2026-11-13 the check of a badge still lets a lane's divider run under it, as under a label.
- touches: [F1.2.4: Numbered steps](../features/F1-elements.md#f124-numbered-steps)

## I14: Corner marks checked

- type: fix
- why: A corner mark is checked against the edges that leave its node near it.
  - Moved from CP2.5: Nodes on 2026-11-11.
  - The owner chose on 2026-11-11 that an edge meeting a corner mark refuses the write as `mark-covers`, and the agent moves the mark or the edge's side.
  - Related: decision 118 "An edge that meets a corner mark refuses the write".
  - On 2026-11-13 `mark-covers` refuses a mark on its node's text or on another node, and no edge.
- touches: [F1.1.4: Marks](../features/F1-elements.md#f114-marks)

## I15: Return edges off a self-loop

- type: fix
- why: The edges that leave and enter a node keep clear of its self-loop.
- touches: [F2.7: How edges are drawn](../features/F2-layout.md#f27-how-edges-are-drawn)

## I16: Even ports

- type: fix
- why: One port sits at the middle of a side and k ports at its k+1 even shares.
  - The owner saw arrowheads far from the middle of a side and several on one side spread unevenly, on the dispatch fixture.
  - The code spreads ports evenly first and then pulls each toward the x its edge wants.
  - The features say "spread evenly" today.
- branch: `wt-centred-ports`, a try of 2026-11-09 on a commit that `main` no longer holds, still apart from `main` on 2026-11-13
- touches: [F2.7: How edges are drawn](../features/F2-layout.md#f27-how-edges-are-drawn)

## I17: The canvas grows for every route

- type: fix
- why: A step after routing grows the canvas as layout does.
- touches: [F2.7.4: Steering an edge](../features/F2-layout.md#f274-steering-an-edge)

## I18: An edge to a bar straight past its other end

- type: fix
- why: Each edge meets a bar straight past its other end, as decision 038 says, and two edges of the fixture order-bus do not.
  - With the consumers in the order Mailer · Analytics · Ledger, the edge from Payments meets the lower bar 32 px right of its port.
  - The edge from the upper bar leaves it 48 px right of its port on Analytics.
  - The two jog in the gutter between the bars and cross, where two straight edges would not.
  - The order Mailer · Ledger · Analytics draws every edge straight.
  - Related: decision 038 "A layer with no node as one bar".
  - On 2026-11-13 the same move still draws the two edges with a jog and a crossing.
- evidence: [bar-end-off-line.png](evidence/bar-end-off-line.png), drawn from the fixture order-bus after `node --move mail,stats,ledger --first`
- touches: [F2.7: How edges are drawn](../features/F2-layout.md#f27-how-edges-are-drawn)

## I19: A card off a bar

- type: fix
- why: A note's card keeps clear of a bar, as decision 030 asks of everything drawn.
  - A card counts a bar as a band and lies wholly inside or outside it, so a card wholly inside a bar passes.
  - With a row gap of 32 px and no room beside or above its node, the card of a note on a node above a bar is drawn inside the bar.
  - Neither the write nor `check` says so.
  - Over fuzz seeds 1 to 700 no card met a bar, among 264 cards and 39 diagrams with a bar and a card.
  - Related: decision 030 "Notes as callouts or footnotes" · decision 038 "A layer with no node as one bar".
  - On 2026-11-13 the same case still draws a short note's card inside the bar, and a long one is refused as `label-blocked`.
- evidence: [note-on-bar.png](evidence/note-on-bar.png)
  - Three nodes over three nodes over a bar, with an edge down each column and one from the last node to the bar.
  - A style with `--row-gap 32` on the diagram, and a note on the first node above the bar.
- touches: [F1.3.7: Notes](../features/F1-elements.md#f137-notes)

## I20: A parent off the middle of its children

- type: fix
- why: `tree` and `pyramid` read wrong because the grid packs nodes to the left.
  - The cases draw well by their counts and read wrong.
  - An offset moves one node at a time, which is much work for a whole pyramid.
- evidence: [pyramid-hand-drawing.png](evidence/pyramid-hand-drawing.png), the one drawing the owner judged good on 2026-11-11 and the target
- touches: [F2.1: Placing every node](../features/F2-layout.md#f21-placing-every-node)

## I21: The code's names as on the command line

- type: refactor
- why: The code keeps three names the command line and the documents lost, and a reader of the code has to translate each.
  - It says `kind` where the command line says type, in two senses: the shape a type draws and the type itself.
  - It says `slot` for a seat, while on the command line a slot is only the place of a mark on a node.
  - It says `theme` for the look a stylesheet gives.
  - On 2026-11-13 `src/` says `kind` 417 times, `slot` 202 times and `theme` 153 times.
  - The owner added `slot` and `theme` to it on 2026-11-13.
  - Since 2026-11-26 a node, an edge and a group hold one `type`, and `kind` still names a built-in type in the theme, the laid-out picture and the operations.
    - That day `src/` says `kind` or `kinds` 352 times in 79 files, some of them for the sort of a problem or of an edge's end.

## I22: One context for the layout's stages

- type: refactor
- why: Each stage hands the next all it holds, so a value one stage writes late can go stale in the next.
  - The owner asked for it on 2026-11-12 ahead of the layout's open work, since it stands in the way of every fix there.
  - The column grid's builder shared its state through closures until 2026-11-19, when it was split into named steps over one explicit state.

## I23: Fewer repeated tries in the router

- type: refactor
- why: Two loops of the router try again until nothing is left to mend, and the owner asked on 2026-11-12 for less of such code.
  - Each way to take them out changes pictures, as `pnpm bench diff` measured on 20 fixtures and 500 fuzz seeds.
  - Placing the ports once changed no fixture and 32 seeds, each by one bend more.
  - Dropping the check that sends an edge back below its layer changed no fixture and 7 seeds, with 12 needless bends more.
  - Dropping the way above a layer as well changed 2 fixtures and 206 seeds, with 4.5% more crossings.
  - No picture of the three was looked at.
- next: [Which of the router's repeated tries go](TODO.md#p2discussion-which-of-the-routers-repeated-tries-go), a discussion in TODO

## I24: A name for the form's version

- type: refactor
- why: A file's `<diagram>` block opens with `format: 1`, the version of the file's form, which lets a `grafical` refuse a file written by a newer one.
  - The owner could not tell from the name what it is, on 2026-11-12.
  - The model holds it as `format` since 2026-11-26, and follows the name the owner picks.
  - Related: decision 069 "One name for each thing, and a name says what it is".
- found: the owner reading how the diagram's attributes are declared, 2026-11-12
- touches: [F6.1.1: The object model](../features/F6-output.md#f611-the-object-model)
- next: the owner picks the name, such as `format-version`

## I26: Blocks that never move

- type: fix
- why: A block keeps its place in the file, and a new one goes after the last of its sort.
  - The owner chose it on 2026-11-12 over blocks sorted by ID, since appending needs no rule of order.
  - The blocks of nodes and of layers follow their places today: moving one node to another layer changes 14 lines, where 2 state the move.
  - An edge's block stays when its ends change.
  - Lanes and columns were not tried.
  - Related: decision 086 "The file is blocks of attributes, and a reference carries @".
- touches: [F6.1.1: The object model](../features/F6-output.md#f611-the-object-model)

## I27: No default type in the file

- type: fix
- why: A node of the type `service` and an edge of the type `call` write no `type`, as every other default is left out.
  - The owner chose it on 2026-11-12 over an exception for the two in the spec.
  - A file without those lines is read and drawn today, and the next write puts them back.
  - The fixture dispatch holds 32 such lines in its 541.
  - A group of the default type writes none already.
- touches: [F6.1.1: The object model](../features/F6-output.md#f611-the-object-model)

## I28: What the check of 2026-11-09 left

- type: docs
- why:
  - Guidelines 5 and 6 name mechanisms.
  - About 70 lines repeat "and" or "or".

## I31: Cut the cost of a first draft

- type: perf
- why: Spend less on what that split shows.

## I32: What the first report run asked

- type: bench
- why: What the two sessions of 2026-11-06 ran into.
  - A Haiku session on the catalog-sync brief spent its fixes on the order of a layer and could not state it whole.
  - It compared the `counts` of two writes by hand to see whether crossings fell.
  - `render` writes the SVG beside the PNG though it asked for neither by name.
  - The session took 782 s on a render of 0.24 s, and where that time went is not known.
  - Its picture has 17 crossings.
  - It did not widen a gap, place a label or state a side.
  - It did not see layer labels in its picture, since a layer is not drawn.
  - It could not see the trade between width and crossings, though `--try` shows it.
  - The numbers of both runs are in `bench/results/report-2026-11-06.md`.
  - `render` writing the SVG beside the PNG is what CLI.md promises when neither is named.
- next: split it into issues of one end each before the work starts

## I33: A render that hung

- type: fix
- why: An agent reported it once on 2026-11-09, and it was not reproduced.

## I34: Choose the reference pictures

- type: chore
- why: The owner picks a fixed set of pictures drawn by others.
  - The owner chose on 2026-11-13 that they come once `grafical` is tuned, as a challenge it can meet with effort.
  - A picture beyond what facts can say is no challenge but a bar out of reach.

## I35: Hand an agent a picture

- type: bench
- why: The benchmark harness gives an agent a picture to copy.
- touches: [F9.4: Someone else's picture](../features/F9-import.md#f94-someone-elses-picture)

## I36: Copy reference pictures

- type: bench
- why: The strongest model on sale redraws each reference picture.

## I38: Private reference brief

- type: bench
- why: The round on the private reference brief.

## I39: The other ways in a round

- type: bench
- why: A round draws each basic task as Mermaid and as SVG written directly, by the same model.

## I40: Set the red line

- type: docs
- why: The owner sets the multiple once a round has measured it.

## I50: A package that can be published

- type: build
- why: `package.json` is still private at version 0.0.0, as on 2026-11-13.
- touches: [F11.1: The npm package](../features/F11-getting-grafical.md#f111-the-npm-package)

## I51: Fix the font name tables

- type: build
- why: The subsets' name tables still say "Thin" and the OFL reserved font name "Source" needs checking.
  - On 2026-11-13 both Noto Sans SC subsets still name themselves `Noto Sans SC Thin`.

## I52: Credit Twemoji

- type: docs
- why: CC-BY 4.0 asks for attribution of its graphics, and `LICENSE` does not name it on 2026-11-13.

## I53: Pictures in the proposal

- type: docs
- why: The proposal is read outside the project too, and a case for a tool that draws shows no picture.
  - A comment in the proposal marks the place: after the paragraph on the two sides the usual tools sit on.
  - One pair was looked at on 2026-11-12: the facts of the fixture dispatch drawn by Mermaid and by `grafical`.
  - That pair was made in a review: the `grafical` picture uses a stylesheet of its own, and no agent of a round composed it.
  - A drawing by hand of the same facts looks tidy at a glance, so it does not show that a strong model draws badly.
  - The owner said on 2026-11-12 that it is not urgent.
- found: the owner asking whether the proposal holds as a pitch, 2026-11-12
- next: the owner picks the pictures, and they go in with what each one is

## I54: A check for the rules of a commit

- type: chore
- why: A commit's subject is to take the form `<type>(<scope>): <subject>` in at most 72 characters, with no agent attribution and the noreply address, and no check in the repository holds it.
  - The hooks of the owner's machine live in a folder that git does not track, so a new clone has none.
  - What those hooks check is not known.
  - 112 commits of 2026-11-11 carry a `Claude-Session` line, six days after the rule against session links came on 2026-11-05.
  - 76 subjects are longer than 72 characters, 13 of them from 2026-11-12.
  - All 892 commits carry the noreply address.
  - The 112 commits are not pushed yet, and rewriting them would rewrite `main` while other windows commit to it.
  - Related: [CONTRIBUTING.md](../CONTRIBUTING.md#commit-messages).
- found: asking whether the private hooks should move into the repository, 2026-11-12
- next: [Which way the rules for a commit are checked](TODO.md#p2discussion-which-way-the-rules-for-a-commit-are-checked), a discussion in TODO

## I55: Publish 0.1.0

- type: chore
- why: The first version on npm.
- touches: [F11.1: The npm package](../features/F11-getting-grafical.md#f111-the-npm-package)

## I56: Install from npm

- type: docs
- why: The install steps use npm in place of a clone.
- touches: [F11.1: The npm package](../features/F11-getting-grafical.md#f111-the-npm-package)

## I57: A name for a diagram's type

- type: refactor
- why: A diagram's optional type and a node's `type` share a word, and the first needs a name of its own.

## I58: The space the router works in

- type: chore
- why: The router sees nodes only in layers and runs only on a gutter's tracks, and offsets down · lanes both ways · copied pictures ask for more.
  - A router over the open space would reach them and would have to win back stability and speed.
  - A search trial on 2026-11-07 cut crossings, and its pictures read worse.
  - A spike of decision 093 "A node may sit off its cell by a fraction" on 2026-11-07 drew offsets across with no defect.
  - In that spike offsets down ran edges through nodes.
  - Related: decision 005 "Our own gap router".
- touches: [F2.5.1: Offsets](../features/F2-layout.md#f251-offsets)

## I59: Layer labels the help's example never draws

- type: fix
- why: The example of `diagram --set --help` gives its four layers labels, and a layer's label is drawn only when the layer is drawn, so the example teaches labels that never show.
  - An agent reads the help's example before it draws.
  - A Haiku session of 2026-11-06 did not see the labels of its layers in its picture, as I32: What the first report run asked records.
  - On 2026-11-13 the example still labels `row-callers` · `row-entry` · `row-core` · `row-store`.
- found: a review of the command line, 2026-11-11
- touches: [F7.1: Help](../features/F7-help.md#f71-help)

## I60: One name for a node's text

- type: fix
- why: A node's words are `text:` in the file and `--label` on the command line, two names for one thing.
  - Decision 069 "One name for each thing, and a name says what it is" asks for one.
  - The file form is fixed at the first release, so the name is settled before it.
  - On 2026-11-13 `node --set x --label X` writes `text: "X"`.
  - The help calls the text of `--label` its name in four flags, and the refusal `unknown-type` calls a type's ID its name.
- found: a review of the file form, 2026-11-11
- touches: [F6.1.1: The object model](../features/F6-output.md#f611-the-object-model)
- next: the owner picks the one name

## I61: A heavy arrowhead hardly larger than a thick one

- type: fix
- why: `ARROW_MAX` in `src/theme/paint.ts` stops an arrowhead at 12 px long, so every edge from about 3.1 px to 8 px wide takes the same head of 12 by 11.
  - Since the larger arrowheads of 2026-11-12 a thick edge's head is 11 by 10, so a heavy edge of 4 px gets 1 px more.
  - Related: decision 026 "Edge weights".
- found: making the default arrowheads larger, 2026-11-12
- touches: [F1.2.3: Weight](../features/F1-elements.md#f123-weight)

## I62: A node placed by steps vanishes on a text's cell

- type: fix
- why: A node placed by steps onto a cell that a text holds is written and then not drawn, and neither the write nor `check --all` says so.
  - Four writes show it: layers `a` and `b` · a node `x` in `a` · a text in `b` · a node `y` with `--from x --down 1`.
  - Each answers `WRITTEN`, `check --all` answers `OK` and `show --drawn` counts 1 node, where the same writes with no text count 2.
  - The engine drops a fact the agent stated.
  - A script showed the cause on 2026-11-27: the layout places the steps first and then builds each layer that holds a text again from its stored order.
    - That order does not name the node placed by steps.
  - The branch of I65: Where nodes land is found once for each write draws the node, and 21 of 2000 fuzz seeds change by it.
- found: looking into how the model asks the layout, 2026-11-13
- branch: `wt-one-landing`, not landed for what I65: Where nodes land is found once for each write records
- touches:
  - [F2.5: Steps from another node](../features/F2-layout.md#f25-steps-from-another-node)
  - [F1.4: Texts](../features/F1-elements.md#f14-texts)
  - [3. The engine never chooses for the agent](../DESIGNS.md#3-the-engine-never-chooses-for-the-agent)

## I65: Where nodes land is found once for each write

- type: refactor
- why: Five files find where each node lands on their own, some with the texts of cells and some without.
  - They are `src/operations/schema.ts` · the checks in `src/objects/cells/checks.ts` · the layout · `src/check/index.ts` · `src/check/drawing.ts`.
  - A write on the fixture dispatch builds the column grid 4 times and places nodes by steps 11 times, and with one node placed by steps it builds the grid 17 times.
  - The three checks the model asks of the layout cost about a fifth of one layout: 3.8 ms against 14.8 ms on the fixture grocer, the median of 15 runs on one Mac.
  - I62: A node placed by steps vanishes on a text's cell is one result of places found in two ways.
  - With the places found once, the model reads them and calls no layout of its own, as a review of 2026-11-12 asked.
  - Since 2026-11-20 the column grid lies with the objects, and the operations still place the steps and build the grid for each of their checks in one write.
  - A try on 2026-11-27 finds where every node and every text of a cell lands once, in `land` of `src/objects/cells/landed.ts`.
    - A write with one node placed by steps builds the grid 5 times where it built it 17 times.
  - The try leaves 4 things that keep the answer from being one:
    - Seven functions take the answer as an optional argument and find it again when a caller leaves it out.
    - The layout builds a grid of its own in 2 cases: a layer it puts in lane or column order · an edge to a container that it gives a stand-in node.
    - The check of steps reads a grid that holds a text of a cell only in a layer a node steps into, so that fewer pictures change.
    - The diagram before a write is found twice: once as the file loads and once for its layout.
  - A text of a cell and a stand-in node take a cell as made-up nodes, as I83: Each sort is turned into geometry in one place records.
- found: looking into how the model asks the layout, 2026-11-13
- branch: `wt-one-landing` with four commits on `380b53b9`, not landed
- next: [What the column grid is](TODO.md#p1discussion-what-the-column-grid-is), a discussion in TODO

## I68: Every smell `broom` finds is cleared

- type: refactor
- why: The owner judged on 2026-11-19 that the code's quality stops the work, and asked that every smell `broom` finds be cleared, as decision 145 "Every smell `broom` finds is cleared before the work goes on" records.
  - `broom diagnose` found 906 smells in 322 files at `9b1abd2` on 2026-11-19, and 195 of them past a hard limit.
  - On 2026-11-20 at `cabf8e0` `broom compare 9b1abd2` counts 5 and none past a hard limit, after `src` moved to its layers.
  - No picture changed: `pnpm bench diff 9b1abd2 --seeds 200` laid out 20 fixtures and 200 fuzz seeds with 0 changed, and `pnpm bench routes` found 0 cases better and 0 worse.
  - On 2026-11-20 at `1e0028e` the model reads no part above it and the list of `test/code/layers.txt` is empty, as decision 147 "A diagram is judged by its own file, and the themes are handed in" records.
  - One smell is left: `CODES` in `src/cli/codes.ts` is used only by a test.
  - The clean-up made one operation about a tenth slower, as T1: Speed records.
- found: `broom diagnose`, 2026-11-19
- next: [What the clean-up of 2026-11-19 left for the owner to say](TODO.md#p1discussion-what-the-clean-up-of-2026-11-19-left-for-the-owner-to-say), a discussion in TODO

## I73: A test that each built-in stylesheet reads on its ground

- type: test
- why: DESIGNS 15 says the built-in stylesheets must stay readable on every ground, and no test checks a color against its ground.
  - Six hues take three shades on each of three stylesheets: 54 values in `plan/evidence/hue-values.txt`, which the owner chose by eye on 2026-11-12.
  - A value changed later could leave a text unreadable on `dark`, and no test would fail.
  - On 2026-11-13 no file of `src/` or `test/` checks the contrast of two colors.
- found: the review of 2026-11-12, agreed by the owner on 2026-11-13
- touches:
  - [15. A simple diagram needs no setting](../DESIGNS.md#15-a-simple-diagram-needs-no-setting)
  - [F4.3: Built-in stylesheets](../features/F4-look.md#f43-built-in-stylesheets)
  - [F4.3.1: Colors by hue](../features/F4-look.md#f431-colors-by-hue)

## I77: A round answers what agents lack and what a picture costs

- type: bench
- why: At each round the evaluation asks what agents lack and what a picture costs, as decision 144 "The evaluation answers five questions, and the owner judges how good a picture is" says, and a round answers neither today.
  - Commands: every `grafical` call of a round counted by command and flag with its refusals and the pairs in a row · the commands of the help that no call used.
  - Refusals: the share of each model's calls that are refused.
  - Cost: a first draft's fresh tokens split by what spent them · the tokens a diagram adds to the conversation.
  - Reflections: the reflection asks for more · each complaint or wish takes the nine tags the owner chose on 2026-11-13.
    - Read from its words: its kind · what it meets · how hard it blocked · what the agent did instead · what the agent read · whether an answer helped.
    - Taken from the run: the step · the kind of diagram · the model.
    - Its kind is one of these: no way to say it · not found · not understood · drawn wrong · reads badly · slow or costly.
  - The prompt of a first draft says "Make one layered architecture diagram", which pushes every draft toward one kind as the guides did.
  - One or two agent runs of a round become replay tests beside the one replayed today.
  - The runs before 2026-11-10 test the pipeline and give no number, since they speak of a tool that has changed.
- found: the review of 2026-11-12, merged into one pipeline by the owner on 2026-11-13
- next: the owner chooses what the reflection asks

## I78: A model screens pictures by the rubric

- type: bench
- why: A model screens pictures by the rubric so that the owner looks only at the pictures it is unsure of, as decision 144 "The evaluation answers five questions, and the owner judges how good a picture is" says.
  - It passes no picture, since how good a picture is stays the owner's to say.
  - The rubric: the sixteen points of O2: A picture reads at a glance become questions a reader answers by looking, with a picture for each answer.
    - The owner asked on 2026-11-13 for a rubric clear enough that a model knows how to judge a picture.
    - The owner kept a first split the same day, to be tuned when it is built:
      - Yes or no: a basic error · a crowded region · the points 1 · 2 · 11 · 13 · 14.
      - A score: how good it looks · the points 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10 · 12 · 15 · 16.
      - The score means 0 a reader trips · 1 a reader follows with effort · 2 a reader takes it in at a glance.
    - Each of the nine faults the owner named on 2026-11-12 belongs to one point, and no list says which.
    - Only point 3 has a pair of pictures today: the hand drawing and the render of `pyramid`.
  - The owner's choices between two pictures are kept as pairs, about 100 of them as the review of 2026-11-12 asked.
  - A vision model judges the same pairs by the rubric, and its agreement with the owner is measured before a round leans on it.
    - The review cited agreement between people and vision models of 0.4 to 0.6 from summaries it did not read in full.
    - It also found that models mix up whether a picture is right with whether it looks good.
  - A frozen set of diagrams that agents drew gives the pairs of before and after that a model screens at each change.
    - The 20 fixtures are small and made by hand, and the 2000 fuzz seeds are counted and never looked at.
  - The rubric's pictures and the frozen set are made once `grafical` is tuned, as a challenge it can meet with effort.
- found: the owner, talking through a vision model as a first screen, 2026-11-13
- touches:
  - [14. A picture is judged by how it reads](../DESIGNS.md#14-a-picture-is-judged-by-how-it-reads)
  - [F7.2: Guides](../features/F7-help.md#f72-guides)
  - [F7.2.1: A check before stopping](../features/F7-help.md#f721-a-check-before-stopping)
  - [F5.3.10: The faults a reader meets](../features/F5-checking.md#f5310-the-faults-a-reader-meets)
- next: [How the model's screening works](TODO.md#p2discussion-how-the-models-screening-works), a discussion in TODO

## I79: Every kind of diagram in a round

- type: bench
- why: Each kind of diagram that a guide covers is drawn in a round from its loose prompt, so that the hardest pictures are measured kind by kind.
  - The prompts: `order-states` · `refund-flow` · `checkout-dependencies` · the public brief with groups · `laptop-swimlane` · `steps-data-flow` · `delivery-events` · `booking-c4` · `photo-cloud` · `catalog-deployment`.
- found: the roadmap's CP8.5: Every kind of diagram, merged on 2026-11-13

## I81: A shape is one file and a type of node is data

- type: refactor
- why: A shape is reached only through a type of node, so a new shape or a new built-in type is written in many places.
  - Decision 149 "The code is cut by five concepts: element, shape, class, theme and layout" sets the cut on 2026-11-26: a shape states its own facts and names no type, and a built-in type is a `<type>` block of a built-in stylesheet that names its shape.
  - Done on 2026-11-26 at `6823faf0`: the shapes are a part of their own in `src/shapes/` that names no type of node, with their sizes beside them.
    - Each shape says whether it has one size and a slot left of its text, so `FIXED_SIZE` and `NO_LEFT_SLOT` are gone.
    - `pnpm bench diff 7829fc9d --seeds 200` laid out 20 fixtures and 200 fuzz seeds with 0 changed, and the SVG of every fixture kept its bytes.
  - Done on 2026-11-26 at `48040f4a`: a built-in type of node is a `<type>` block of the built-in default stylesheet that names its shape, and the theme holds each type's shape with its paint.
    - `NODE_KINDS` · `KIND_SHAPE` · `SHAPE_KINDS` are gone, and the layout, the checks and the operations ask the theme which types of node there are and which shape each draws.
    - A drawn node carries its shape and its paint, so the renderer and the checker look nothing up by a type's name.
    - A stylesheet of the agent's adds no type and gives none another shape, and it sets a radius only on a type that draws the round shape.
    - The old and the new command line print the same bytes on the 20 fixtures, and 200 fuzz seeds keep their SVG.
  - Done on 2026-11-26 at `4f7fc680`: a type of the diagram's own that names a shape keeps the paint and the dash of the built-in type it starts from.
    - It had been drawn as the built-in type of that shape: one with the base `queue` and the shape `cylinder` in the paint of `store`, and one with the base `external` without its dash.
    - Only such pictures changed: `pnpm bench diff 48040f4a --seeds 200` laid out 20 fixtures and 200 fuzz seeds with 0 changed.
    - Evidence: `plan/evidence/own-type-shape.png`, five such types before and after.
    - Next: the owner looks at the picture.
  - Done on 2026-11-26 at `302e5d2a`: the built-in types of edge and of group are data of the stylesheet too.
    - Every built-in type says what it is a type of with `base`, as a type of the diagram's own does: `base: @node` · `base: @edge` · `base: @group`.
    - A type of edge that draws no arrowhead says `head: off`, and `boundary` is a type of group with a dash.
    - `EDGE_KINDS` · `GROUP_KINDS` · the line style of each type of edge by name · the comparisons with `link` and `boundary` are gone.
    - The old and the new command line give the same bytes for 211 of 212 answers and files of a script of type commands, where the last prints its own folder, and 200 fuzz seeds draw the same SVG.
  - A type is read as one chain, as the owner chose on 2026-11-26: a type of the diagram's own, the built-in type it starts from and the type the engine itself knows at the end, such as `db` · `store` · `node`.
    - A built-in type such as `store` stays ready-made, and it is the result of what it inherits and what it changes, which no code knows by name.
    - The chain had been read in two halves: the built-in half when a stylesheet is read and the diagram's own half at layout, with a function of its own for a shape · a paint · a dash · a head · a look.
    - Done on 2026-11-26 at `4685c751`: a node, an edge and a group hold one `type`, as their block does, and `builtInType` in `src/objects/classes/type.ts` reads a type's chain to the built-in type at its end.
      - `show --json` prints `type`, and a refusal's fact that names an object's type is `type` where it was `kind`.
      - A file whose type ends in a built-in type of another sort is refused with the type as written, such as `db`, where it named the built-in type `initial`.
    - Done on 2026-11-27 at `4729d485`: one function reads a type's shape, radius, dash and head from the nearest type of its chain that states it, and a type of the diagram's own states every attribute a built-in type of its sort states, as decision 151 "The file and the model in the code are one thing in two forms" records.
      - `type --set` takes `--radius` · `--dash` · `--head`, and `round` is no shape: `state` is a box with a radius in every built-in stylesheet.
      - A stylesheet of the agent's may set a radius on any type of node.
      - A `<type>` block of a file that holds an attribute its sort's types do not take is refused, where it had been read.
      - A change of a type that leaves an edge with arrowheads at both ends on a type with none is refused as `both-on-link`.
      - The SVG of the 20 fixtures under the four stylesheets and of 200 fuzz seeds kept its bytes, and `pnpm bench routes` found 0 cases better and 0 worse.
    - Still read apart: a type's look in `typeLook` of `src/theme/look.ts`, since it ranks below `like` and the styles.
    - A cylinder, a dot and a ring draw no dash, so a dash on a type of one of those shapes draws nothing and is not refused.
  - The help and the guides of the command line list the types by hand, and three lists in `src/objects/issues.ts` name the built-in types for the words agents guess.
  - The refusal `both-on-link` keeps its name and its sentence about a link, while it holds for any type with no arrowhead.
- found: a survey of the code, 2026-11-20
- touches:
  - [F1.1.1: Types and shapes](../features/F1-elements.md#f111-types-and-shapes)
  - [F1.1.9: More shapes](../features/F1-elements.md#f119-more-shapes)

## I82: One registry of the sorts of object

- type: refactor
- why: The sorts of object are listed in about 20 places of the code, and none of them is the source.
  - Four lists say which sort an ID names: `everyId` in `src/operations/schema.ts` · `SORTS` in `src/operations/apply/shared.ts` · `kindsOf` in `src/pipeline/pipeline.ts` · `showObject` in `src/cli/show.ts`.
  - The nouns of the command line are listed twice: in `src/cli/nouns/index.ts` and in `src/cli/surface.ts`.
  - Ten files import the file of each sort, among them `src/operations/ops.ts` · `src/objects/io.ts` · `src/operations/apply/index.ts` · `src/operations/diff/index.ts`.
  - A label, a note, a mark and a legend entry are facts of their owner under names that differ by sort, so the registry has to hold a part that a sort owns.
  - The order of a difference across the sorts is behaviour of the whole diagram and stays code.
- found: a survey of the code, 2026-11-20

## I83: Each sort is turned into geometry in one place

- type: refactor
- why: The layout and the checker ask one question of the objects in many lists of sorts, and the lists do not agree.
  - About 15 lists say what is solid, what is a border and which text an edge may not cross, in `src/check/boxes.ts` · `src/layout/stages/` · `src/render/edge.ts`.
    - A text of a cell is solid in `solidsOf` and missing from `roomOf`, which a rounded corner keeps off.
    - A lane's frame is in `bordersOf` and missing from `regionFrames`.
  - The search for the first clear place along a run is written about 6 times.
  - A text of a cell and an edge's end at a bar are each handed on as a made-up node of the type `service` and told apart again later.
  - The router names no type of node and no shape, and what closes its way is built in `forbidden` of `src/layout/stages/bars.ts`.
  - The stages hand on one object that grows to about 100 fields, which I22: One context for the layout's stages is to end.
  - One write places the nodes by steps and builds the column grid several times, which I65: Where nodes land is found once for each write is to end.
  - A list that changes may change pictures, and the owner sees each such change with its picture before and after.
- found: four surveys of the code, 2026-11-20

## I84: A type of diagram has fixed places

- type: refactor
- why: A type of diagram is to bring its own regions, cells and layout at fixed places and share the rest, as decision 148 says, and today nothing parts what belongs to a layered diagram.
  - 69 files of `src` read a diagram's layers: 33 of the model · 25 of the layout · 5 of the command line · 4 of the checker · 2 others.
  - A diagram has no type in the code, and `Diagram.layers` is required.
  - About 1,800 lines of the router work on plain geometry, and about 2,900 on layers and gutters by their numbers.
  - The drawn picture requires layers, and a blocked label names its gutters.
  - Decision 049 "An optional type sets the diagram's space" names what a type gives a meaning: a place across · a place down · an edge · a frame around nodes.
  - That nodes and edges are shared by every type is an assumption until a second type is built.
- found: four surveys of the code, 2026-11-20
- touches: [F8: Diagram types](../features/F8-diagram-types.md)

## I85: A loaded diagram is one value

- type: refactor
- why: Reading a diagram's stylesheet and the pictures of its marks fills tables that the layout, the checker and the renderer read behind their arguments.
  - `provideStylesheet` fills a table in `src/theme/themes.ts`, and `themeOf` reads it from 6 places outside the looks.
  - `provideMarkImage` fills one in `src/render/mark.ts`, and a mark whose picture nobody provided draws nothing.
  - The built-in stylesheets are read from disk when `src/theme/themes.ts` loads, so the SVG writer imports a module that reads files.
- found: reading the path of a write, 2026-11-20

## I86: A weight level is checked in one place

- type: refactor
- why: Whether a stylesheet knows a weight level is judged twice: by the model when an operation sets one, and by `unknownWeights` of `src/theme/themes.ts` when a file is loaded and after every operation.
  - The second is the fifth check of a whole diagram, and its number is the constant `WEIGHTS` in `src/pipeline/in-file.ts`, apart from the model's list of the first four.
- found: reading the path of a write, 2026-11-20

## I89: A node placed by steps drawn off the cell its steps name

- type: fix
- why: A node placed by steps can be drawn a column away from the cell its steps name, and neither the write nor `check --all` says so.
  - Fuzz seed 1948 places `n8` one layer up and two columns right of `n2`, which stands in column 4.
  - The check of steps finds `n8` in column 6 on a grid without the texts of cells, and the write passes.
  - The grid the picture is drawn from holds every text of a cell, and the text `tx0` takes column 6 in another layer.
  - On that grid `n8` stands in column 7, and its own check of steps finds `step-blocked`.
  - The picture draws `n8` under `n0` at the x of column 7, where its steps name the x of `tx0`.
  - It holds on `main` at `5c235f11` and on the branch of I65: Where nodes land is found once for each write.
  - On that branch 204 of 2000 fuzz seeds build two different grids, and in 1 of them the grid drawn refuses what the grid checked lets pass.
  - The engine draws a place the agent did not state.
- found: comparing the grid the steps are checked on with the grid the picture is drawn from, 2026-11-27
- touches:
  - [F2.5: Steps from another node](../features/F2-layout.md#f25-steps-from-another-node)
  - [2. Places are facts, never coordinates](../DESIGNS.md#2-places-are-facts-never-coordinates)
  - [6. Every write is checked, and each defect has an owner](../DESIGNS.md#6-every-write-is-checked-and-each-defect-has-an-owner)
- next: the work of I65: Where nodes land is found once for each write, which checks the steps on the grid the picture is drawn from

## I90: The tests lean on long sweeps and on the clock

- type: test
- why: `pnpm test` spends most of its time in a few sweeps over random diagrams and holds time limits, so it is slow and fails when other work fills the machine.
  - The owner held on 2026-11-27 that the tests should not lean on such long tests.
  - On 2026-11-27 on `main` at `bc629c9e` its 1119 tests took 539 s of test time in about 70 s on the clock.
  - 61 tests of 1 s or more took 496 s of it, and the other 1058 took 43 s.
  - Five sweeps over random diagrams took 246 s:
    - `the diff of 60 random diagrams replays line by line through every write's checks` of `test/fuzz/replay.test.ts` took 57.7 s.
    - `replays to the same file, between any two diagrams and from nothing` of `test/operations/diff.test.ts` took 56.6 s.
    - `holds random diagrams with nothing lost` of `test/objects/grafical-format.test.ts` took 54.6 s.
    - `100 random diagrams have no engine-owned defect` of `test/fuzz/fuzz.test.ts` took 39.9 s.
    - `finds nothing in grafical's pictures of the fixtures and of random diagrams` of `test/bench/geometry.test.ts` took 37.0 s.
  - Each failure on time alone asks the owner's leave to run the tests again.
  - On 2026-11-27 at a load average of 34 these 3 failed on time alone:
    - `lays out 50 nodes and 70 edges in under 30 ms, 100 ms on Linux` of `test/layout/layout.alignment.test.ts` took 35.1 ms.
    - `finds nothing in grafical's pictures of the fixtures and of random diagrams` of `test/bench/geometry.test.ts` ran past its limit of 60 s.
    - `100 random diagrams have no engine-owned defect` of `test/fuzz/fuzz.test.ts` ran past its limit of 60 s.
  - None of the 3 found a wrong answer.
  - A worker saw the first fail in 2 of 5 full runs the same day at 31.1 ms.
  - A test of the viewer fails at times too, as [Why a test of the viewer fails at times](TODO.md#p2discussion-why-a-test-of-the-viewer-fails-at-times) records.
- found: running the tests of the branch of I65: Where nodes land is found once for each write, 2026-11-27
- next: the owner agrees where the sweeps and the time limits go

## I91: The test command runs the fuzz tests it leaves out

- type: test
- why: `pnpm test` passes `--exclude 'test/fuzz/**'` and still runs `test/fuzz/fuzz.test.ts` and `test/fuzz/replay.test.ts`, which `pnpm fuzz` runs again.
  - The vitest JSON report of `pnpm test` on 2026-11-27 lists both files.
  - The two took 97.6 s of its test time.
  - The cause is not known and is a guess: the pattern may be read against `--dir test` and so never match.
- found: ranking the tests by their time, 2026-11-27
