# CLI

Agents call `grafical`, and scripts read what it prints. A person calls `view` and reads the help.

Status: ✅ built · ⬜ planned

A command is a noun and flags, and a verb is a flag that takes the IDs. A call holds one verb. Every command but `library` and `guide` names its file with `-f`.

The verbs work the same on every noun that takes them:

- `--set <ids>` makes each object whose ID is new and changes only what the flags name on the others.
  - The same command run twice changes nothing the second time.
  - A new object takes its place from the same flags `--move` takes.
  - A place given to an object that exists must already hold, or it is refused as `placed-elsewhere`.
  - ⬜ `--set` takes its IDs from `--id` and without it makes a new object each time, whose ID the engine makes and the answer prints.
- `--move <ids>` places the objects in the order given.
- `--remove <ids>` removes them.
- `<ids>` is a comma-separated list, and every flag applies to each object.
- `-` gives a flag's attribute back its default, and a switch takes `on` or `off`.
- `--style <styles>` marks styles in four forms: `a,b` marks exactly these · `+a` adds one · `-a` takes one away · `-` clears them.
- Every flag of `style --set` such as `--fill` is also a flag of `--set` on each noun it fits, and a value set on the object beats its styles:
  - `node` · `group` · `lane` · `layer` · `label`: `--fill` · `--border` · `--border-width` · `--color`.
    - A layer draws them when it is drawn, as a bar or as a band.
  - `edge`: `--color`.
  - ⬜ `legend`: `--fill` · `--border` · `--border-width` · `--color`.
  - `text`: `--fill` · `--border` · `--border-width` · `--color`.
  - `node` · `group` · `lane` · `layer` · `column` · `diagram`: `--margin-top` · `--margin-right` · `--margin-bottom` · `--margin-left`.
  - `node`: `--size` · `--width` · `--height`.
  - `badge`: ⬜ `--fill` · `--border` · `--border-width` · `--color` · `--shape` · `--hollow`.
  - `diagram`: `--row-gap` · `--column-gap`.
  - A label takes them only when it is an edge's label.
- A color is `#rrggbb`, and ⬜ a hue: `#red` · `#amber` · `#green` · `#blue` · `#purple` · `#gray`.
  - Each stylesheet draws a hue in its own shades: `--fill` takes the soft one · `--border` the middle one · `--color` the strong one, set against the stylesheet's ground.
  - A hex value is drawn as written.
  - A shell drops an unquoted `#` and the rest of its line, so a color is quoted, such as `--fill "#green"`.

Each `--set` below lists its flags, and those a new object needs are marked as required.

## Commands

### diagram

**Status:** ✅

`grafical -f <file> diagram --set`

`--set` makes the file when it is missing and changes the whole diagram. It takes:

