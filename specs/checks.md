# The checker

The checker looks at a laid-out picture and says what is wrong with it, without changing it and without advice. Every write runs it before the file is written, and `check` and `render` run it on the file as it is. `check` first runs the model's checks of the whole diagram, and a file they refuse is neither laid out nor looked at. What it finds falls into three kinds, by what each costs a reader: defects draw wrong, warnings state measured conditions, and counts only say how the picture is drawn. It lives in `src/check/`.

```text
laid-out picture
  ├── defects ──┬── owned by the agent ──> the write is refused
  │             └── owned by the engine ──> written, shown only by check --all
  ├── warnings ──> a write prints those it brings, check and render print all, never refused
  └── counts ────> the counts record, and the gutter records of show --drawn
```

## Defects and who owns them

Every defect has an owner: whoever can fix it. The agent owns a defect that a fact it stated caused, such as a label too long for its node, since only a change of facts can remove it. The engine owns one that it drew wrong where a plain form was there, such as an edge through a node.

A write with a defect the agent owns is refused and changes nothing. A defect the engine owns is an engine bug: the write goes ahead and the agent is not told, since no command of the agent's can change it. Only `grafical check --all` reports it, so that the tests and the benchmarks count it, and its `next` is always empty.

The defects the agent owns:

- `overflow`: text that does not fit: a node's text · a lane's label outside its head · a note over 4 lines.
- `missing-glyph`: a character neither bundled font can draw.
- `mark-covers`: a mark that covers text or another node.
- `wall-crossed`: an edge through a wall that does not allow it.
- `title-blocked`: a group's label or a column's heading that an edge comes near.
- `side-blocked`: a stated side that no route takes.
- `label-blocked`: a text with no clear place: an edge's label · a step's badge · a wall's label · a note's card.
- `bar-in-group`: a bar that crosses a group where it would cover the group's title.

Which things meet is asked of what each drawn thing is: solid, text, frame, line or space. Where two meet, the one placed later is at fault, and the layout places the fixed things first, then the edges, then the texts it seats. The meeting is reported once: a label placed on an edge drawn before it is a `label-collision`, and an edge across a text placed before it is a `text-crossing`.

The defects the engine owns:

- `node-overlap`: nodes that overlap.
- `edge-through-node`: an edge through a node or a text of a cell, its own end node included past its port.
- `group-intruder`: a node inside a group it is not in.
- `label-collision`: text that touches other text, a column's heading included.
  - An edge's label that lies on a node or on a bar is one too.
- `step-collision`: a badge that touches anything.
- `text-crossing`: an edge across text.
- `edge-overlap`: two edges that share a run of 8 px or more, so a reader cannot tell them apart.
  - Two unlabelled edges that leave one node in one style are a bundle, and never an overlap.
  - Nor is an overlap whose ends lie within 4 px of a node the two edges share.
  - An edge that runs 8 px or more along a frame's side and less than 8 px from it is one too, naming the frame.
- `lane-stray`: a node outside its lane.
- `needless-bend`: an edge between neighbouring layers that bends although one straight run would join it.

## When there is no plain form

The engine draws each thing in a few plain forms: an edge straight or with one or two bends, a label on or beside a run of its own edge, a title at its place, a note where the agent put it. When the facts leave no plain form, what happens depends on what drawing anyway would cost a reader.

Where drawing would hide something a reader needs, the write is refused as a defect the agent owns, and the refusal gives the facts the agent needs to change the diagram:

- An edge's label or a step's badge that no gutter on its way holds clear of the other edges is `label-blocked`.
  - The refusal names the edge, and the edges across the label as `across`.
  - It also names the borders the label crosses and the gutters it tried, each `<layer above>/<layer below>`.
  - Its `next` is `layer --move` · `node --set` · `node --move` · `edge --set`.
- A wall's label with no clear place along its wall is `label-blocked` with `is: wall`.
  - It names the wall and the edges and nodes in the way.
  - Its `next` is `node --move` · `wall --set`.
- A note's card with no clear place beside its target is `label-blocked` with `is: note`.
  - It names the target and the edges and nodes in the way.
  - Its `next` is `node --move` · `note --set` · `note --remove`.
