# Glossary

The words `grafical` uses, one name for each thing. Each entry gives the meaning, the names that lost (so a search still finds them), and the name in code or on the command line when it differs.

## Who does what

- **Agent:** the coding agent that draws with `grafical`.
- **Engine:** the part of `grafical` that does the dirty work of placing and routing and checking and drawing.
- **Owner:** the person who decides what `grafical` is.

## What an agent states

- **Fact:** something an agent states about a diagram, which the file holds: what the diagram holds · what each thing is called · where a thing sits among the others · how big it is · how much room it gets · how it looks.
  - A change keeps every fact it does not name.
- **Place:** where a thing sits, stated against something the diagram names, such as a node's layer, its order in the layer or its column.
  - It holds when that thing moves or grows.
- **Position:** a coordinate on the canvas, which the engine works out from the facts.
  - No agent states one and no file holds one.
- **Layout:** the work that turns a diagram's objects into positions: placing every node · routing every edge · seating every text.
  - It gives back the laid-out picture: every node, edge, region and text with its position and its paint.
  - In code: `Scene`, for the laid-out picture.
- **Object:** one thing a diagram holds, written as one block of its file.
  - Its sort says which thing it is, such as a node or an edge, and its type says how it is drawn.
  - An element and a class are both objects.
- **Element:** one thing of the picture: a node · an edge · a region · a text.
  - It names its classes and knows nothing of what they hold.
- **Look:** how an object is drawn apart from its shape and its dash, such as its fill, its border and the color of its text.
- **Attribute:** one named value of an object or a style, such as `fill` or `margin-top`.
- **Cell:** the place where a layer and a column meet, which a node or a text takes.

## The picture

- **Layer:** a region of nodes with an order.
  - A layer is not drawn unless it has a look or an edge ends at it.
  - Lost names: *row* · *slot*, which now names only a mark's place.
- **Node:** an element of the picture with a type, a label and an optional sublabel.
  - Lost name: *box*, since a node need not be a box.
- **Edge:** a connection between two ends.
  - Each end is a node or a group or a layer or a lane.
  - Lost names: *line*, *connection*.
- **Group:** a system drawn as one frame around its members.
  - Its members may sit in several layers, and groups may nest.
- **Boundary:** a group of the built-in type `boundary`, drawn with a dashed frame as a C4 system boundary is.
- **Lane:** a labelled band that says who owns what.
  - All lanes of a diagram run one way, as layers or as columns.
  - Lost name: *swimlane*.
- **Column:** a second placement fact beside layers.
  - Only its heading is drawn, when it has one.
  - It is a band: a layer may hold several nodes of one column.
- **Wall:** empty space between two parts of the picture.
  - Edges cross it only where it allows.
- **Note:** a short text attached to a node, an edge or a group.
  - It is drawn as a card or as a footnote.
- **Text:** words of the picture's own about no single object, with an ID of its own.
  - It sits in a cell · at a side of the picture · at the foot, as the agent states.
  - Unlike a note it has no object, and unlike a node no edge ends at it.
  - The word also means the words of any label, as in the text measurer.
- **Bar:** a layer with no node that an edge ends at.
  - It is drawn as one 40 px bar across the picture, such as a gateway.
- **Band:** a layer with nodes that an edge ends at, drawn as one band around them.
- **Choice:** a small diamond with no text, where an edge splits into several.
- **What a drawn thing is:** one of five, which every part asks when it keeps one thing clear of another: solid · text · frame · line · space.
  - Solid: nothing is drawn over it, such as a node.
  - Frame: the outline of a region, which a text lies wholly inside or outside.
  - Line: an edge, a wall's divider or a note's dotted line.
  - Space: a wall.
  - In code: `What` in `src/layout/things.ts`.
  - Not the same as `decision`, a diamond with text inside.
