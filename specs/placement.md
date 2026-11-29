# Placement

Placement turns the facts of a diagram into the place and size of every node. The agent states only facts: which layer a node sits in, its order in the layer, its group, its lane, its column, what it aligns to and the side of a node it is attached to. Placement works out the rest, from which column of the grid each node takes to how tall each layer is and how big the canvas is. It stores nothing: every write places the whole diagram again from its facts. It routes no edge and seats no label, but it leaves the room both need. It lives in `src/layout/`.

## How a diagram is placed

Placement solves the two directions separately. Across, every node takes a column of one grid that all layers share, so that nodes in different layers line up and the edges between them can run straight. Down, the layers are stacked from the top, each followed by a gutter as tall as its edges need.

The two are solved at different times. A gutter's height depends on how many edges run through it, which routing decides, and routing needs every node's x first. So placement works in three turns, with routing between them:

```text
facts ──> attached nodes join their rows ──> sizes ──> each layer in lane, then column order
                                                                │
              routing: stand-ins for container ends, edges straight between neighbours
                                                                │
          the column grid ──> the x of every node, group, lane and wall, and the canvas's width
                                                                │
              routing: every edge, and the rows of tracks each gutter holds
                                                                │
          the y of every layer, head and gutter ──> the canvas's height
```

Every step reads only the facts and the theme, so the same file gives the same places on every machine.

## Sizes

A node's size step, its own or the one a style it marks gives it, sets its size. A node with no step is medium when its text fits a medium node and large when it does not, so a short label never gets a large node. With `sizing: fixed`, a node with no step stays medium.

| Shape | `s` | `m` | `l` |
|---|---|---|---|
| Node | 112 × 48 | 136 × 56 | 184 × 72 |
| Decision diamond | 136 × 64 | 184 × 80 | 232 × 96 |

A dot is 24 px across and a `choice` diamond 28 px, whatever the step.

A node's `width` and `height` may each take 0.75, 1.25, 1.5 or 2 times that size, rounded up to 8 px across and 4 px down, from the node itself or a style it marks. A region takes none, since its size follows what it holds. A dot and a `choice` keep their size.

Every plain node in a layer without a height multiple is drawn as tall as the tallest of them, so their tops line up. Dots, diamonds and a node with a height multiple keep their own height. A layer is as tall as its tallest shape, and a shorter shape is centred in it. A layer with no node is 56 px high, unless it is drawn as a bar.

## The column grid

A layer is an ordered list, and nothing more: it says which node comes before which. The grid turns those orders into columns that hold across all layers.

```text
layer 0   [ A ]   [ B ]
            │       │            the edge A→C joins A and C into column 0,
layer 1   [ C ]   [ D ]   [ E ]  B→D joins B and D into column 1,
                                 and E takes a column of its own
column      0       1       2
```

The grid is built in four steps:

1. **Constraints.** Each node must lie left of the next in its layer.
   - Other facts add constraints of the same kind: lanes · groups · columns · walls · nodes shared by groups.
2. **Joins.** Nodes in different layers are joined into one column best first: alignments → edges.
   - An edge's join scores 10 when it spans one layer and `max(1, 6 − span)` when it spans more.
   - It scores 4 more when the node has no other partner and 2 more for the median of its partners.
   - It scores 3 more for each end that continues a straight edge.
   - A join that would widen the grid is not made.
   - An edge that skips layers also keeps its column free in the layers it passes, so that it can run down it.
3. **Packing.** Each column takes the leftmost place its constraints allow.
4. **Balance.** Three sweeps pull nodes toward the nodes they connect to, within their constraints.

A node outside every group that two or more groups use, such as a store that a write side and a read side share, joins no edge's column. It lies between the groups' members, and balance pulls it toward the nodes it connects to.

Then each column gets its x: the largest of all the minimum distances that apply to it, from node widths, gaps, groups, lanes and walls. The grid is centred on a multiple of 4 px.

Two neighbours in a layer keep the diagram's `column-gap` between them, plus the margins on the sides that face each other. A node's left and right margins widen its column in every layer. A gap that a labelled edge crosses is as wide as the label plus 40 px when the label sits on the edge, and plus 24 px when it sits above or below, or plus twice the longer arrowhead and 4 px where that is more, so that the label keeps clear of the heads. Two numbered edges between the same neighbours widen it to 60 px plus their arrowheads, so that both badges fit side by side.