| Flag | Means | Default |
|---|---|---|
| `--title <text>` | the title, required for a new file | — |
| `--subtitle <text>` | one sentence under the title | — |
| `--caption <text>` | what the picture leaves out, at its foot | — |
| `--stylesheet <name>` | a built-in stylesheet or a `<name>.grafical` beside the file | `default` |
| `--style <styles>` | the styles the diagram marks, such as `compact` or `airy` | — |
| `--sizing <mode>` | `auto` · `fixed` | `auto` |
| `--lines <lines>` | `square` · `round` | `square` |
| `--title-at <at>` | where the title sits across, from 0 to 1 | the engine's |
| `--title-side <side>` | `top` · `bottom` | — |
| `--legend-run <run>` | how the legend's entries run: `grid` · `across` · `down` | `grid` |
| `--legend-place <place>` | where the legend sits: `beside-title` · `under-title` · `under-picture` | `beside-title` |
| `--legend-frame <on\|off>` | a light frame around the legend | `off` |

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical diagram --set --title "Order flow"` prints `WRITTEN` and `MADE diagram`.

### layer

**Status:** ✅

`grafical -f <file> layer --<verb> <ids>`

| Verb | Does |
|---|---|
| `--set <ids>` | make layers, or change them |
| `--move <ids>` with `--first` · `--last` · `--before` · `--after` | move layers |
| `--split <id> <into>` with `--label` · `--from` | move part of a layer into a new layer below it (the second half by default) |
| `--remove <ids>` | remove empty layers |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--label <text>` | its text, drawn only when the layer is drawn | — |
| `--look <look>` | `box` · `band`, drawn though no edge ends at it | not drawn |
| `--lane <lane>` | the lane it lies in, when lanes run as layers | — |
| `--style <styles>` | the styles it marks | — |
| `--first` · `--last` · `--before <layer>` · `--after <layer>` | the place of a new layer | last |

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical layer --set app,data` prints `WRITTEN` with `MADE layer=app` and `MADE layer=data`.

### node

**Status:** ✅

`grafical -f <file> node --<verb> <ids>`

| Verb | Does |
|---|---|
| `--set <ids>` | make nodes, or change them |
| `--move <ids>` with the same place flags | move nodes, in the order given |
| `--merge <id>` with `--nodes` · `--label` · `--sublabel` · `--type` | replace nodes with one where the first one was |
| `--remove <ids>` | remove nodes and their edges |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--label <text>` | its text, required for a new node | — |
| `--sublabel <text>` | a second, smaller line | — |
| `--type <type>` | a built-in type or one of the diagram's own | `service` |
| `--size <size>` | `s` · `m` · `l` | sized to its text |
| `--width <n>` · `--height <n>` | 0.75 · 1.25 · 1.5 · 2 times the width or height it would have, and only this node grows | none |
| `--align <node>` | sit directly above or below that node | — |
| `--group <group>` | the group it is in | — |
| `--lane <lane>` | the lane it lies in, when lanes run as columns | — |
| `--column <column>` | the column it follows | — |
| `--style <styles>` | the styles it marks | — |
| `--like <node>` | follow another node's look | — |
| `--layer <layer>` with `--first` · `--last` · `--before <node>` · `--after <node>` | the place of a new node in a layer | — |
| `--from <node>` with `--down` · `--up` · `--left` · `--right <n>` | the place of a new node by steps from another, from 1 to 10 | — |

**Status of its planned flags:**

- ⬜ `--column` takes a column or a node, and a node named there gives its own column.
- ⬜ `--attach <node>` with `--side <side>` attaches the node to a side of another node, in the screen's directions: `top-left` · `top` · `top-right` · `left` · `right` · `bottom-left` · `bottom` · `bottom-right`.
  - It takes no layer and no order, and it takes room as part of the node it is attached to.
  - A second node on a side that one already takes is refused.
- ⬜ `--align` goes for `--column`, and `--from` with its steps goes for `--attach`.

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical node --set api --label "Order API" --layer app` prints `WRITTEN` and `MADE node=api`.

### edge

**Status:** ✅

`grafical -f <file> edge --<verb> <ids>`

| Verb | Does |
|---|---|
| `--set <ids>` | make edges, or change them |
| `--remove <ids>` | remove edges |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--from <end>` · `--to <end>` | a node · a group · a layer · a lane, both required for a new edge | — |
| `--label <text>` | the words on it | — |
| `--type <type>` | a built-in type or one of the diagram's own | `call` |
| `--weight <weight>` | `thin` · `thick` · `heavy` · a level of the stylesheet's own · a width from 0.5 to 8 | `thin` |
| `--both <on\|off>` | arrowheads at both ends | — |
| `--pass <on\|off>` | may pass the bars between its ends | — |
| `--out <side>` · `--in <side>` | the side it leaves or enters by | the engine's |
| `--via <object:side>` | pass a node or a group on its left or right, such as `db:left` | — |
| `--straight <on\|off>` | no bend, or the write is refused | — |
| `--with <edge>` | run along that edge's trunk | — |
| `--bend-at <at>` | `0.25` · `0.5` · `0.75`, where its longest inner run sits | — |
| `--stretch <n>` | `1.25` · `1.5` · `2`, how far a detour reaches | — |
| `--number <n>` | a step number from 1 to 99 | — |
| `--style <styles>` | the styles it marks | — |
| `--like <edge>` | follow another edge's look | — |

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical edge --set api-db --from api --to db --label writes` prints `WRITTEN` and `MADE edge=api-db`.

### group

**Status:** ✅

`grafical -f <file> group --<verb> <ids>`

| Verb | Does |
|---|---|
| `--set <ids>` | make groups, or change them |
| `--move <ids>` with `--first` · `--last` · `--before` · `--after` | move groups as one block in every layer they span, in the order given |
| `--copy <id> <into>` with `--label` · `--suffix` · `--before` · `--after` · `--outside` | copy a group with everything inside it |
| `--remove <ids>` with `--out` | remove groups and keep their members (in the group around them by default) |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--label <text>` | its text, required for a new group | — |
| `--sublabel <text>` | a second, quieter part of the label | — |
| `--in <group>` | the group it sits inside | — |
| `--style <styles>` | the styles it marks | — |
| `--like <group>` | follow another group's look | — |
| `--type <type>` | `group` · `boundary`, a dashed frame · or one of the diagram's own | `group` |

