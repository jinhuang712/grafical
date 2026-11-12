# 086. The file is blocks of attributes, and a reference carries @

Decided: 2026-11-06

## The problem

A form that reads like sentences needs many reserved words, and an ID such as `after` would collide with them. Length is no concern, while a change must stay local and every reference must be checked.

## The choice

An object is a block in braces with one attribute on each line, and it opens with its sort in angle brackets, such as `<node>`. A value that names another object carries `@`. A sort reads as a word and neither form can meet an ID, so no word is reserved. A node states its own memberships, as attributes, and its class is one more attribute. Order is an object of its own, `<order>`, that states only the order inside one region. Nobody searches the file as text: `show` with an ID gives an object's definition and what refers to it.

Blocks of one sort run in the order they were made, and a block never moves. The owner chose it on 2026-11-12: a new block goes after the last of its sort, so the file needs no rule of order.

## Not chosen

- Sentences with no symbols.
  - They need reserved words.
- `@` on every name with `:` and `<` in place of a sort.
  - It has no reserved word, but it reads less well than the sort's own word.
- One line per object with symbols for common relations.
  - A change to one attribute would change the whole line.
- A chain of `after` or a number on each node.
  - One insert would touch two nodes, or one order would have many spellings.
- Containers that list their members.
  - Two branches that add to one layer would conflict on one line.
- Blocks in the order of the places they hold.
  - Moving one node to another layer changed 14 lines, where 2 state the move.
- Blocks sorted by ID.
  - A sort is one more rule to keep, and a renamed object would move.
- A node's and an edge's type written even when it is the default.
  - It would be the one default the file writes, and reading takes a file without it.
- An attribute with no colon after its name.
  - It saves one character a line and reads less like the YAML an agent already knows.

## Consequences

The file is long, and length is no concern. An `@` that names no object is refused. A colon follows each attribute's name, and the owner kept it on 2026-11-09 before the release fixes the form.