- **Tier:** where a drawn thing's place comes from, which says what it keeps off: fixed · routed · seated.
  - Fixed: the agent stated its place or a fixed rule takes it from fixed things alone, such as a node or a group's title at a stated place.
  - Routed: an edge, whose way the engine finds.
  - Seated: a text whose place the engine finds clear of the edges, such as an edge's label.
  - A thing keeps off every thing of a higher tier.
  - In code: `Tier` in `src/layout/things.ts`.

## What a node or an edge carries

- **Shape:** an outline built into `grafical`, such as a box or a cylinder.
  - It says where its text sits, where an edge meets it, which slots it has for a mark and the sizes it comes in.
  - It names no type.
- **Class:** a named set of values that elements use again: a type or a style.
- **Type:** says what a node, an edge or a group is and decides how it is drawn.
  - A class that may name a shape, and an element has one.
  - Lost name: *kind*.
  - In code: `kind` in the theme and the laid-out picture, for the built-in type at the end of a type's chain.
- **Style:** a named set of looks, spacing and sizes that an object marks.
  - A class that names no shape, and an element marks many.
  - Where two styles say the same thing, the one defined later in the file wins.
  - Each of its attributes may also be set on the object itself, which beats its styles.
- **Hue:** one of six colors a color attribute takes by name: `#red` · `#amber` · `#green` · `#blue` · `#purple` · `#gray`.
  - Each stylesheet draws it in a soft shade for a fill, a middle one for a border and a strong one for a text or a line, each set against its own ground.
  - A hex value is drawn as written and has no shades.
- **Like:** one object follows the look of another of its sort.
- **Region:** a diagram · a group · a layer · a lane · a column · a wall.
- **Margin:** room in pixels outside an object's own box on one side, set on the object or in a style it marks.
  - On the command line: `--margin-top` · `--margin-right` · `--margin-bottom` · `--margin-left`.
- **Knot:** the point where a bundle splits.
- **Mark:** a small image on a node: an emoji or a short text or a file.
  - At most five, one in each slot.
  - Lost name: *icon*.
- **Plate:** the colored back that a text mark sits on.
- **Badge:** the small shape on an edge that shows its step number.
  - Its number is the edge's, and it takes the line's color and width unless it sets its own.
- **Slot:** one of the five places a mark takes on a node: a corner or `left`.
- **Weight:** how thick an edge is, a level or a width in pixels.
- **Emphasis:** the built-in style `emphasis`, which makes what marks it stand out.
  - Lost name: *accent*.
- **Legend:** the key beside the title, under it or under the picture.
  - It says only what the agent named.

## How edges are drawn

- **Gutter:** the space between two neighbouring layers, where edges run across.
  - It is at least the diagram's `row-gap` high.
- **Gap:** the space between two neighbouring nodes of one layer.
  - It is at least the diagram's `column-gap` wide.
- **Run:** one straight horizontal or vertical piece of an edge.
  - Lost names: *stretch* and *segment* and *part*.
- **End run:** the run at either end of an edge, from its node to its first bend.
  - It is at least 16 px, and 24 px at ease.
- **Track:** one of the rows of a gutter or one of the columns of a gap that a run takes.
- **Jog:** a sideways shift in the middle of a long run of an edge.
- **Corridor:** a column of the grid empty in every layer an edge passes, which the edge runs down.
- **Port:** the place where an edge meets a side of a node.
- **Bundle:** edges of one style and weight that leave one side of a node through one port and split near their targets.
  - Lost name: *bus*.
- **Fan-in:** edges that enter one crowded side of a node through one port.
- **Stand-in:** what an edge to a group, a layer or a lane is routed to before it is cut at the container: a member node, or an end on a bar straight past the edge's other end.
- **Hop:** the small arc where one edge passes over another.
- **Seat:** a place a text outside a node may take, such as an edge's label or a group's title.
  - In code: `slot`.

## Operations and files

- **Operation:** a named change to a diagram, such as `node --set`.
  - In code: `node.set`.
  - The only way a diagram changes.
- **Pipeline:** the part of the code that carries one command from the file to its result.
  - It reads the files, runs the operations, the layout and the checker in turn, and writes the file.
  - Not the engine, which is the whole of `grafical` that places, routes, checks and draws.
