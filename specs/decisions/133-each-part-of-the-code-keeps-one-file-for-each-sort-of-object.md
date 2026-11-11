# 133. Each part of the code keeps one file for each sort of object

Decided: 2026-11-11

## The problem

Adding texts touched 27 files, since what grafical knows about one sort of object lay spread across large files of every part: its fields, its check, its file form, its operations, its diff, how it is drawn and how the command line names it. A clean-up whose only aim is code that is easy to keep and to extend needs each sort of object in one place within each part.

## The choice

The owner chose on 2026-11-11 from a drawn tree of the code.

- The parts stay as they are: the model · the layout · the theme · the renderer · the checker · the command line · the text measurer.
- Within a part that deals with objects, each sort of object has a file of its own:
  - the model: its fields · its check · its file form · its operations · its diff
  - the renderer: how it is drawn
  - the command line: its flags · its help page · its line in `show`
  - the layout: the objects that seat their own text, such as a note or the legend
- Each shape of a node has a file of its own in the theme.
- What sees every object at once stays by mechanism: placement · the grid · routing · the checker.
- A new sort of object then takes one file in the model, one in the renderer and one in the command line, and one in the layout when it seats its own text.

## Not chosen

- One folder for each sort of object across the parts.
  - Placement, routing and the checker see every object at once and would have no home.
- Files by concern within each part, such as a folder of operations and a folder of diffs.
  - What the model knows about one object would still lie in several files.

## Consequences

The large files of the model and the renderer give way to one file for each sort of object, and the shared grammar of the file form moves to a folder of its own. The architecture names the same parts in the same folders.