## Alignment

An aligned node joins its target's column, so it sits directly above or below it. Alignments are joined before anything else, in the order of layers and then of nodes, so an earlier one wins. One that cannot hold with the order of the layers is refused as `alignment-conflict`, with the nodes in the way. An alignment to an unknown node, to a node in its own layer or to itself is refused as `unknown-node`, `same-layer` or `self-alignment`.

## Columns

A column is a fact the agent states beside layers, and only its heading is drawn. It is an order that holds in every layer: every node of a column lies left of every node of the next column, with at least the `column-gap` between them. Every write puts each layer in column order. A node in no column takes the rank of the node left of it, or comes first when nothing is left of it. An order that another fact contradicts is refused as `column-order`.

## Lanes

A diagram's lanes all run one way. Layers as members make lanes that run as layers, and nodes as members make lanes that run as columns.

- **Lanes as columns** go left to right in the lanes' order, which `lane --move` changes.
  - Every layer is put in lane order, so a lane's nodes stay together.
  - A node outside every lane lies left of the lanes when it comes before the layer's first lane node, and right of them otherwise.
  - A lane reaches 20 px past its content, and the contents of neighbouring lanes keep 40 px apart.
  - Its header on top is as tall as its label with 10 px of padding above and below, and 16 px lie between the header and the content.
- **Lanes as layers** share one header column on the left: the widest label up to 112 px, plus 24 px.
  - Each lane has 16 px of padding at the top and bottom, and its border runs below the gutter's tracks and walls.

A lane's side keeps edges 8 px off on either side.

## Attachments

An attached node has no layer of its own. Its anchor is a node in a layer, and the attached node lies in a row beside it before anything is sized, in its anchor's lane and column:

- A node attached left or right lies in its anchor's row.
- A node attached above, below or at a corner lies in a row `grafical` adds directly above or below its anchor's row, which holds only attached nodes.
  - `show --drawn` names that row `-`.

Across, a node attached left or right sits past its anchor's box at the diagram's `column-gap` and the two facing margins, and one attached above or below is centred on its anchor. A corner sits as left or right does, in the row above or below. Down, an added row is spaced as a layer is.

An anchor takes room together with what is attached to it: the column grid gives its column the reach of the whole, as a node's margins widen its column. So the anchor's neighbours stand aside and keep their layers and their order.

## Groups

A group is drawn as one frame around its members. Its frame spans every layer from its top member to its bottom one, and in each of those layers its members fill a block of neighbouring columns with no other node inside. The other nodes of those layers sit beside it. A layer inside the span that holds no member is split to the left and right of the frame.

A group has 24 px of padding on its sides and bottom, and 24 px more for each level of nesting, up to three levels. A node outside a group keeps at least 16 px from its frame, and two group frames keep 24 px apart. Inner group frames alternate their fill with depth, the even ones on the canvas's color.

A group's title takes room by the place the agent states for it, and the engine adds room only for the title itself:

| Side and place | Room it takes |
|---|---|
| `top` and `inside` · no place | a head of 40 px above the first layer |
| `bottom` and `inside` | a foot of 40 px below the last layer, and the top keeps only its 24 px padding |
| `top` or `bottom` and `outside` | 40 px outside the frame |
| `left` or `right` and `inside` | a strip inside, as wide as the label plus 4 px |
| `left` or `right` and `outside` | room past that side only |

A head may lie partly over the tracks of the gutter above when no edge comes near it. A title outside one side reaches out on that side only, so the picture moves off its centre line rather than mirroring the room on the other side.

## Bands, bars and walls

A layer is not drawn, unless an edge ends at it or it has a look. Then it is drawn as a container:

- A layer with nodes is a band around them, reaching 16 px past the content.
  - Its head is 32 px high with a label and 16 px without, with 16 px of padding below.
- A layer with no node is a bar 40 px high, with no head and no padding.
  - Its layer takes the bar's height.
  - It may lie inside a group's span, and the group's frame runs behind it.