A node joins a group with `node --set --group`.

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical group --set pay --label Payments` prints `WRITTEN` and `MADE group=pay`.

### lane

**Status:** ✅

`grafical -f <file> lane --<verb> <ids>`

| Verb | Does |
|---|---|
| `--set <ids>` | make lanes, or change them |
| `--move <ids>` with `--first` · `--last` · `--before` · `--after` | move lanes in the order given, and a lane that runs as layers carries its layers as one block |
| `--remove <ids>` | remove lanes and keep what lies in them |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--label <text>` | who owns what lies in it, required for a new lane | — |
| `--style <styles>` | the styles it marks | — |
| `--like <lane>` | follow another lane's look | — |

A layer or a node lies in a lane with `layer --set --lane` or `node --set --lane`.

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical lane --set team --label Team` prints `WRITTEN` and `MADE lane=team`.

### column

**Status:** ✅

`grafical -f <file> column --<verb> <ids>`

| Verb | Does |
|---|---|
| `--set <ids>` | make columns, or change them |
| `--move <ids>` with `--first` · `--last` · `--before` · `--after` | move columns |
| `--remove <ids>` | remove columns and keep their nodes |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--label <text>` | a heading above the first layer | — |
| `--style <styles>` | the styles it marks | — |
| `--first` · `--last` · `--before <column>` · `--after <column>` | the place of a new column | last |

A node follows a column with `node --set --column`, and `label --set --at` moves a heading along its column.

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical column --set left` prints `WRITTEN` and `MADE column=left`.

### wall

**Status:** ✅

`grafical -f <file> wall --<verb> <ids>`

| Verb | Does |
|---|---|
| `--set <ids>` | make walls, or change them |
| `--remove <ids>` | remove walls |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--between <ids>` · `--and <ids>` | the nodes and groups of each side, both required for a new wall | — |
| `--allow <ids>` | the edges · nodes · groups it lets through, as the whole list | — |
| `--label <text>` | the words on its divider | space alone |

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical wall --set w --between web --and db` prints `WRITTEN` and `MADE wall=w`.

### note

**Status:** ✅

`grafical -f <file> note --<verb> <ids>`

A note is named by the node, edge or group it is about.

| Verb | Does |
|---|---|
| `--set <ids>` | put notes on objects, or change them |
| `--remove <ids>` | remove notes |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--text <text>` | a sentence or two, required for a new note | — |
| `--footnote <on\|off>` | a number on its object and the text at the bottom | a card |
| `--align <align>` | `left` · `center` · `right`, for a card | `left` |

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical note --set api --text "Retries twice"` prints `WRITTEN` and `MADE note=api`.

### text

**Status:** ✅

`grafical -f <file> text --<verb> <ids>`

A text is words of the picture's own about no single object, with an ID of its own.

| Verb | Does |
|---|---|
| `--set <ids>` | make texts, or change them |
| `--move <ids>` with the place flags | move texts, in the order given |
| `--remove <ids>` | remove texts |

`--set` takes the words and one of three places, and two places at once are refused:

| Flag | Means | Default |
|---|---|---|
| `--text <text>` | its words, required for a new text | — |
| `--layer <layer>` with `--first` · `--last` · `--before <id>` · `--after <id>` | a cell in a layer, as a node takes one | — |
| `--side <side>` with `--at <at>` | `top` · `bottom` · `left` · `right` of the picture, and a fraction along it from 0 to 1 | — |
| `--foot on` | a line below the picture, in the order the texts were made | — |

A new text needs one place.

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical text --set utc --text "All times are UTC." --foot on` prints `WRITTEN` and `MADE text=utc`.

