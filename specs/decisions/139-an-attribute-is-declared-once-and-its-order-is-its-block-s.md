# 139. An attribute is declared once, and its order is its block's

Decided: 2026-11-12

## The problem

One attribute of an object was written out in many places of the code. Seven stood in the object's own file: its type · its schema · its copy from a parsed file · the name its block may hold · the block as written · the block as read · the operation's field. Four more stood outside it. A new look or a new warning adds attributes, and each had to be written in all of them in step.

The copies had drifted too. The diagram's schema, its copy and its operation each named the same attributes in an order of its own. So the problems of a file, the problems of a command and the keys of `show --json` each came in an order that nobody had chosen.

## The choice

The owner chose on 2026-11-12, after a try on the diagram and on a style.

- An attribute is declared once, in a table of its sort of object.
  - The table gives what can be given from it: the type · the schema · the copy · the file form · the operation's field.
  - An attribute that is not one line and one flag says so in its own entry.
    - The title's place is one value, two lines of the file and two flags.
    - The styles an object marks are written as `@a @b`.
    - A note's alignment is `labelAlign` in the model and `align` in the file and on the command line.
  - An entry's check leaves the default out, so a file that holds a default is refused, as the file's form leaves a default out.
  - What only one attribute does stays code in one place, such as the check that a stylesheet exists.
- Everything that every attribute does alike comes from its entry too, as the owner chose on 2026-12-03.
  - That is its flag with the flag's help · its line in `show` · the record of a change · setting it and taking it back with `-`.
  - It is also comparing it · writing a difference as a command · checking that a reference names an object · dropping a removed one.
  - What only one attribute does stays code beside its entry, such as a wall's rule for the edges between its sides.
- The table's order is the order of the sort's block in the file ("The file is blocks of attributes, and a reference carries @").
  - Every place that the table gives follows that order.
- Each sort of object takes two steps.
  - First its table, with every output the same as before.
  - Then one order, and one way to say a default.
  - The second step changes what a user sees, and the owner sees each such change as a list.

## Not chosen

- Each place keeps the order it had, named again beside the table.
  - Built for the diagram on 2026-11-12: every output stayed the same, an attribute was named five times where it had been named seven, and three orders that nobody chose stayed.
- A table that also holds what a command does with the attribute alone.
  - That differs by attribute, and a table of code is no shorter than the code.
- Only the file form and the flags from the table, with setting, comparing and the difference written out for each attribute.
  - On 2026-12-03 a wall's `allow` stood in its table and was still written out in 7 files, and a new attribute took about as many.
- Every sort of object in one change.
  - One sort to a commit lets each be compared with the outputs before it.

## Consequences

An attribute of a style is written once where it was written eight times, and so is each attribute of the diagram after its format and its title, of a column, a note, a type, a text, a text mark, a wall, a lane, a group, a layer, an edge and a node, where it was written seven times. For the diagram, several problems told at once and the keys of `show --json` come in the block's order since 2026-11-12, and nothing else a user sees changed.

A file that says `sizing: auto` was read as one that says nothing, while one that says `lines: square` was refused; since 2026-11-12 both are refused.

Until 2026-12-04 two sorts of object still wrote each attribute out, a label and the legend, and on the others what was required and the four places outside an object's file stayed written out: what a command does · the difference as commands · a flag's help · `show`. The owner said on 2026-11-12 that the help's list of flags and the line of `show` follow the block's order too, which comes when the table gives them.

Since 2026-12-04 the help's flags, the attributes on a line of `show`, the looks an object holds itself and the steps of a difference that say looks and likes come from the tables, so a line of `show` writes `style=a,b` where it wrote `[style a,b]`, `pass=on` where it wrote `[passes bars]`, and shows `like` and an edge's `via` where it showed neither. By the end of that day every sort was on its table, its first attributes too, with setting, comparing, the difference as commands and the checks of a reference; a line of `show` keeps a head of its sort's own, such as an edge's `(a->b)`, which its entries name. A file mark still writes its block by hand, since its size is written unquoted where a text mark quotes it.