- **Diagram file:** `<name>.grafical`.
  - It holds facts and never a coordinate.
- **Stylesheet:** a `.grafical` file of `<type>`, `<style>` and `<weight>` blocks that sets every value of a diagram's look.
  - The built-in ones are `default`, `dark` and `print`.
  - One of the agent's starts from a built-in one.
  - A diagram names it with `--stylesheet`.
  - Not the theme, which is what the file gives.
- **Theme:** every default value of a diagram's look with the built-in classes, as a stylesheet states them.
  - It holds the rule of which value wins, so it gives each element its final look.
- **Library:** the built-in stylesheets, which `grafical library` lists and searches.
- **Number:** what an edge carries as part of a process.

## How a feature is weighed

- **Class:** how much a feature matters to the product, which the owner gives it.
  - Lost name: *Kano category*.
- **Must have:** a feature without which the product does not stand.
  - Lost name: *must-be*.
- **Magical:** a feature that changes what the product can be.
  - Lost name: *attractive*.
- **Better to have:** a feature that makes the product better, while the product works without it.
  - Lost name: *one-dimensional*.
- **Invalid:** a feature whose presence makes no difference.
  - Lost name: *indifferent*.
- **Better not to have:** a feature whose presence makes the product worse.
  - Lost name: *reverse*.
- **Urgency:** how much a feature not yet built changes the quality of a picture: urgent · normal · not urgent.
- **Big matter:** a body of better-to-have work that feels whole when it is done, such as layout.
- **Issue:** a piece of agreed work that adds no feature, such as a fix or a refactor.
  - It has an ID such as `I1` and a place in a checkpoint of the roadmap.
  - Not the same as a schema's issue in the code, which `grafical` reports as an `ERROR`.

## The benchmarks

- **Routing case:** a small diagram in `bench/routes/` that tests one standard of a good route.
- **Brief:** a description of a system that an agent draws from.
  - A public brief is fictional, and a private brief describes a real system.
- **Arm:** what an agent draws with in a benchmark, such as `grafical` or nothing.
  - **Drawing directly** is the arm with no tool.
    - In code: `raw`.
  - **The other ways** are the arms without `grafical`: Mermaid and drawing directly.
- **Chain:** one agent session, from a first draft through its change requests.
- **Round:** a set of chains run and reported together.
- **Fresh tokens:** uncached input plus cache writes plus output.
- **Stage 1:** everything an agent needs to draw with `grafical` alone.
- **Basic task:** a task a weak model is to draw well: the public brief · the brief of 10 components · a loose prompt.
- **Complex task:** a task that takes a stronger model: the private reference brief · the brief of 50 components.
- **MVP bar:** what the checkpoint that says whether `grafical` succeeds must meet.
  - **Floor:** what the weakest model on sale draws of a basic task.
  - **Headroom:** how much better a strong model draws a complex task than a weak one.
  - **Ceiling:** the best picture a strong model reaches with `grafical`.
  - **Red line:** the multiple of the other ways' cost and time that a first draft may not pass.
- **Verdict:** the owner's answer to a question written down before a round, with its reasons and its date.

## What `grafical` answers

- **Answer:** what a command prints: its outcome, then sections of records in tags.
- **Outcome:** the keyword an answer starts with: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED` · `OK`.
- **Refusal:** an operation that `grafical` will not apply.
  - Nothing is written, and the answer says what happened and which commands can change it.
- **Defect:** a problem that would draw wrong.
  - The write is refused.
- **Warning:** a measured condition of a written picture, such as a label with under 8 px of room on two sides.
  - It judges nothing.
  - It is reported and never refused.
- **Counts:** one record of facts about how the picture is drawn, such as crossings and bends.
  - Counts carry no threshold and no advice.
- **What comes next:** the end of an answer, which names the commands and pages that can follow it.
  - It names them and never chooses one for the agent.
  - Lost name: *advice*, a word the documents keep for a sentence that decides what is the agent's to decide.