### label

**Status:** ✅

`grafical -f <file> label --set <ids>`

A label is named by its owner, and its text is the owner's `--label`.

| Verb | Does |
|---|---|
| `--set <ids>` | change how labels look and where they sit |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--style <styles>` | the styles an edge's label marks | — |
| `--align <align>` | `left` · `center` · `right` | `center` |
| `--at <at>` | where a region's label sits along its side or a column's heading along its column, from 0 to 1 | the engine's |
| `--side <side>` · `--place <place>` | a group's label on `top` · `bottom` · `left` · `right`, `inside` · `outside` | — |
| `--seat <seat>` | `on` · `beside`, for an edge's label | `on` |

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical label --set api --align left` prints `WRITTEN` and `CHANGED label=api fields=align`.

### badge

**Status:** ⬜

`grafical -f <file> badge --set <ids>`

A badge is named by its edge, and its number is the edge's `--number`.

| Verb | Does |
|---|---|
| `--set <ids>` | change how step badges look |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--shape <shape>` | `pill` · `box` | `pill` |
| `--hollow <on\|off>` | the canvas's color inside, with the outline and number in the line's color | `off` |
| `--fill <color>` · `--border <color>` | its inside and its outline | the line's color |
| `--border-width <n>` | from 0 to 8, and 0 draws no border | the line's width |
| `--color <color>` | its number | white or dark, whichever reads |
| `--style <styles>` | the styles it marks | — |

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical badge --set pay --shape box` prints `WRITTEN` and `CHANGED badge=pay fields=shape`.

### mark

**Status:** ✅

`grafical -f <file> mark --<verb> <ids>`

A mark is named by its node and slot, such as `api:top-left`.

| Verb | Does |
|---|---|
| `--set <ids>` | put marks on nodes, or change them |
| `--remove <ids>` | take marks off |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--text <text>` · `--file <file>` | its content as text or as an `.svg` or `.png` beside the diagram, one required for a new mark | — |
| `--bg <color>` · `--fg <color>` · `--border <color>` | a text mark's colors | — |
| `--shape <shape>` | `square` · `rounded` · `pill` | `rounded` |
| `--size <size>` | `s` · `m` · `l` | `m` |

**Status of its planned flags:**

- ⬜ `--set` with a `<set>:<name>` mark.
- ⬜ `--shape` takes `box` · `pill` in place of `square` · `rounded` · `pill`, and a plate's round corners are a box's radius.
- ⬜ `--fill` · `--color` in place of `--bg` · `--fg`.
- ⬜ A color takes `#rrggbb` or a hue as on every object, and no bare name such as `red`.

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical mark --set api:top-left --text 🔥` prints `WRITTEN` and `MADE mark=api:top-left`.

### legend

**Status:** ✅

`grafical -f <file> legend --<verb> <ids>`

An entry is named `type:<type>` for a type of node · edge · group, `style:<style>`, `weight:<level>` or `mark:<text>`. A line's dash is named through its edge type, such as `type:async`.

| Verb | Does |
|---|---|
| `--set <ids>` with `--text` | explain a type · a style · a width · a mark with the required text |
| `--move <ids>` with `--first` · `--last` · `--before` · `--after` | put entries of one sort in the order given |
| `--remove <ids>` | take entries away |

The legend as a whole is set on `diagram --set`: `--legend-run` · `--legend-place` · `--legend-frame`.

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical legend --set type:async --text Async` prints `WRITTEN` and `MADE legend=type:async`.