- A group's label that an edge comes near is `title-blocked`, naming the group and the edges.
  - Its `next` is `node --move` · `edge --remove` · `label --set`.
  - A column's heading is too, and the refusal names the column and the edges.
  - A heading's `next` is `node --move` · `edge --remove` · `column --set` · `label --set`.
  - It also lists as `clear` the other places where no edge would come near, each found by laying the diagram out again.
  - Checking whether the file already had the problem leaves `clear` out, since each place takes a layout.

Where drawing only costs, the picture is drawn and every write reports it. An edge with more than two bends is the one such case today: it is a `bent-edge` warning and counts in `bent`.

No refusal writes the change for the agent. A block names the commands that can act, never a command line with values.

## Warnings

A warning names a measured condition of the picture, such as a label with under 8 px of room on two sides, and it never refuses anything or judges. A write lays out the diagram as it was before and as it is after, and prints only the warnings it brought, with the command as their source. It counts the warnings it cleared and names each one. `check` and `render` print every warning, with `already in the file` as the source. Each prints as its own block, in this order:

| Code | `next` |
|---|---|
| `bent-edge` | `layer --move` · `node --move` |
| `passing-layer` | `layer --move` · `node --move` |
| `edge-across-group` | `node --move` · `group --move` |
| `tight-edges` | `layer --move` · `node --move` |
| `crowded-label` | `node --move` · `edge --set` |
| `lonely-node` | `node --remove` · `edge --set` |
| `node-aside` | `node --move` |
| `edge-per-member` | `edge --set` · `edge --remove` |
| `crossing` | `layer --move` · `node --move` · `group --move` |

An edge that ends at a group, a layer or a lane reaches every node in it, so none of those nodes is a `lonely-node`.

`edge-per-member` names a group of two or more nodes, the nodes of its inner groups included, in which every node has an edge to one end outside the group, or from it. The edges must agree in direction, outer end, type, label, weight and arrowheads, so that one edge to the group would say the same. `edges` holds the first such edge of each node, in the group's order. A group inside one that has the same edges is left out, so only the outer group is named.

## Counts

The counts record is one line of facts with no threshold, so that the agent can compare two arrangements by numbers. Its keys, in order: `nodes`, `edges`, `crossings`, `bends`, `bent`, `length`, `width`, `height`, `fullest`, `busiest`, `longest`, `passing`, `across`, `tight` and `crowded`. The last five count the places the first five warnings name:

- `bent`: the edges with more than two bends.
- `passing`: the edges with a vertical run in a layer strictly between their ends' layers, within that layer's height and between its outermost nodes.
  - A bar does not count, since an edge passes a bar only when the agent lets it with `--pass on`.
- `across`: the edges with a run through the frame of a group that holds neither end.
  - A group holds an end that is the group or a member, or that lies inside its frame.
  - An edge counts once, however many groups it crosses.
- `tight`: the pairs of runs of two different edges under 12 px apart that share more than 100 px.
  - Edges that share a port are one bundle and never a pair.
  - A pair is a place: two edges tight in two places count twice.
- `crowded`: the labels with under 8 px of room on two or more of their four sides.
  - Room is measured to the sides of everything solid, every text, every frame and every wall.
  - It is also measured to the runs of other edges.

`crossings` counts points, so a pair that crosses twice counts twice there and is one `crossing` warning.

## Gutters

The counts say how much, and the gutters say where. `show --drawn` prints a `gutter` record for each pair of neighbouring layers: `gutter above=<layer> below=<layer> edges= crossings= tight= crowded=`. A layer with no node, drawn as a bar, has a gutter too. The gutter is the band from the lowest bottom of the upper layer's nodes to the highest top of the lower layer's, across the whole picture.

- `edges` counts the edges with any run in the band, including those that only pass through.
- `crossings` counts the crossing points inside the band.
- `tight` counts a vertical pair in every gutter it overlaps, and a horizontal pair in the gutter at its height.
- `crowded` counts a label whose centre lies inside the band.

The agent compares gutters to see which order of layers costs. The record gives no advice and no sum.

## Decisions

- [155. Each drawn thing is one of five things, and every part asks by them](decisions/155-each-drawn-thing-is-one-of-five-things-and-every-part-asks-by-them.md)
- [156. What a drawn thing keeps off follows where its place comes from](decisions/156-what-a-drawn-thing-keeps-off-follows-where-its-place-comes-from.md)
