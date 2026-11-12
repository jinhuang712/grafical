# 107. Every noun is changed by `--set`, `--move` and `--remove`

Decided: 2026-11-10

## The problem

A command ran three levels deep with the file in its middle, as in `grafical edge look <file> <id> --color <color>`. Each noun had a verb for each attribute, `--add` stood beside them, and `move` and `plug` stood above the nouns: the command line held 87 verbs. A membership could be stated on the group and on the member, and each region moved in its own way.

## The choice

- **A command is a file, a noun and flags:** `grafical -f <file> edge --set <id> --label <text>`.
  - The file is named with `-f` before the command, and the flag is required.
  - A verb is a flag that takes the IDs, and a call holds one verb.
- **A noun takes up to three verbs.**
  - `--set <ids>` makes an object or changes the attributes it names ("One command is one write, and running it twice changes nothing").
  - `--move <ids>` changes only a place, for a noun that has one.
  - `--remove <ids>` removes, for a noun that can go.
- **One flag sets one attribute**, named as the file names it.
  - `-` gives an attribute back its default.
- **Every move is a place in an order**, stated the same way on every region that has one: `--first` · `--last` · `--before` · `--after`.
  - Several IDs keep the order given, so one command states a whole layer's order.
- **A membership is set on the member**, such as `node --set a --group pay`.
- **An object with no ID of its own is named by what it sits on**: a note by its target · a label by its owner · a mark by its node and slot.
- Three acts are no attribute and keep a verb: `layer --split` · `node --merge` · `group --copy`.

## Not chosen

- The file after the command, or a file that `grafical` remembers.
  - The first reads badly, and the second needs a hidden state that could send a line into the wrong diagram.
- A verb for each attribute.
  - Every new attribute needed a verb of its own.
- `move` and `plug` above the nouns.
  - A move took options that fit only some objects, and plugging is setting an edge's ends.
- An ID in place of a verb, as in `node api --label X`.
  - A command would not say whether it makes, moves or removes.
- Members listed on their group, or moved into it with `--move`.
  - One fact would have two homes.
- A move by a number of slots, as in `--left 1`.
  - It moves one thing a step at a time, and it repeats `--before`.
- Swapping, reversing and plugging as commands.
  - Each gives way to stating the result.

## Consequences

The command line holds 34 verbs in place of 87, and the help of a noun holds every verb on one page. An agent states a draft as `--set` lines, and running them again changes nothing. A group still cannot move up or down a layer, since that moves the layer of every member.