### type

**Status:** ✅

`grafical -f <file> type --<verb> <ids>`

| Verb | Does |
|---|---|
| `--set <ids>` | make the diagram's own types or change them, and a change reaches every object of the type |
| `--remove <ids>` | remove types |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--base <base>` | the type it starts from and the sort it is for, required for a new type | — |
| `--shape <shape>` | a node type's: `box` · `pill` · `cylinder` · `diamond` · `small-diamond` · `dot` · `ring` | its base's |
| `--radius <n>` | a node type's corners where it draws a box, from 0 to 64 | its base's |
| `--dash <dash>` | the lengths of a dash and a gap, such as `"4 3"` | its base's |
| `--head <on\|off>` | an edge type's arrowhead at its end | its base's |
| `--fill <color>` · `--border <color>` · `--border-width <n>` · `--color <color>` | its look | its base's |

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical type --set db --base store --fill "#eeeeff"` prints `WRITTEN` and `MADE type=db`.

### style

**Status:** ✅

`grafical -f <file> style --<verb> <ids>`

| Verb | Does |
|---|---|
| `--set <ids>` | make named looks, or change them |
| `--move <ids>` with `--before` · `--after` | reorder styles, since the later one wins |
| `--remove <ids>` | remove styles and every mark of them |

`--set` takes:

| Flag | Means | Default |
|---|---|---|
| `--fill <color>` · `--border <color>` | the inside and the outline of an object that has them | — |
| `--border-width <n>` | from 0 to 8, and 0 draws no border | — |
| `--color <color>` | an object's text, or an edge's line | — |
| `--margin-top` · `--margin-right` · `--margin-bottom` · `--margin-left <px>` | room outside the object's box on each side, a multiple of 4 | — |
| `--row-gap <px>` · `--column-gap <px>` | the room between layers and between the nodes of a layer, for the diagram | — |
| `--size <size>` | `s` · `m` · `l`, for a node | — |
| `--width <n>` · `--height <n>` | 0.75 · 1.25 · 1.5 · 2 times a node's width or height | — |
| `--shape <shape>` | ⬜ `pill` · `box`, for a badge | — |
| `--hollow <on\|off>` | ⬜ a hollow badge | — |

Every built-in stylesheet holds the styles `compact` · `airy` · `emphasis`.

**Called by:** both

**Prints:** the answer on stdout: `WRITTEN` · `UNCHANGED` · `TRIED` · `REFUSED`, then its sections.

**Fails:** a usage error exits 2, and a refused write exits 1.

**Example:** `grafical -f arch.grafical style --set roomy --margin-left 16 --margin-right 16` prints `WRITTEN` and `MADE style=roomy`.

### show

**Status:** ✅

`grafical -f <file> show [id]`

| Flag | Means | Default |
|---|---|---|
| `--drawn` | how the picture is drawn | the facts |

**Called by:** both

**Prints:** `OK` and a `<diagram>` section in the words of the operations on stdout, an `<object>` section for one ID, or a `<drawing>` section of records with `--drawn`. The `<object>` section names each fact as the file does, in the order of the object's block, then gives the label, the marks and the note on the object as blocks of their own, such as `label api-db-label`, and then what else refers to it.

**Status of its planned output:** ⬜ `show <id>` takes any object, styles and types too, and its `<object>` section gives its place, what it touches, each look with its source, its drawn record and the problems that name it.

**Fails:** a usage error exits 2, and a file that cannot be read exits 1.

**Example:** `grafical -f arch.grafical show` prints `layer app "App": api "Order API" service`.

### check

**Status:** ✅

`grafical -f <file> check`

| Flag | Means | Default |
|---|---|---|
| `--all` | add the defects the engine owns | off |

**Called by:** both

**Prints:** `OK`, or `REFUSED` when it finds an error or a defect, then `<counts>` and every problem in `<problems>` on stdout.

