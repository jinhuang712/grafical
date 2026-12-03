# Designs

An agent's operations go in, a checked diagram file and a picture come out, and facts and counts go back. This is the shape between: the commitments every design change must meet. Why `grafical` sees diagrams this way is in [PHILOSOPHY.md](PHILOSOPHY.md). How its parts fit is in [ARCHITECTURE.md](specs/ARCHITECTURE.md).

`grafical` is designed around 16 guidelines:

1. **Operations are the only way a diagram changes:** every change is a named and checked operation
2. **Places are facts, never coordinates:** a place is a layer or an order or a column and never a position
3. **The engine never chooses for the agent:** what a fact can say is the agent's to say
4. **A change keeps every fact it does not name:** the layout is computed again and positions may shift
5. **The engine routes every edge, in plain forms:** edges run through the gaps in a few plain forms the eye can follow
6. **Every write is checked, and each defect has an owner:** a defect fails the write when the agent can fix it
7. **A refusal gives the facts, and the agent writes the fix:** `grafical` states what went wrong and never writes the fix
8. **Answers are data a script can read:** every answer is records in one grammar, and never advice
9. **The same file gives the same picture on any machine:** nothing depends on the host
10. **What `grafical` cannot fully read, it refuses:** a file is read whole or refused
11. **Looks are free, while shape and dash follow the type:** colors and widths take any value while the type sets the shape
12. **The command line comes first, and it holds all an agent needs:** an agent learns `grafical` from its answers while it draws, and inspects its work by commands
13. **One shortest way for each situation:** a form that only repeats another is removed
14. **A picture is judged by how it reads:** a reader sees the structure first, and a count never proves a picture good
15. **A simple diagram needs no setting:** every attribute has a good default, and the common changes come ready-made
16. **Every answer names what can come next:** the commands and pages that can follow, by name and never as a choice

## 1. Operations are the only way a diagram changes

Every change is a named operation, such as `node --set`, applied to a diagram file that nobody edits by hand. A file written whole again changes parts nobody asked about, while an operation changes the facts it names and is checked before anything is written. One command is one operation and writes on its own. An object takes the ID the caller gives and otherwise one the engine makes, no two objects share one, and an ID never changes. A file changed any other way, by hand or by a merge, is read under the same checks and refused when it fails them. Cost: every new ability needs an operation, a chain of commands that stops halfway leaves the changes it made, and a command with no ID run twice makes two objects.

**Ask:** Does this change go through a named operation that is checked before anything is written?

