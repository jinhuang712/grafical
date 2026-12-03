# Text placement

Text placement seats every piece of text that is not inside a node: the labels of edges, the badges of numbered steps, group titles, column headings, notes, texts, the labels of walls, bands, bars and lanes, and the legend. It never moves a node. A text whose place the facts fix comes before the edges, which keep off it, and a text it seats among the edges never moves one. Where a text has no clear place, the write is refused, so that the agent changes the facts instead of the picture hiding something. It lives in `src/layout/`.

## How a text finds its place

Every kind of text is seated the same way. It has a fixed list of candidate places, each kept clear of what is already drawn by a few pixels. What it keeps clear of is asked of what each drawn thing is: it keeps off everything solid, every text, every line and every wall, and lies wholly inside or outside each frame, though never of what it sits on, such as its own edge or node. It takes the first clear one, or the cheapest where the places have costs. Along a run the places are the run's two ends and the points of the 4 px grid between them, tried by one search from one end or nearest a point. When none is clear, it tries the fallbacks of its kind. When those fail too, it takes its least bad place, and the write is refused.

```text
candidate places, in a fixed order or by cost
  │ the first clear one ─────────────────────────────> seated
  ▼ none clear
fallbacks of its kind: wrap, another gutter, a farther place
  │ one is clear ────────────────────────────────────> seated
  ▼ none clear
the least bad place, and the write is refused ───────> label-blocked or title-blocked
```

Texts are seated in the order the layout reaches them, so each keeps clear of what came before it:

```text
with the column grid    the labels of edges between neighbours, in the gaps made for them
before the edges        where each fixed text will sit, which the edges keep off
while routing           the labels of edges in gutters, as each gutter is filled
after routing           bar labels and the legend
once layers have their y  column headings, lane labels, group titles, labels of routes cut at a container,
                        wall labels, step badges, then notes
```

A text is fixed when the agent stated its place or a fixed rule takes it from fixed things alone: a band's label · a group's title at a stated place · a column's heading · a lane's head · a bar's label at a stated fraction. Every other text is seated, and the engine finds its place clear of the edges.

The size of each text comes from the text measurer.

## Edge labels

An edge's label sits on its edge, inside the gutter of its longest run, and the edge passes through it. An agent may take one edge's label off its edge, and the label then sits beside the edge. It keeps clear of everything else in that gutter:

- 4 px from other edges, and from its own edge when it sits beside it.
- 24 px across and 4 px up or down from another label.
- 4 px from the sides of group frames and of column lanes.

A label's patch takes the color behind it unless the label sets a `fill`, a `border`, a `border-width` or a `color` itself or through a style it marks. A wrapped label's lines are centred on each other unless the agent aligns them. A break the agent states holds on every form, and the engine may still wrap each stated line.

Once the edges are drawn, a label the gutter seated off its edge goes onto its edge where room shows, longest run first and nearest the run's middle first, unless the picture has step badges, which look for their places later. A gutter counts every edge in its height, though a run may leave the label's own height clear. A label on a vertical run then moves to the run's middle, keeping 12 px from each end. Where that is not clear, it takes the nearest clear place on the way back to its seat, in 4 px steps. It moves no edge. Clear means 4 px from other edges and labels, wholly inside or outside each group, band and lane, and out of a wall. A bar is no such band: a label keeps off it as it keeps off a node, though its edge may pass the bar.

### Seats

Each label gets a list of candidate seats, each with a score, lower being better:

```text
straight vertical edge   on the edge (−1), beside it on the right (0), on the left (1)
run past the label       on the run, centred (−1), then slid along in 4 px steps (+ the slide)
                         above, centred (0), then slid along in 4 px steps (+ the slide)
                         below, the same, each + 24
                         beside the run's ends (1000, 1001)
run shorter than label   on the run before or after it (−4, −3), 8 px past the run's corner
                         beside its right end (−2), its left end (−1), then as above
```

A seat on a run keeps 8 px from the run's corners. A seat on the edge never exists for an edge with a step badge, whose label stays beside the edge, or for a label the agent took off its edge. A seat's cost is its score, plus 8 for each edge inside the seat, plus 64 for each crossing that the order of runs it fixes would force. Labels compete for the same room, so the label with the fewest open seats chooses first, each taking its cheapest open seat.

### When no seat is clear

A label with no clear seat tries, in turn:

1. Its text on 2 lines and then on 3, at the narrowest width that wraps it.
2. The other gutters its edge passes through, for up to 12 rounds.
3. Its longest run once more.

When all of these fail, it goes back to one line, takes the seat with the fewest conflicts, and the write is refused as `label-blocked`. A label whose route is later cut at a container is seated again beside what is left of the edge, longest run first, and is refused the same way when that fails.

### Between neighbours

An edge that runs straight across the gap between two neighbours carries its label on it. With two labelled edges in one gap, the upper label sits above its edge and the lower label below its edge, since neither has room on its edge. These labels are seated with the column grid, which makes the gap wide enough for them.