**Fails:** a file every write would refuse exits 1, and an engine-owned defect exits 1 under `--all`.

**Example:** `grafical -f arch.grafical check` prints `OK` and a `<counts>` section.

### render

**Status:** ✅

`grafical -f <file> render`

| Flag | Means | Default |
|---|---|---|
| `--svg [out]` | write only the SVG | beside the file |
| `--png [out]` | write only the PNG | beside the file |
| `--scale <n>` | PNG scale from 1 to 4 | 2 |

**Called by:** both

**Prints:** `OK`, then `<files>` with one path per file, `<counts>` and every warning in `<problems>` on stdout.

**Fails:** a usage error exits 2, and a file that cannot be read or that holds a defect the agent owns is `REFUSED`, exits 1 and writes no file.

**Example:** `grafical -f arch.grafical render --png arch.png` prints `OK` and `arch.png` in its `<files>` section.

### diff

**Status:** ✅

`grafical -f <file> diff [rev]`

The revision is `HEAD` by default.

**Called by:** both

**Prints:** one command line per change on stdout, or `# no changes`. A shell that runs them in order on the revision's file gives the file on disk, unless a picture in between would draw wrong and its line is refused.

**Fails:** a file outside git is `not-in-git` and exits 1.

**Example:** `grafical -f arch.grafical diff HEAD~1` prints `grafical -f arch.grafical edge --set api-cache --from api --to cache --label reads --type call`.

### view

**Status:** ✅

`grafical -f <file> view`

| Flag | Means | Default |
|---|---|---|
| `--port <n>` | the local port | a free one |
| `--no-open` | print the address and open no window | opens a window |

**Called by:** a person

**Prints:** `OK` and an `<address>` section on stdout, and it runs until Ctrl-C.

**Fails:** a usage error exits 2.

**Example:** `grafical -f arch.grafical view --no-open` prints the address on 127.0.0.1.

### library

**Status:** ✅

`grafical library [word]`

**Called by:** both

**Prints:** `OK` and a `<stylesheets>` section on stdout, with one `stylesheet name=<name> about=<text>` record per built-in stylesheet, those whose name or look holds the word when one is given, or `stylesheet -` when none does.

**Fails:** a usage error exits 2.

**Example:** `grafical library dark` prints `stylesheet name=dark about="Light lines on a dark ground."`.

### guide

**Status:** ✅

`grafical guide [name]`

**Called by:** both

**Prints:** the list of guides or one guide on stdout.

**Status of its planned output:** ⬜ `grafical guide` prints the general guidance and names the guide of each kind at its foot, and `composition` goes into it.

**Fails:** an unknown name is `unknown-guide` and exits 2.

**Example:** `grafical guide composition` prints that guide.

## Global flags

| Flag | Means | Default |
|---|---|---|
| `-f` · `--file <file>` | the diagram file, ahead of the command and required | — |
| `--json` | print the answer as one JSON object | off |
| `--try` | answer `TRIED` with the changes and counts the write would make, and write nothing | off |
| `-h` · `--help` | print the page of a command | off |

- `--json` is on every command but `view`, `library` and `guide`.
- `--try` is on every command that writes.

## Exit codes

| Code | Means |
|---|---|
| 0 | it succeeded, with warnings or without |
| 1 | `REFUSED`: something was refused, or a file could not be read |
| 2 | a usage error |

Engine-owned defects exit 1 under `check --all` only.

## Output formats

Every answer but the help, `guide` and `diff` is one keyword alone on its first line, then sections in this order, each in tags and left out when empty:

```text
WRITTEN · UNCHANGED · TRIED · REFUSED · OK
<changes>                  MADE · CHANGED fields= · REMOVED, and by= for a consequence
<warnings>                 new= cleared= total=, then a CLEARED line for each warning gone
<before> <after> <delta>   --try only
<files>                    render only
<counts>                   check and render only
<diagram> <object> <drawing> <stylesheets> <address>   what a command that reads prints
<problems>                 one block per problem
```

⬜ Every answer ends with a `<next>` section, which names the commands and pages that can follow it.

