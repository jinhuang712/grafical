# Architecture

`grafical` takes operations from a coding agent, one command at a time, and keeps a `.grafical` file that holds the facts they state. After every write it lays the diagram out again from those facts, checks it, and answers with records: what changed, any refusal with what happened and the commands that can change it, and counts of how the picture is drawn. `render` turns the same file into SVG and PNG.

```text
agent ──────command───────> command line ──records──> agent
                              │    └──writes──> diagram file (.grafical, in git)
                              │ one write
                              ▼
                            pipeline ── problems ──> command line
                              │ operations
                              ▼
                            operations ── refusals ──> pipeline
                              │ facts
                              ▼
  text measurer ──> layout: placement ⇄ routing ──> text placement <── theme
                              │ laid-out picture
                              ├──> checker ── defects, warnings, counts ──> command line
                              └──> renderer ──> SVG ──> PNG
```

## How a write moves through the parts

```text
command line   reads the command
pipeline       reads the file with its marks and stylesheets
operations     apply the operation to a copy and check the whole diagram
layout         placement, routing and text placement take turns (below)
checker        finds defects, warnings and counts in the laid-out picture
pipeline       says which problems the command brought and which the file already had
pipeline       writes the file, unless a defect the agent owns refuses it
command line   prints the outcome and a block per problem
```

The three parts of the layout take turns, because each needs what the one before it decided:

```text
land        layer order, cell texts, container stand-ins and the column grid
placement   sizes, and which edges cross between neighbours
placement   the x of every node from the column grid, with room for those edges and their labels
text        where each fixed text will sit, which the edges keep off
routing     every edge through the gutters, seating each gutter's labels as it goes
text        bar labels and the legend
placement   the y of every layer from the tracks each gutter holds, and the canvas's height
text        lane labels, group titles, wall labels, step badges and notes
```

The text measurer gives every part the size of its text, and the shapes give the layout, the checker and the renderer the outline of a node. The theme gives the layout its type sizes and the shape and the paint of each node, and the renderer the rest of its paint.

## The layers

A part reads only the parts under it, and `test/code/layers.test.ts` holds the order:

```text
command line
pipeline
checker · renderer
layout · operations
theme
objects
shapes
text measurer
core
```

The layout's folders keep an order of their own: the stages, then text placement, routing, placement, the column grid and what they share.

## The command line

Turns a command's words into an operation, hands a write or a read to the pipeline, and prints what comes back as records. It also holds the help, the guides, the refusal texts, the live viewer, `show` and `diff`. A command runs on one context: the words as typed, the working folder, the environment and the two streams. The shell entry builds it from the process, and a test builds its own. How it answers is in [how `grafical` answers](answers.md).

Folder: `src/cli/`.

## The pipeline

Carries one command from the file to its end. For a write it reads the diagram with the files of its marks and stylesheets, applies the operation through the operations, finds where every node lands once (`land`), checks alignments and groups from that column grid, hands the same landing to layout (`layoutLanded`), checks the scene and writes the file. It reads and writes a file only through the disk it is handed, which reads a path as typed against the command's folder. It hands the operations the themes it read, since a stylesheet is another file, and it says where each problem came from, the command or the file as it was. `--try` takes the same way and writes nothing. For `check` it lands and checks the diagram once and hands that landing to layout; for the other reads it lays the diagram out once, checks it and hands back the problems and the counts, and for `render` it writes the pictures.

Folder: `src/pipeline/`.

## The operations

Turn an operation into a change of the facts, check the whole diagram an operation makes or a file holds, and compare two files as operations. A rule that links two sorts of object lies here and in neither sort's file. How they work is in [the operations](operations.md).

Folder: `src/operations/`, with the rules of the whole diagram in `src/operations/checks/`.

## The objects

Define what a diagram holds: layers, nodes, edges, groups, lanes, columns, walls, notes, marks, texts and the legend, with the types and styles they name. They lie in three levels, and each reads only those under it.