## Step badges

A numbered edge's badge is a ring 18 px across, centred on the run under the start of the label's text, or under its end when the start is off the run. The badge widens the label's seat by 9 px and deepens it by 7 px, so the text stands 7 px further off the edge. Beside a vertical edge, the badge sits on the edge level with the text, which stands 13 px away. A numbered edge with no label gets a seat 18 by 5 px.

Once every label has its seat, a badge that still touches something slides along its own edge, in 4 px steps, to the nearest place with 2 px of room. It keeps clear of nodes, text, walls, labels, other badges, other edges, its own arrowheads, and every border except those of its own ends. Two badges that leave each other no place try their first 20 places together, up to 40 px each way. Where a badge still has no place and the label of one other edge alone stands in the way, that label slides along its own run, in 4 px steps, to the nearest place clear of the badge as a label keeps clear, and the badge takes the place it leaves; a label whose edge has a badge of its own stays. A badge that still touches something is the engine's defect `step-collision`.

## Group titles

A group's title sits where the agent states, in room placement has already made for it. No node moves for it, and the edges keep off it.

| Side and place | Where the label sits |
|---|---|
| `top` and `inside` | in the head 12 px down, from 16 px in at one end to 16 px in at the other |
| `bottom` and `inside` | in a foot below the last layer, across the same span |
| `top` or `bottom` and `outside` | just outside the frame, across its full width |
| `left` or `right` and `inside` | in a strip 16 px inside, from the top of the side to its bottom |
| `left` or `right` and `outside` | 12 px past the side, from the top of the side to its bottom |

The fraction runs from 0 to 1 along the side, and the label's own point at that fraction meets the side's, so the label never runs past the side.

A title never wraps, and its sublabel follows it 10 px apart, within the same clear span.

Without a stated place, the title is seated in the head once the edges are drawn. It tries every seat from 16 px in on the left to 16 px in on the right, in 4 px steps, and takes the leftmost one that no edge comes within 6 px of and no edge label overlaps. When none is clear, it sits at the leftmost seat.

Wherever the title sits, an edge within 6 px of it is the agent's defect `title-blocked`.

## Column headings

A column's heading sits in one row above the first layer, which placement makes as tall as the tallest heading. It is centred on its column's nodes across every layer, or at the agent's fraction along them, and wraps at their width less 24 px. No node moves for it, and the edges keep off it. An edge that still comes within 6 px of it is the agent's defect `title-blocked`, and notes and step badges keep clear of it.

## Notes

A note is a card beside its target, joined by a dotted line. With `footnote`, it is a number on the target and its text in a list at the bottom. Notes are seated last, after the badges settle, so they keep clear of everything else.

A card's lines start left unless the agent aligns them, and a card wraps at 160 px and tries its places in a fixed order, 16 px from its target and then 32 px:

- **Beside a node or a group:** first on the right and then on the left, in three alignments: centred · top · bottom.
  - Then below and then above, in three alignments: centred · left · right.
- **Beside an edge:** at the middle, a quarter and three quarters of its longest run.
  - Below or above a horizontal run, and right or left of a vertical one.

A card keeps 8 px from nodes, text, other cards, walls, lane heads, the legend, the title and the subtitle, and 10 px from a badge. No edge may touch it. It lies wholly inside or wholly outside each group, lane and band, and within the margins, from 14 px below the title down to the bottom of the content. Its dotted line must not meet another node, text, card or edge. A card with no place takes its first place anyway, and the write is refused as `label-blocked` with `is: note`. A note on a band or a lane always has no place.

A footnote's number is a filled circle 16 px across. On a node it sits 6 px out from a corner, trying top right, top left, bottom right and bottom left. On a group it follows the title, and on an edge it sits beside the edge's runs. Footnotes are numbered from the top of the picture down, then from left to right. A footnote with no free place for its number has none, and its line in the list starts with its target's name.

## Wall labels

A wall's label is the only text on its dashed divider, and the divider breaks 4 px around it.

- **A wall across:** the label sits 4 px above the divider, anywhere from 16 px in at the start to 16 px in at the end.
  - It takes the first place that no vertical edge comes within 8 px of.
- **A wall up and down:** the label wraps at 96 px and is centred on the divider.
  - It tries places from the top down in 4 px steps and needs 8 px of room from nodes, text and every edge.

A label with no such place stays at the wall's start or its top, and the write is refused as `label-blocked` with `is: wall`.

## Bands, bars and lanes

- **A band's label** sits in its head 10 px from the top, at the agent's fraction of it when stated.
  - A band in a lane whose label reads the same draws none.
  - It takes the first stretch of the layer with no node below it that is the label's width plus 32 px.
  - With no such stretch it sits left of the content, 16 px from the band's side.
  - Vertical edges keep 6 px from it, as from every fixed text.