A section's content is indented two spaces, and each level inside it two more. A write lists only the warnings it brought, while `check` and `render` list every warning. A usage error prints its answer on stderr. `diff` prints plain command lines that a shell replays.

```text
WRITTEN
<changes>
  REMOVED node=db
  REMOVED edge=api-db by=node:db
</changes>
<warnings>
  new=1 cleared=0 total=1
</warnings>
<problems>
  WARNING lonely-node
    description: No edge reaches a node: none of its own, and none to its group, layer or lane.
    source: grafical -f arch.grafical node --remove db
    detail:
      node: api
    next: node --remove, edge --set
</problems>
```

**Keywords:**

| Keyword | Means |
|---|---|
| `WRITTEN` | the file was written |
| `UNCHANGED` | what the command asks already holds |
| `TRIED` | `--try` measured the command |
| `REFUSED` | nothing was written, and `<problems>` says why |
| `OK` | a command that only reads succeeded |
| `MADE` · `CHANGED` · `REMOVED` | what happened to one object |
| `CLEARED` | a warning the write took away |
| `ERROR` · `DEFECT` · `WARNING` | the kind of a problem |

**JSON:** `--json` gives the same answer as one object, with a key for each section that applies: `outcome` · `changes` · `warnings` · `before` · `after` · `delta` · `files` · `counts` · `problems`, and the section a read prints.

- `changes` is `[{action, sort, id, fields, by}]`.
- `warnings` is `{new, cleared, total}`.
- Each problem is `{kind, code, description, source, detail, next}`.
- Keywords keep their capitals, such as `"outcome": "WRITTEN"`.
- `diff` gives `{outcome, commands}`.
- `show` gives `diagram` with a list for each sort and the orders as `[{of, items}]`, and a node names its `layer`.
  - Every key is the file's word as the file writes it: `type` · `text` · `border-width` among them.

**Records:** a record is one line of `key=value` fields in the logfmt style, after its keyword where it has one.

- A value that holds a space, a quote or `=` is quoted as JSON.
- A list is comma separated, and `-` stands for none.
- A count by name is `name:n`.
- The keys are the JSON's fields under the same names.

`<counts>` holds one record of `nodes` · `edges` · `crossings` · `bends` · `bent` · `length` · `width` · `height` · `fullest` · `busiest` · `longest` · `passing` · `across` · `tight` · `crowded`.

`show --drawn` prints in its `<drawing>` section `counts`, then one record for each `node`, `group`, `wall`, `note`, `edge`, `gutter` and `legend` entry. An `edge` record gives `id`, `from`, `to`, `leaves`, `enters`, `bends`, `length`, `direct`, `detour`, `skip`, `crosses`, `passes`, `bundle`, and `step` when the edge has one.

**Blocks:** a problem is an `ERROR`, which could not be read or applied, a `DEFECT`, which would draw wrong, or a `WARNING`, which states a measured condition of a written picture.

- `<KIND> <code>` names the kind of problem.
- `description:` is the code's one fixed sentence, and it says what happened and never what to do.
- `source:` says what caused it.
- `detail:` holds the facts one per line, or `detail: -` when there are none.
  - Its `field` names a flag of the command such as `type`, or a fact of a file by its object and attribute such as `node db.type` · `diagram.title` · `type store.shape` · `label api-db-label.at` · `mark db-top-left.slot`.
- `next:` names the commands that can change it in the order the help lists them, or `-`.

The detail starts with `field` and `found`, or `owner` for a defect, and the other facts follow in one fixed order. An empty value or list prints `-`, and a fact that is absent is left out. A key for several things holds a list even of one: `likely`, `near`, `edges`, `ends`, `nodes`, `layers`, `groups`, `lanes`, `between`, `across`, `chain`, `clear`, `gutters`, `allowed`, `takes` and `chars`.

**Source:** the source is the command line as typed, or `already in the file`. A warning a write brought takes the command, and every warning `check` and `render` print takes `already in the file`.

## Environment

`grafical` reads no environment variable of its own.