```text
the whole diagram   which objects it holds · what links two sorts · the reading and the writing of a file
the sorts           one file for each in a folder of its family, which says what one object of the sort is
the shared words    the declarations of attributes · the grammar of the file
```

A fact that needs two sorts lies with the whole diagram and in neither sort's file, such as the nodes a group holds or which way a lane runs. The model holds its objects as the file does: a node names its layer, the order across a layer is a list of its own, a label names the edge or the region it is on, a mark names its node and its slot, and every attribute takes the file's word. Where each node is, and every change of a node's place, is asked of `src/objects/places.ts` alone. A label is asked of `labels.ts` and the marks of a node of `marks.ts` in the same way. `test/code/sorts.test.ts` holds the levels, and what still runs against them is a list that may only shrink. How the file is laid out is in [the .grafical file](grafical-file.md).

Folder: `src/objects/`, with the sorts in a folder for each family (`nodes/` · `edges/` · `regions/` · `texts/` · `legend/` · `classes/`) and the shared words in `src/objects/file/`.

## Placement

Sizes every node and gives it its place from the column grid in `src/layout/grid/`, spaces the layers, and sizes groups, lanes, bands, bars, walls and the canvas. It stores no position. How it works is in [placement](placement.md).

Folder: `src/layout/place/`.

## Routing

Routes every edge through the gutters between layers and the gaps between nodes, and picks each edge's sides, ports and tracks. How it works is in [routing](routing.md).

Folder: `src/layout/route/`.

## Text placement

Seats every text outside a node: the labels of edges, step badges, group titles, column headings, notes, texts, the labels of walls, bands, bars and lanes, and the legend. How it works is in [text placement](labels.md).

Folder: `src/layout/labels/`.

## The stages of the layout

Run `land` (`src/layout/stages/land.ts`) once before the pixel stages to order layers, insert cell texts and container stand-ins, and build the column grid, then run the turns that placement, routing and text placement take, handing each the picture so far. What they give back is the laid-out picture, which the checker reads and the renderer draws: every node, edge, region and text with its position and its paint. What the three share is beside them: the grid lengths snap to, the layout's fixed sizes, the room between things and the lines of a text. What each drawn thing is, solid, text, frame, line or space, is said once beside the form of the laid-out picture, and the stages, the checker and the renderer ask it when they keep one thing clear of another. So is its tier, fixed, routed or seated, which says what it keeps off.

Folder: `src/layout/stages/`, and `src/layout/base/` for what the three share. The form of the laid-out picture lies at the root of `src/layout/`.

## The text measurer

Measures every text from the bundled fonts, wraps it, and says whether a node's text fits. How it works is in [the text measurer](text.md).

Folder: `src/text/`.

## The theme

Reads the built-in stylesheets and a diagram's own stylesheet into the look, with the built-in types of node, of edge and of group and the shape each type of node draws, and holds the rule of which value of a look wins. How it works is in [the theme](theme.md).

Folder: `src/theme/`.

## The shapes

Hold the outlines a node may take, one file for each: where its text sits, where an edge meets it, whether it has a slot for a mark left of its text and the sizes it comes in. A shape names no type of node, and the theme says which type draws which shape.

Folder: `src/shapes/`.

## The checker

Looks at the laid-out picture and reports defects, warnings and counts. A defect the agent can fix fails the write; one only the engine can avoid is reported by `check --all`. How it works is in [the checker](checks.md).

Folder: `src/check/`.

## The renderer

Writes the SVG from the laid-out picture and turns it into a PNG with `resvg`, with no browser. How it works is in [the renderer](rendering.md).

Folder: `src/render/`.

## The core

What every part reads and that reads no part: the problems with their codes and facts, the records `grafical` prints, and points and boxes with the small geometry helpers the layout and the checker share. The library entry point that the command line is built on is `src/index.ts`.

Folder: `src/core/`.

## The benchmark harness

Runs agents against briefs, records what they did and what it cost, and measures the pictures. It is not part of the command line a user installs. How it works is in [The benchmark harness](benchmark.md).

Folder: `bench/`.