- **A bar's label** sits in the bar once the edges are routed, or at the agent's fraction.
  - At a stated fraction, the edges that pass the bar keep off it.
  - It takes the middle of the bar when that is 16 px clear of the edges that end at the bar and of the edges that pass it.
  - Otherwise it takes the first such stretch from the left.
  - With no such stretch it sits left of the content and of every edge through the bar.
  - The bar then reaches it.
- **A lane's label** sits in the lane's header, at the agent's fraction along it when stated.
  - For lanes as layers it sits in the header column on the left, 12 px in and 10 px down.
  - For lanes as columns, it is centred in the header on top and wraps at the lane's width less 24 px.

## Texts

A text is words alone, 12 px in the stylesheet's `<type> text`, and its lines start left. A fill or a border of its own draws a box 8 px larger on each side with a corner of 4 px.

- **In a cell:** it takes its cell as a node does, at its words' size wrapped at 160 px, and takes no shape, room or margin of a node.
  - It holds its member's place in the layer's order, so edges route around it.
  - It has no ports, so no edge ends at it.
- **At a side:** it sits between the drawing and the margin, and the picture grows to hold it.
  - At the top or the bottom it runs along the width between the margins, wrapped at 160 px.
  - At the left or the right it runs along the drawing's height, 16 px off the drawing.
  - Its own point at the fraction meets the side's, and texts on one side stack in the order of their fractions.
  - At the top it sits under the title, the subtitle and a legend beside them.
- **At the foot:** it is a line wrapped at the content width, after the footnotes and before the caption.

## The legend

The legend sits beside the title, its first row level with the middle of the title and its right side at the margin. It holds an entry only for what the agent named and the picture draws: a type that an object has, itself or through its base · a style that an object marks · a weight other than `thin` · a mark, with marks of the same name sharing one entry.

Its entries run as a grid with one row for each kind, top to bottom:

```text
lines    the types of edge, then the widths
colors   the styles
shapes   the types of node, then the types of group
marks    the marks
```

A row holds its entries in the order the agent gave them, and an empty row is left out. The columns line up across the rows: the k-th entry of every row starts at one x, and a column is as wide as its widest entry, with 18 px between columns. Each entry is a sample 20 by 14 px, or a mark at its small size, then 6 px and its words. A row is as high as its words, its samples or its mark, with 8 px between rows.

A sample is drawn as what it explains:

| Entry | Sample |
|---|---|
| a type of edge | a short edge with its arrowhead in the type's dash and color |
| a width | a short edge of that width |
| a style marked by a node, a group, a lane or a layer | a swatch in the style's fill and border |
| a style marked only by edges | a short edge in the style's color |
| a type of node | the type's shape in its own fill and border |
| a type of group | a small frame in the group's look with the type's dash |
| a mark | the mark |

The agent may run the entries another way:

- **Across:** the entries in the grid's order in rows that wrap with no columns lined up, 18 px apart.
- **Down:** one entry in each row, in the same order.

By default the header has two columns: the title and the subtitle on the left, and the legend on the right. The picture widens to hold the wider of the title and the subtitle, 48 px and the legend, and the drawing starts below the lower of the subtitle and the legend. Across wraps at what is left of the room beside them. A title at the bottom takes the legend with it.

The agent may put the legend elsewhere, from the left margin:

- **Under the title:** 14 px below the subtitle, and the drawing starts 28 px below the legend.
- **Under the picture:** 28 px below the drawing and above everything at its foot.

Across wraps there at the width of the drawing. In any place the agent may frame the legend: 12 px of room inside, a corner of 8 px, and the fill and border of the stylesheet's `<type> legend`. The frame counts wherever the legend's size counts, and notes keep clear of it.

## Decisions

- [030. Notes as callouts or footnotes](decisions/030-notes-as-callouts-or-footnotes.md)
- [039. Step badges ride the edge](decisions/039-step-badges-ride-the-edge.md)
- [084. A region's label sits at a fraction of a side](decisions/084-a-region-s-label-sits-at-a-fraction-of-a-side.md)
- [061. A text the engine seats moves no node and no edge](decisions/061-a-text-the-engine-seats-moves-no-node-and-no-edge.md)
- [066. An edge's label sits on its edge](decisions/066-an-edge-s-label-sits-on-its-edge.md)
- [065. Unreadable is refused and costly is reported](decisions/065-unreadable-is-refused-and-costly-is-reported.md)
- [003. Layers unseen, groups as systems](decisions/003-layers-unseen-groups-as-systems.md)
- [038. A layer with no node as one bar](decisions/038-a-layer-with-no-node-as-one-bar.md)
- [155. Each drawn thing is one of five things, and every part asks by them](decisions/155-each-drawn-thing-is-one-of-five-things-and-every-part-asks-by-them.md)
- [156. What a drawn thing keeps off follows where its place comes from](decisions/156-what-a-drawn-thing-keeps-off-follows-where-its-place-comes-from.md)
- [125. A legend is a grid beside the title unless the agent states otherwise](decisions/125-a-legend-is-a-grid-beside-the-title-unless-the-agent-states-otherwise.md)