A wall is space between its two sides. A wall across adds 48 px below the upper side's lowest layer, after that gutter's tracks. A wall up and down keeps its two sides apart in the wall's layers and takes `max(48, label width + 16)` px across. No edge runs through a wall's space in its layers, and the wall reaches 16 px past its outermost nodes.

## Layers down the page

Once routing has said how many rows of tracks each gutter holds, every layer's y is added up from the top. A taller gutter or head moves every layer below it down:

```text
title and subtitle, then 28 px
the column headings, when one has a label, then 16 px
for each layer:
  lane tops, group heads and band heads that start here
  the layer itself
  end padding of groups, lanes and bands that end here
  the gutter below, then any wall across
bottom margin
```

An edge's label counts as a track. A gutter takes the smallest of its fixed heights that holds its tracks: at least `(tracks + 1) × 12` px. The heights are the diagram's `row-gap` plus 0 · 16 · 32 · 56 · 88 px, and past the last one a gutter grows in steps of 32 px. A gutter with no tracks takes the first height, and the last layer has none.

A margin is room outside an object's own box on that side, added to what separates it from its neighbour there, and no margin reaches what lies inside its object. Down the page, a layer's top margin is the largest among its own, its nodes' and those of the groups, lanes and columns whose first layer it is, and its bottom margin the same for those whose last layer it is. The gutter below a layer grows by the layer's bottom margin and the next layer's top margin.

- Across, a node's left and right margins add to the room beside its box and widen its column in every layer.
  - So do those of a group, a lane and a column.
  - A layer's add beside its first and last node.
- The side of the canvas is a neighbour, and so is the header of lanes that run as layers.
  - These keep their left and right margins from it, beyond the diagram's own: a node outside every group · an outermost group · a column's strip · a layer's content.
  - Content already further in has that room already.
- Lanes that run as layers share their left and right sides, and lanes that run as columns share their top and bottom.
  - On a shared side the widest margin among the lanes holds for all.
- The diagram's four margins are the canvas's.
- A margin counts only from the object itself or a style it marks, never through `like`.

The default stylesheet gives these, and its styles `compact` and `airy` change them for a whole diagram:

| Style | `row-gap` | `column-gap` | The diagram's margins |
|---|---|---|---|
| none | 40 | 32 | 32 |
| `compact` | 32 | 24 | 24 |
| `airy` | 56 | 48 | 40 |

The canvas is as wide as the widest of its nodes, groups, bands, lanes, side labels and routes, plus its margins. It is never narrower than the wider of its title and its subtitle with the legend beside them, or than its note. Both sides are rounded up to multiples of 8 px across and 4 px down.

## What stays when the diagram changes

No code limits what may move: every write places the whole diagram again from its facts. What stays is the facts. An operation changes only the facts it names, so every other node keeps its layer, its order, its group, its lane and its alignment, and so its place relative to its neighbours.

The stability tests in `test/layout/stability.ts` apply single operations and assert exactly that. They also check that each node is drawn in its layer, in its order and inside exactly its groups' frames. How far nodes move sideways and which routes change is measured and reported, not limited.

## Decisions

- [002. Facts over coordinates](decisions/002-facts-over-coordinates.md)
- [003. Layers unseen, groups as systems](decisions/003-layers-unseen-groups-as-systems.md)
- [004. Layout computed again on every change](decisions/004-layout-computed-again-on-every-change.md)
- [027. Columns beside layers](decisions/027-columns-beside-layers.md)
- [072. A change keeps the structure and positions may shift](decisions/072-a-change-keeps-the-structure-and-positions-may-shift.md)
- [080. A node's width and height take a multiple of its size](decisions/080-a-node-s-width-and-height-take-a-multiple-of-its-size.md)
- [106. Styles set spacing as CSS does, and a later style wins](decisions/106-styles-set-spacing-as-css-does-and-a-later-style-wins.md)
- [111. An attribute means the same on every object it fits](decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)
- [152. An agent states relations, and the engine turns them into cells of its grid](decisions/152-an-agent-states-relations-and-the-engine-turns-them-into-cells-of-its-grid.md)
- [153. Where a thing sits is said by eight relations, each held exactly](decisions/153-where-a-thing-sits-is-said-by-eight-relations-each-held-exactly.md)
