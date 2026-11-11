# 133. Each part of the code keeps one file for each sort of object

Decided: 2026-11-11

## The problem

Adding texts touched 27 files, since what grafical knows about one sort of object lay spread across large files of every part: its fields, its check, its file form, its operations, its diff, how it is drawn and how the command line names it. A clean-up whose only aim is code that is easy to keep and to extend needs each sort of object in one place within each part.

## The choice

The owner chose on 2026-11-11 from a drawn tree of the code.

- The parts stay as they are: the model · the layout · the theme · the renderer · the checker · the command line · the text measurer.
- Within a part that deals with objects, each sort of object has a file of its own:
  - the model: its fields · its check · its file form in `objects/`, its operations in `apply/` and its diff in `diff/`, each file named after the sort
  - the renderer: how it is drawn
  - the command line: its flags · its help page · its line in `show`
  - the layout: the objects that seat their own text, such as a note or the legend
- Each shape of a node has a file of its own in the theme.
- What sees every object at once stays by mechanism: placement · the grid · routing · the checker.
- A new sort of object then takes one file in the model, one in the renderer and one in the command line, and one in the layout when it seats its own text.

## Not chosen

- One folder for each sort of object across the parts.
  - Placement, routing and the checker see every object at once and would have no home.
- The model's operations and diff in the same file as the object's fields.
  - Built on 2026-11-11, the model then failed as it loaded, since an object's file reads other objects' tables while the operations call each other the other way.
- One folder for each sort of object in the model, holding its fields, its operations and its diff.
  - The owner kept the three folders with one name for each sort.

## Consequences

The large files of the model, the renderer and the command line gave way to one file for each sort of object, and the shared grammar of the file form moved to a folder of its own. A new sort of object takes about six files of its own and a line in about ten lists, where adding texts had touched 27 files. The architecture names the same parts in the same folders. Edge labels, column headings and bars still seat their text in the layout's stages, which share state with them.