- **Stance:** [What does a change do?](PHILOSOPHY.md#what-does-a-change-do)
- **Decisions:**
  - [001. Operations over whole-file rewrites](specs/decisions/001-operations-over-whole-file-rewrites.md)
  - [009. Git as the history](specs/decisions/009-git-as-the-history.md)
  - [105. One command is one write, and running it twice changes nothing](specs/decisions/105-one-command-is-one-write-and-running-it-twice-changes-nothing.md)
  - [141. An object takes the agent's ID and otherwise one the engine makes](specs/decisions/141-an-object-takes-the-agent-s-id-and-otherwise-one-the-engine-makes.md)
- **How it works:** [The operations](specs/operations.md)

## 2. Places are facts, never coordinates

A node's place is its layer, its order in the layer, its group, its lane, its column or an alignment. Coordinates are the work models get wrong, and they go stale when anything around them moves. A place is a fact when it is stated against something the diagram names, so it holds when that thing moves or grows: a label's fraction along its region's side is a fact, and a position on the canvas is not. How far apart things sit comes from margins and gaps in pixels on the 4 px grid, set on an object or in the styles it marks, and never as a position. A node's size is a step or a multiple of it. Cost: an agent moves one node only by a relation to something the diagram names, and every new need for placement becomes a new fact.

**Ask:** Does this ask the agent for a position on the canvas, a node's size in pixels or a bend point?

- **Stance:** [What may the agent set?](PHILOSOPHY.md#what-may-the-agent-set)
- **Decisions:**
  - [002. Facts over coordinates](specs/decisions/002-facts-over-coordinates.md)
  - [003. Layers unseen, groups as systems](specs/decisions/003-layers-unseen-groups-as-systems.md)
  - [027. Columns beside layers](specs/decisions/027-columns-beside-layers.md)
  - [106. Styles set spacing as CSS does, and a later style wins](specs/decisions/106-styles-set-spacing-as-css-does-and-a-later-style-wins.md)
  - [080. A node's width and height take a multiple of its size](specs/decisions/080-a-node-s-width-and-height-take-a-multiple-of-its-size.md)
  - [152. An agent states relations, and the engine turns them into cells of its grid](specs/decisions/152-an-agent-states-relations-and-the-engine-turns-them-into-cells-of-its-grid.md)
  - [153. Where a thing sits is said by seven relations, each held exactly](specs/decisions/153-where-a-thing-sits-is-said-by-seven-relations-each-held-exactly.md)
  - [084. A region's label sits at a fraction of a side](specs/decisions/084-a-region-s-label-sits-at-a-fraction-of-a-side.md)
- **How it works:** [Placement](specs/placement.md)

## 3. The engine never chooses for the agent

The engine never adds, drops, merges or reorders what the agent stated, and never picks a fact for it: every layer, order, group and place is stated. Whatever a fact can say is the agent's, down to a node's size and the room around it, and what the agent leaves unsaid there takes a default that the engine does not improve on. The engine does the dirty work that takes a coordinate, which is positions, routes and the seats of text, and reports facts. Cost: a diagram stays as cluttered and as crowded as the agent made it, and `grafical` only reports counts.

**Ask:** Does the engine pick, default or repair a structural choice the agent did not state, or add room that no fact asked for?

- **Stance:** [Who owns what?](PHILOSOPHY.md#who-owns-what)
- **Decisions:**
  - [134. A fact is the agent's and a coordinate is the engine's](specs/decisions/134-a-fact-is-the-agent-s-and-a-coordinate-is-the-engine-s.md)
  - [033. The agent states every order](specs/decisions/033-the-agent-states-every-order.md)
  - [032. Who chose is punished](specs/decisions/032-who-chose-is-punished.md)
  - [013. Curation stays with the agent](specs/decisions/013-curation-stays-with-the-agent.md)
  - [061. A text the engine seats moves no node and no edge](specs/decisions/061-a-text-the-engine-seats-moves-no-node-and-no-edge.md)
  - [102. Routing trouble that placement can fix is the agent's](specs/decisions/102-routing-trouble-that-placement-can-fix-is-the-agent-s.md)
- **How it works:**
  - [Placement](specs/placement.md)
  - [The operations](specs/operations.md)

## 4. A change keeps every fact it does not name

The layout is computed again from the facts after every write, and positions are never stored. An operation changes the facts it names, and every other layer, order, group, lane and alignment stays, so a reader who learned a diagram's structure never has to learn it again because of a change elsewhere. What cannot stay without a named fact goes with it, such as the edges of a removed node, and the answer names each. Cost: every write pays for a full layout, and a column grid solved again can move nodes sideways in layers the change did not touch.

**Ask:** Does any fact change that the operation did not name?

- **Stance:** [What does a change do?](PHILOSOPHY.md#what-does-a-change-do)
- **Decisions:**
  - [004. Layout computed again on every change](specs/decisions/004-layout-computed-again-on-every-change.md)
  - [024. Same file exact, same facts mostly](specs/decisions/024-same-file-exact-same-facts-mostly.md)
  - [072. A change keeps the structure and positions may shift](specs/decisions/072-a-change-keeps-the-structure-and-positions-may-shift.md)
- **How it works:** [Placement](specs/placement.md)

## 5. The engine routes every edge, in plain forms

Edges run through the gaps between layers and nodes, and how an edge is drawn over its route is a look. The engine searches each route and picks its ports, tracks and bundles, and no operation can name a coordinate. A side, a passage, a fraction of the way and a multiple of a detour are the engine's unless the agent states them, and what the engine is left to choose it owes drawn well and not only right. It draws each thing in a few plain forms: where the facts leave none, the write is refused if the picture would hide something, and reported if it only costs. Cost: an agent steers an ugly edge only by facts, and each new way to steer it binds the router.

**Ask:** Does this hand the agent a coordinate, or draw a crooked form to make the facts fit?

- **Stance:** [Who owns what?](PHILOSOPHY.md#who-owns-what)
- **Decisions:**
  - [134. A fact is the agent's and a coordinate is the engine's](specs/decisions/134-a-fact-is-the-agent-s-and-a-coordinate-is-the-engine-s.md)
  - [005. Our own gap router](specs/decisions/005-our-own-gap-router.md)
  - [019. Edges meet any side](specs/decisions/019-edges-meet-any-side.md)
  - [015. Edges that end at containers](specs/decisions/015-edges-that-end-at-containers.md)
  - [023. Fan-outs of three bundle](specs/decisions/023-fan-outs-of-three-bundle.md)
  - [065. Unreadable is refused and costly is reported](specs/decisions/065-unreadable-is-refused-and-costly-is-reported.md)
  - [058. An agent may state the side of an edge](specs/decisions/058-an-agent-may-state-the-side-of-an-edge.md)
  - [059. Edges may be drawn square or round](specs/decisions/059-edges-may-be-drawn-square-or-round.md)
  - [095. A good route is one the eye can follow](specs/decisions/095-a-good-route-is-one-the-eye-can-follow.md)
  - [096. An edge is steered by facts and never by coordinates](specs/decisions/096-an-edge-is-steered-by-facts-and-never-by-coordinates.md)
  - [097. The router draws clean edges and the agent makes their room](specs/decisions/097-the-router-draws-clean-edges-and-the-agent-makes-their-room.md)
  - [156. What a drawn thing keeps off follows where its place comes from](specs/decisions/156-what-a-drawn-thing-keeps-off-follows-where-its-place-comes-from.md)
- **How it works:**
  - [Routing](specs/routing.md)
  - [Text placement](specs/labels.md)

## 6. Every write is checked, and each defect has an owner

A defect the agent can fix fails the write and changes nothing. A defect only the engine can avoid is an engine bug: the write goes ahead, and only `grafical check --all` reports it. A warning states a condition that can be measured, such as a label with under 8 px of room on two sides, and judges nothing. A write reports a warning when it brings or clears one. A warning that sounds on a picture with nothing to mend costs the agent a choice with no difference behind it, so a warning is kept only where an agent would act on it. Cost: an engine bug can reach a picture without the agent knowing, so a fuzz test must keep looking for them.

**Ask:** Who can fix this defect, the agent or the engine, and does the write say so? Would a new warning sound on a picture that is right?

- **Stance:** [Who owns what?](PHILOSOPHY.md#who-owns-what)
- **Decisions:**
  - [008. Defects owned by who can fix them](specs/decisions/008-defects-owned-by-who-can-fix-them.md)
  - [108. An answer says what happened, and a write reports only what it changed](specs/decisions/108-an-answer-says-what-happened-and-a-write-reports-only-what-it-changed.md)
  - [036. Composition counts](specs/decisions/036-composition-counts.md)
  - [121. A warning states a measured condition and judges nothing](specs/decisions/121-a-warning-states-a-measured-condition-and-judges-nothing.md)
- **How it works:** [The checker](specs/checks.md)

## 7. A refusal gives the facts, and the agent writes the fix

When `grafical` refuses a write, it says what went wrong, what caused it and which commands could change it. It never writes the fixed command for the agent, because choosing the fix is the agent's work. Cost: the agent spends a step working out the fix from the facts.

**Ask:** Can the agent find the fix from this refusal alone, without `grafical` writing it?

- **Stance:** [How does it learn the tool?](PHILOSOPHY.md#how-does-it-learn-the-tool)
- **Decisions:**
  - [047. Refusals say what happened and which commands can change it](specs/decisions/047-refusals-say-what-happened-and-which-commands-can-change-it.md)
  - [043. Help for the tool, guides for best practice](specs/decisions/043-help-for-the-tool-guides-for-best-practice.md)
- **How it works:** [How `grafical` answers](specs/answers.md)

## 8. Answers are data a script can read

`grafical` answers in one grammar: an outcome word, records of fixed keys and values, and a block for each problem. It never answers in sentences of advice, since an agent would have to parse English to find a number, and advice decides what is the agent's to decide. The one sentence it prints is the fixed description of a problem's code. Cost: `grafical` never says what looks wrong, so the agent judges the picture itself, from the records and by looking.

**Ask:** Could a script read this answer without parsing English?

- **Stance:** [How does an agent learn `grafical`?](PHILOSOPHY.md#how-does-an-agent-learn-grafical)
- **Decisions:**
  - [022. Records over prose](specs/decisions/022-records-over-prose.md)
  - [099. An agent checks its own picture against a list](specs/decisions/099-an-agent-checks-its-own-picture-against-a-list.md)
- **How it works:** [How `grafical` answers](specs/answers.md)

## 9. The same file gives the same picture on any machine

Under one version of `grafical`, the same file and stylesheet give the same SVG bytes and PNG pixels, so a picture can be reviewed, compared and trusted to come back the same. Nothing depends on the host: not its fonts, locale, clock or the order of an unordered collection. Text is measured from bundled fonts, never from the system. Cost: the fonts are bundled, about 2.75 MB per weight for the Chinese subset, every list keeps a fixed order, and a character outside the subset is a defect the agent must fix.

**Ask:** Does anything here depend on the machine it runs on?

- **Stance:** [What does a change do?](PHILOSOPHY.md#what-does-a-change-do)
- **Decisions:**
  - [006. Bundled fonts](specs/decisions/006-bundled-fonts.md)
  - [007. Our own SVG writer](specs/decisions/007-our-own-svg-writer.md)
  - [024. Same file exact, same facts mostly](specs/decisions/024-same-file-exact-same-facts-mostly.md)
- **How it works:**
  - [The text measurer](specs/text.md)
  - [The renderer](specs/rendering.md)

## 10. What `grafical` cannot fully read, it refuses

A file of a newer format, a field the schema does not know, a mark file that changed and a missing stylesheet all fail the load. Nothing is half read, since a picture drawn from part of a file says something its facts do not. The file records its format version, and after the first release the format only grows: a field may be added, but changing or removing one needs a new major version. Cost: an older `grafical` cannot open a newer file, and old fields keep their meaning forever.

**Ask:** Does an old file keep its meaning, and does an unreadable file fail loudly instead of being guessed at?

- **Stance:** [What does a change do?](PHILOSOPHY.md#what-does-a-change-do)
- **Decisions:**
  - [001. Operations over whole-file rewrites](specs/decisions/001-operations-over-whole-file-rewrites.md)
  - [085. A diagram is objects with attributes and relations](specs/decisions/085-a-diagram-is-objects-with-attributes-and-relations.md)
  - [086. The file is blocks of attributes, and a reference carries @](specs/decisions/086-the-file-is-blocks-of-attributes-and-a-reference-carries.md)
  - [025. Marks of any kind](specs/decisions/025-marks-of-any-kind.md)
  - [104. A stylesheet is a .grafical file, and the built-in ones form a library](specs/decisions/104-a-stylesheet-is-a-grafical-file-and-the-built-in-ones-form-a-library.md)
- **How it works:** [The .grafical file](specs/grafical-file.md)

## 11. Looks are free, while shape and dash follow the type

Any object may take any color, a mark may be any emoji, text or file, and an edge may take any width from 0.5 to 8 px, since no look can break a place. Where a look comes from follows one fixed order, and `show` names the source of each value. A node's shape and the dash of an edge or a group's frame come from its type, so that a reader can trust them. Cost: two diagrams can look different, the legend has to say what a color, a width or a mark means, and a look a team shares lives in a second file.

**Ask:** Is this a look the agent may choose freely, a shape or a dash that a reader must trust, or a place that must stay a fact?

- **Stance:** [What may the agent set?](PHILOSOPHY.md#what-may-the-agent-set)
- **Decisions:**
  - [025. Marks of any kind](specs/decisions/025-marks-of-any-kind.md)
  - [026. Edge weights](specs/decisions/026-edge-weights.md)
  - [104. A stylesheet is a .grafical file, and the built-in ones form a library](specs/decisions/104-a-stylesheet-is-a-grafical-file-and-the-built-in-ones-form-a-library.md)
  - [034. The legend says only what the agent named](specs/decisions/034-the-legend-says-only-what-the-agent-named.md)
  - [125. A legend is a grid beside the title unless the agent states otherwise](specs/decisions/125-a-legend-is-a-grid-beside-the-title-unless-the-agent-states-otherwise.md)
  - [089. An object names the styles it uses](specs/decisions/089-an-object-names-the-styles-it-uses.md)
  - [092. `like` follows an object's look and nothing else](specs/decisions/092-like-follows-an-object-s-look-and-nothing-else.md)
  - [109. Every attribute of a style may be set on the object itself](specs/decisions/109-every-attribute-of-a-style-may-be-set-on-the-object-itself.md)
  - [111. An attribute means the same on every object it fits](specs/decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)
  - [088. A type sets a shape and a dash, and one object cannot change them](specs/decisions/088-a-type-sets-a-shape-and-a-dash-and-one-object-cannot-change-them.md)
- **How it works:**
  - [The theme](specs/theme.md)
  - [The renderer](specs/rendering.md)

## 12. The command line comes first, and it holds all an agent needs

Every operation is a command, and every write reports what it changed, so that the agent need not read the diagram again. An agent learns `grafical` while it draws: each answer says what its step did, and commands let it inspect the picture, its facts and what a change would do before it is made. The help gets it started and the guides are there when it wants one, and it needs nothing outside the command line. It reads a diagram through `show`, never the file. `show` gives whatever the picture shows and as much of the rest of the file as it can, and never a coordinate or the engine's inner workings. An MCP server may wrap the same operations later. Cost: every command pays for a process start of its own, `show` grows with everything `grafical` draws, and each new thing an agent may want to see needs a command that shows it.

**Ask:** Can an agent do this, learn how and see the result from the command line alone?

- **Stance:** [How does an agent learn `grafical`?](PHILOSOPHY.md#how-does-an-agent-learn-grafical)
- **Decisions:**
  - [137. An agent learns from the tool's answers and its own looking, before the help and the guides](specs/decisions/137-an-agent-learns-from-the-tool-s-answers-and-its-own-looking-before-the-help-and-the-guides.md)
  - [043. Help for the tool, guides for best practice](specs/decisions/043-help-for-the-tool-guides-for-best-practice.md)
  - [143. A guide guides and is no manual](specs/decisions/143-a-guide-guides-and-is-no-manual.md)
  - [107. Every noun is changed by `--set`, `--move` and `--remove`](specs/decisions/107-every-noun-is-changed-by-set-move-and-remove.md)
  - [117. `show` gives what the picture shows and never the engine's inside](specs/decisions/117-show-gives-what-the-picture-shows-and-never-the-engine-s-inside.md)
- **How it works:**
  - [Architecture](specs/ARCHITECTURE.md)
  - [How `grafical` answers](specs/answers.md)

## 13. One shortest way for each situation

In one situation an agent has one shortest way to do a thing, since a choice with no difference behind it costs a thought and is one more thing to get wrong. Making an element and changing it later share `--set`, so one form states a fact either way. A value set on one object and a style marked on many are each the shortest in their own situation. Cost: a convenient short form goes when it repeats another, and every new command must name the situation it serves.

**Ask:** Is there already a way to do this in the same situation, and which of the two is shorter?

- **Stance:** [What does a choice cost an agent?](PHILOSOPHY.md#what-does-a-choice-cost-an-agent)
- **Decisions:**
  - [070. One shortest way for each situation](specs/decisions/070-one-shortest-way-for-each-situation.md)
  - [069. One name for each thing, and a name says what it is](specs/decisions/069-one-name-for-each-thing-and-a-name-says-what-it-is.md)
  - [043. Help for the tool, guides for best practice](specs/decisions/043-help-for-the-tool-guides-for-best-practice.md)
  - [109. Every attribute of a style may be set on the object itself](specs/decisions/109-every-attribute-of-a-style-may-be-set-on-the-object-itself.md)
- **How it works:** [Architecture](specs/ARCHITECTURE.md)

## 14. A picture is judged by how it reads

A reader sees the structure of a picture before following any edge, so a design serves that reading first. What the picture implies must be what the facts say, the shape must show at once, the places must say most of it and like things must look alike. Placing is the agent's and searching a route is the engine's, so a bad picture may be either's to fix. A count may show a fault and never shows a picture good, since a picture with no crossings can still read badly. The owner's eye judges `grafical`, and an agent judges its own picture against the same points. Cost: no script can pass a picture, so judging `grafical` takes the owner's look, and a change that improves every count may still be thrown out.

**Ask:** Can a reader see the structure before following an edge, and does the picture imply only what the facts say?

- **Stance:** [How does a reader see a diagram?](PHILOSOPHY.md#how-does-a-reader-see-a-diagram)
- **Decisions:**
  - [098. A picture is judged by how it reads](specs/decisions/098-a-picture-is-judged-by-how-it-reads.md)
  - [099. An agent checks its own picture against a list](specs/decisions/099-an-agent-checks-its-own-picture-against-a-list.md)
  - [144. The evaluation answers five questions, and the owner judges how good a picture is](specs/decisions/144-the-evaluation-answers-five-questions-and-the-owner-judges-how-good-a-picture-is.md)
  - [097. The router draws clean edges and the agent makes their room](specs/decisions/097-the-router-draws-clean-edges-and-the-agent-makes-their-room.md)
  - [095. A good route is one the eye can follow](specs/decisions/095-a-good-route-is-one-the-eye-can-follow.md)
  - [065. Unreadable is refused and costly is reported](specs/decisions/065-unreadable-is-refused-and-costly-is-reported.md)
- **How it works:**
  - [Placement](specs/placement.md)
  - [Routing](specs/routing.md)

## 15. A simple diagram needs no setting

Every attribute has a default that draws a simple diagram well, so an agent that states only layers, nodes and edges gets a picture it can keep. The common changes come ready-made, such as the style `compact` and the hue `#red`, so that the agent names a change and never makes up a value. Cost: every new attribute must come with its default and say whether its common use needs a style, and the built-in stylesheets grow and must stay readable on every ground.

**Ask:** Does a simple diagram draw well with this left unset, and does its common use come ready-made?

- **Stance:** [What does a weak model get?](PHILOSOPHY.md#what-does-a-weak-model-get)
- **Decisions:**
  - [136. A picture's floor and ceiling come before its cost](specs/decisions/136-a-picture-s-floor-and-ceiling-come-before-its-cost.md)
  - [014. Nodes sized to their text](specs/decisions/014-nodes-sized-to-their-text.md)
  - [106. Styles set spacing as CSS does, and a later style wins](specs/decisions/106-styles-set-spacing-as-css-does-and-a-later-style-wins.md)
  - [110. Built-in hues are color values, and each stylesheet draws them its own way](specs/decisions/110-built-in-hues-are-color-values-and-each-stylesheet-draws-them-its-own-way.md)
- **How it works:** [The theme](specs/theme.md)

## 16. Every answer names what can come next

Every answer ends with what can follow it: the commands that can come next and the pages that say more, by name. An agent learns `grafical` while it draws, and an answer that names where it can go opens ways the agent did not know it had, while the choice stays the agent's. A problem's block already names the commands that can change it, and every other answer does the same for what can follow it. Cost: every answer grows by a line or two that the agent carries, and each new command must state what can follow it.

**Ask:** Does this answer name what the agent can do next, without choosing for it?

- **Stance:** [How does an agent learn `grafical`?](PHILOSOPHY.md#how-does-an-agent-learn-grafical)
- **Decisions:**
  - [142. Every answer names what can come next](specs/decisions/142-every-answer-names-what-can-come-next.md)
- **How it works:** [How `grafical` answers](specs/answers.md)

Every other decision, such as how a layer without a node is drawn, is in [specs/decisions](specs/decisions/README.md).
