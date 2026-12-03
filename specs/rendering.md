# The renderer

The renderer turns a laid-out picture into an SVG and the SVG into a PNG. It places nothing: every node, route and label already has its place, and the renderer only draws them in the theme's paint. It reads no system font and no file of its own, so the same picture gives the same SVG bytes and the same PNG pixels on any machine. It lives in `src/render/`.

```text
laid-out picture ──┐
theme's paint ─────┼──> SVG writer ──> SVG ──> resvg, with the bundled fonts ──> PNG
marks' bytes ──────┘
```

## Writing the SVG

The renderer writes the SVG itself, with every element and attribute in a fixed order and numbers at no more than 2 decimals. It drops the control characters XML cannot hold.

Each label is split into runs of one font, and each run is its own `<text>` element at the x the text measurer gave it. resvg does not choose a font per character: given a font stack, it would draw a whole label from Noto as soon as Inter lacked one of its characters. A text mark is the one exception: it is one centred `<text>` element, in Noto when any character is CJK and in Inter otherwise.

Behind every edge label the writer puts a patch that reaches 3 px past the text on each side and 1 px above and below it. Its fill is that of the innermost group, band or lane under the label's centre, or the theme's label background, so an edge that runs under the label is broken there.

## Drawing the PNG

`@resvg/resvg-js` draws the SVG into a PNG at the scale asked for. It is given only the four bundled font files, with `Inter` as the default family, and system fonts turned off. No browser takes part.

## How edges are drawn

The writer adds the marks of a route as it draws it, so the routes, the checks and the counts never see them:

- **Hops.** Where two edges cross, the horizontal run hops over the vertical one in an arc 4 px high and 8 px wide.
  - Crossings under 10 px apart share one wider arc, and a crossing within 5 px of a run's end is drawn plain.
- **Dots.** A dot marks every point where one edge starts or stops running along another.
  - Its radius is the edge's width plus 1.5 px.
- **Curves.** With `diagram --lines round`, each corner is as round as half of each of its two runs.
  - The curve is checked at three points against what lies beside it: everything solid · every text · other lines.
  - It is halved while it comes within 4 px of one.
  - It is never less round than the theme's corner radius, or half of each run when that is smaller.
  - The corner radius is 6 px in `default` and `dark`, and 4 px in `print`.

## The order of drawing

The fills of lanes, bands and groups are drawn first, outer before inner, and then their texts: lane labels, column headings, band labels and group titles, so that no fill hides a text. The bars with their names come next, so that a bar crossing a group is whole and the group's frame shows above and below it. A label or a badge on a bar takes the bar's fill behind it.

## Styles

What an object sets itself goes over what its styles set, and that goes over what its type sets. A fill, a border and its width are drawn on a node, a group, a lane, a layer that is drawn, an edge's label and a text. A color is the text of a node with its sublabel, of a group's title with its sublabel, of a lane's label, of a layer's label and of an edge's label, and an edge's line with its arrowhead. A step's badge keeps the color of its edge's type. A group of the type `boundary` draws its frame with the stylesheet's dash, as an edge of a dashed type draws its line.

## Marks

A mark sits in a slot of its node and never at a position. A corner mark is centred on its corner, takes no room and moves no node and no edge, while every text keeps off it; a wide plate grows inward from the corner. The `left` mark sits left of the text, in room the text gives up. A diamond and a dot have no `left` slot.

A mark is one of three things:

- An emoji: one grapheme that starts with a pictographic character, drawn from the bundled Twemoji images and never from a font.
  - One with no image is refused as `mark-not-drawn`.
- A file in SVG or PNG, embedded in the SVG as a data URI.
  - So the output never links to a file.
- Any other text of up to 6 graphemes, drawn on a plate.

A mark's size step `s`, `m` or `l` is 16, 20 or 28 px high, and a picture is square at that size. A plate is as wide as its text plus padding and never narrower than it is high.

A plate's colors take a name (`red`, `amber`, `green`, `blue`, `purple`, `gray` or `dark`) or a hex, and the file stores a name as its hex in lowercase. Without `--fg`, the text color is the one that reads better on the plate. An emoji or a file takes only a size: a plate's colors or shape on one are refused as `mark-style-on-picture`.

The command line reads a mark's file and gives its bytes to the renderer. It reads the file when the operation names it, and the diagram file stores its SHA-256. Every later load reads it again:

- A path that is absolute or leaves the folder is refused as `mark-file-outside`.
- A file that is gone is refused as `mark-file-not-found`, and one whose hash differs as `mark-file-changed`.
- An SVG is refused as `mark-file-unsafe` when it holds any of these: a script · a `foreignObject` · an event handler · an outside reference.
- So is a file with no `<svg>` at all.
- A PNG whose signature is wrong is refused as `mark-file-unreadable`.

## Decisions

- [006. Bundled fonts](decisions/006-bundled-fonts.md)
- [007. Our own SVG writer](decisions/007-our-own-svg-writer.md)
- [025. Marks of any kind](decisions/025-marks-of-any-kind.md)
- [111. An attribute means the same on every object it fits](decisions/111-an-attribute-means-the-same-on-every-object-it-fits.md)
- [155. Each drawn thing is one of five things, and every part asks by them](decisions/155-each-drawn-thing-is-one-of-five-things-and-every-part-asks-by-them.md)
