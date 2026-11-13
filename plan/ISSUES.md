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
│   └── I62: A node placed by steps vanishes on a text's cell
├── refactor
│   ├── I3: One declaration for each attribute
│   ├── I6: One function for each sort of fact of the drawing
│   ├── I21: The code's names as on the command line
│   ├── I22: One context for the layout's stages
│   ├── I23: Fewer repeated tries in the router
│   ├── I24: A name for the form's version
│   ├── I25: The model in memory holds objects as the file does
│   ├── I57: A name for a diagram's type
│   ├── I63: The operations of the model load one another
│   ├── I64: The column grid's builder in parts
│   ├── I65: Where nodes land is found once for each write
│   └── I66: The router's steps load one another
├── perf
│   └── I31: Cut the cost of a first draft
├── test
│   └── I73: A test that each built-in stylesheet reads on its ground
├── docs
│   ├── I28: What the check of 2026-11-09 left
│   ├── I40: Set the red line
│   ├── I52: Credit Twemoji
│   ├── I53: Pictures in the proposal
│   ├── I56: Install from npm
│   ├── I68: An issue for the alarms of each part of the code
│   └── I69: The sixteen points as a rubric a reader applies by looking
├── build
│   ├── I50: A package that can be published
│   ├── I51: Fix the font name tables
├── bench
│   ├── I1: Pages for the owner's verdicts
│   ├── I4: Count a round's commands
│   ├── I5: The first numbers
│   ├── I29: Measure the rate in a round
│   ├── I30: Find where Haiku's tokens go
│   ├── I32: What the first report run asked
│   ├── I35: Hand an agent a picture
│   ├── I36: Copy reference pictures
│   ├── I37: Measure the context added
│   ├── I38: Private reference brief
│   ├── I39: The other ways in a round
│   ├── I41: A state machine in a round
│   ├── I42: A flowchart in a round
│   ├── I43: A dependency graph in a round
│   ├── I44: The public brief with groups in a round
│   ├── I45: A swimlane in a round
│   ├── I46: A data flow in a round
│   ├── I47: An event flow in a round
│   ├── I48: A C4 diagram in a round
│   ├── I49: Infrastructure in a round
│   ├── I70: The owner's choices kept in pairs
│   ├── I71: A model judges pairs by the rubric
│   ├── I72: The model's agreement with the owner
│   ├── I74: A reflection that tells more
│   ├── I75: The reflections counted by nine tags
│   └── I76: A frozen set of diagrams that every change draws again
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
  - Related: decision 133 "One file for each sort of object in every part of the code".
- found: a review of the code, 2026-11-11 to 2026-11-12

## I4: Count a round's commands

- type: bench
- why: A part of `pnpm bench` counts every `grafical` call in a round's transcripts by command and flag at no cost.
  - It counts the refusals and the pairs of commands in a row too.
  - It also lists the commands and flags of the help that no call used.

## I5: The first numbers

- type: bench
- why: The counts of a round drawn with today's commands.
  - The last full round on 2026-10-18 used the old form: 434 calls led by `apply` with a batch file · `render` · `check` · `try`.
  - A round with today's commands costs money, so its total goes to the owner first.

## I6: One function for each sort of fact of the drawing

- type: refactor
- why: `drawing` in `src/check/drawing.ts` gathers the facts of the nodes · the edges · the legend · the totals in one function, 250 lines long on 2026-11-13.
  - The owner asked for it on 2026-11-12 ahead of the checkpoint's work, since the warnings for a reader's faults add their facts there.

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

## I22: One context for the layout's stages

- type: refactor
- why: Each stage hands the next all it holds, so a value one stage writes late can go stale in the next.
  - The owner asked for it on 2026-11-12 ahead of the layout's open work, since it stands in the way of every fix there.
  - The column grid's builder, which shares the same state through its closures, has an issue of its own: I64: The column grid's builder in parts.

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
  - The model holds the same number as `grafical`, a second name for one thing.
  - Related: decision 069 "One name for each thing, and a name says what it is".
- found: the owner reading how the diagram's attributes are declared, 2026-11-12
- touches: [F6.1.1: The object model](../features/F6-output.md#f611-the-object-model)
- next: the owner picks the name, such as `format-version`

## I25: The model in memory holds objects as the file does

- type: refactor
- why: The file is a flat list of objects, and the model in memory is not.
  - In the file a node names its layer, an order is a block of its own and so is an edge's label.
  - In memory a node sits in its layer's list, a node placed by steps sits in a second list and an edge carries its label in five fields.
  - So reading a file builds the nested object back and writing takes it apart, with code for each sort of object.
  - Related: decision 085 "A diagram is objects with attributes and relations".
- found: a review of the code, 2026-11-11 to 2026-11-12
- touches: [F6.1.1: The object model](../features/F6-output.md#f611-the-object-model)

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

## I29: Measure the rate in a round

- type: bench
- why: A round records the share of Haiku's calls that are refused.

## I30: Find where Haiku's tokens go

- type: bench
- why: Split a first draft's fresh tokens by what spent them.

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

## I37: Measure the context added

- type: bench
- why: A scan of the transcripts for the context each diagram adds.

## I38: Private reference brief

- type: bench
- why: The round on the private reference brief.

## I39: The other ways in a round

- type: bench
- why: A round draws each basic task as Mermaid and as SVG written directly, by the same model.

## I40: Set the red line

- type: docs
- why: The owner sets the multiple once a round has measured it.

## I41: A state machine in a round

- type: bench
- why: The prompt `order-states` in a round.

## I42: A flowchart in a round

- type: bench
- why: The prompt `refund-flow` in a round.

## I43: A dependency graph in a round

- type: bench
- why: The prompt `checkout-dependencies` in a round.

## I44: The public brief with groups in a round

- type: bench
- why: The public brief drawn with groups.

## I45: A swimlane in a round

- type: bench
- why: The prompt `laptop-swimlane` in a round.

## I46: A data flow in a round

- type: bench
- why: The prompt `steps-data-flow` in a round.

## I47: An event flow in a round

- type: bench
- why: The prompt `delivery-events` in a round.

## I48: A C4 diagram in a round

- type: bench
- why: The prompt `booking-c4` in a round.

## I49: Infrastructure in a round

- type: bench
- why: The prompts `photo-cloud` and `catalog-deployment` in a round.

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
  - The cause is read from the code and not yet shown apart: where a node placed by steps lands is found on a grid without the texts of cells, and the layout puts the texts in later.
- found: looking into how the model asks the layout, 2026-11-13
- touches:
  - [F2.5: Steps from another node](../features/F2-layout.md#f25-steps-from-another-node)
  - [F1.4: Texts](../features/F1-elements.md#f14-texts)
  - [3. The engine never chooses for the agent](../DESIGNS.md#3-the-engine-never-chooses-for-the-agent)

## I63: The operations of the model load one another

- type: refactor
- why: Nine files of `src/model/apply/` import one another at run time, so loading any of them loads all nine in an order no file states.
  - The file of a node's operations imports seven of the others, and five of those import it back.
  - A cycle inside the model made it fail as it loaded on 2026-11-11, as decision 133 "One file for each sort of object in every part of the code" records.
  - A script over the imports of `src/` on 2026-11-13 found this cycle and one in the router, and none between the parts.
- found: looking into how the model asks the layout, 2026-11-13

## I64: The column grid's builder in parts

- type: refactor
- why: `buildGrid` in `src/layout/grid/index.ts` is one function of 690 lines on 2026-11-13.
  - It holds 24 closures that share about 18 arrays read by index, and it casts 95 times with `as`.
  - It does two jobs: it gives every node its column, and it finds the model's errors of alignments · groups · steps.
  - No test calls it on its own, and the tests of the layout and the fuzz test reach it.
- found: a review of the code, 2026-11-12, measured again on 2026-11-13
- touches: [F2.1: Placing every node](../features/F2-layout.md#f21-placing-every-node)

## I65: Where nodes land is found once for each write

- type: refactor
- why: Five files find where each node lands on their own, some with the texts of cells and some without.
  - They are `src/model/schema.ts` · the checks in `src/layout/index.ts` · the layout · `src/check/index.ts` · `src/check/drawing.ts`.
  - A write on the fixture dispatch builds the column grid 4 times and places nodes by steps 11 times, and with one node placed by steps it builds the grid 17 times.
  - The three checks the model asks of the layout cost about a fifth of one layout: 3.8 ms against 14.8 ms on the fixture grocer, the median of 15 runs on one Mac.
  - I62: A node placed by steps vanishes on a text's cell is one result of places found in two ways.
  - With the places found once, the model reads them and calls no layout of its own, as a review of 2026-11-12 asked.
- found: looking into how the model asks the layout, 2026-11-13

## I66: The router's steps load one another

- type: refactor
- why: Six files of `src/layout/route/` import one another at run time: `assign` · `choose` · `gaps` · `plan` · `tracks` · `visits`.
  - Each of them reaches the other five again through the files it imports.
- found: a script over the imports of `src/`, 2026-11-13

## I68: An issue for the alarms of each part of the code

- type: docs
- why: Each part of `src/` with alarms gets an issue that clears them, in the next clean-up, as the owner agreed on 2026-11-13.
  - `test/code/alarms.txt` lists them since 2026-11-13: 27 functions over 100 lines · 7 files over 500 lines · 52 files with bare numbers.
  - An issue that already covers an alarm takes it, such as I64: The column grid's builder in parts.
- found: the owner, 2026-11-13

## I69: The sixteen points as a rubric a reader applies by looking

- type: docs
- why: The sixteen points of O2: A picture reads at a glance give each point a name and a good and a bad case in words, and two readers cannot apply them the same way.
  - The owner asked on 2026-11-13 for a rubric clear enough that a model knows how to judge a picture.
  - The owner chose the same day that the rubric has two kinds of item: a yes or no, such as whether a picture has a basic error or a crowded region · a score from 0 to 2, such as how good it looks.
  - The owner kept a first split on 2026-11-13, to be tuned when the rubric is built:
    - Yes or no: a basic error · a crowded region · the points 1 · 2 · 11 · 13 · 14.
    - A score: how good it looks · the points 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10 · 12 · 15 · 16.
    - The score means 0 a reader trips · 1 a reader follows with effort · 2 a reader takes it in at a glance.
  - The same points serve the owner's verdicts, the agent's check before stopping and the general guide.
  - Each point lacks a question answered by looking · where met ends and not met begins · a good and a bad picture.
  - Only point 3 has a pair of pictures today: the hand drawing and the render of `pyramid`.
  - Each of the nine faults the owner named on 2026-11-12 belongs to one point, and no list says which.
- found: the owner, talking through a vision model as a first screen, 2026-11-13
- touches:
  - [14. A picture is judged by how it reads](../DESIGNS.md#14-a-picture-is-judged-by-how-it-reads)
  - [F7.2: Guides](../features/F7-help.md#f72-guides)
  - [F7.2.1: A check before stopping](../features/F7-help.md#f721-a-check-before-stopping)
  - [F5.3.10: The faults a reader meets](../features/F5-checking.md#f5310-the-faults-a-reader-meets)

## I70: The owner's choices kept in pairs

- type: bench
- why: A model is measured against the owner's choices between two pictures, and no choice is kept as a pair today.
  - The pages of I1: Pages for the owner's verdicts set pictures side by side under blind letters.
  - The review of 2026-11-12 asked for about 100 pairs before an agreement means anything.
- found: the owner, talking through a vision model as a first screen, 2026-11-13
- touches: [14. A picture is judged by how it reads](../DESIGNS.md#14-a-picture-is-judged-by-how-it-reads)

## I71: A model judges pairs by the rubric

- type: bench
- why: A vision model judges the pairs the owner judged by the rubric, so that a round's pictures can be screened before the owner looks.
  - The review of 2026-11-12 cited agreement between people and vision models of 0.4 to 0.6 from summaries it did not read in full.
  - It also found that models mix up whether a picture is right with whether it looks good.
- found: the owner, talking through a vision model as a first screen, 2026-11-13
- touches: [14. A picture is judged by how it reads](../DESIGNS.md#14-a-picture-is-judged-by-how-it-reads)
- next: [How the model's screening works](TODO.md#p2discussion-how-the-models-screening-works), a discussion in TODO

## I72: The model's agreement with the owner

- type: bench
- why: A round leans on the model's screening only as far as the model agrees with the owner, so its agreement is measured on the owner's pairs.
- found: the owner, talking through a vision model as a first screen, 2026-11-13
- touches: [14. A picture is judged by how it reads](../DESIGNS.md#14-a-picture-is-judged-by-how-it-reads)
- next: [How the model's screening works](TODO.md#p2discussion-how-the-models-screening-works), a discussion in TODO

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

## I74: A reflection that tells more

- type: bench
- why: The owner wants the reflection an agent writes after a run to tell more, and may change how it asks again later.
  - Today it has four parts: how it drew · what it changed · where `grafical` got in the way · what it would draw with no limits.
  - Four tags of I75: The reflections counted by nine tags could come from the agent itself: how hard it was blocked · what it did instead · what it read · whether an answer helped.
- found: the owner, talking through the review's suggestions on the reflections, 2026-11-13
- next: the owner chooses what the reflection asks

## I75: The reflections counted by nine tags

- type: bench
- why: M1: Enough to say is read from the agents' own notes, and it has never been measured.
  - Each complaint or wish of a reflection takes nine tags, as the owner chose on 2026-11-13.
    - Read from its words: its kind · what it meets · how hard it blocked · what the agent did instead · what the agent read · whether an answer helped.
    - Taken from the run: the step · the kind of diagram · the model.
  - Its kind is one of these: no way to say it · not found · not understood · drawn wrong · reads badly · slow or costly.
  - The 49 reflections of the rounds before 2026-11-10 test the tagging and give no number, since they speak of a tool that has changed and of a reflection that will change.
- found: the review of 2026-11-12, agreed by the owner on 2026-11-13

## I76: A frozen set of diagrams that every change draws again

- type: bench
- why: Whether a change made the pictures better is asked at each change, and only counts answer it today.
  - The 20 fixtures are small and made by hand, and the 2000 fuzz seeds are counted and never looked at.
  - Diagrams that agents drew would show a change as a reader meets it.
  - A model screens the pairs of before and after first, and the owner looks at the pairs it is unsure of.
  - The owner chose on 2026-11-13 that it is made once `grafical` is tuned, as a challenge and no bar out of reach.
- found: the review of 2026-11-12, talked through on 2026-11-13
- touches: [14. A picture is judged by how it reads](../DESIGNS.md#14-a-picture-is-judged-by-how-it-reads)
