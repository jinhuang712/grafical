# 150. A sort's file reads no other sort, and what links two sorts lies with the whole diagram

Decided: 2026-11-26

## The problem

The files of `src/objects/` were moved into folders of families on 2026-11-26: classes · texts · nodes · regions · edges. The families read one another in 11 pairs, 9 of them for values, and `broom` counted a ring between folders in 19 files. The owner held that things of one level do not read one another, so a ring shows a cut that is not right yet.

Three things made one sort read another.

- Words that sorts share lay in one sort's file: 8 files read the attributes of a look from the file of a style, and 6 read the alignments of a label from the file of a label.
- One object held another in memory where the file holds a reference: a layer held its nodes, so the file of a layer built and read nodes.
- A question about two sorts lay in one sort's file, such as every node of a diagram in the file of a node, which walks the layers.

Four more things lay where they are not what they are: the file of the whole diagram among the regions · the reading and the writing of a whole file with the file's grammar · `like` among the classes · the built-in types of edge and of group in the files of their sorts.

## The choice

- What a diagram holds is cut in three levels, and each reads only those under it.
  - The whole diagram: which objects a diagram holds · the references between them · a question that needs two sorts · the reading and the writing of a whole file.
  - The sorts: one file for each, which says what one object of the sort is and reads no other sort.
    - It says the fields an object holds, the values they take and its form in the file.
  - The words the sorts share: the declarations of attributes · the grammar of the file.
- A fact that links two sorts lies with the whole diagram, as a rule that links two sorts lies with the operations.
- In memory a diagram holds its objects as the file does, so no object holds another: a node names its layer.
- The folders of the families are made last, when no sort reads another, and a test holds that none does.
- A ring between things of one level is read as a cut that is not right, so it is neither accepted in `broom` nor designed around.

## Not chosen

- The rings accepted in `broom`, since "whether two families import one another decides no place" as the owner had said on 2026-11-25.
  - The owner took it back the next day: a ring that stays after the names are right still says something.
- One order among the families, each reading those before it.
  - Things that read one another in an order are levels and no families.
- The folders made now, with the rings left for later.
  - A folder would draw a border that the code does not keep.
- A layer between the objects and the operations for what links two sorts, as "Objects say what a diagram is, the layout says where things go, and each thing has one home" had already not chosen.
  - The whole diagram is a thing of a diagram and lies in the objects.

## Consequences

The work comes in five steps: the facts that link two sorts go to the whole diagram · the built-in types of edge and of group become data of the theme · the declarations that sorts share go under them · the model in memory holds objects as the file does · the folders. The fourth is the largest, since 76 files read a diagram's layers and 86 read a list of nodes, and it comes forward from the checkpoint of the file form. None of the five changes the file, a command or a picture, and each is held by the same bytes: a file read and written back, the answers of the command line and the pictures. The speed of one operation is measured before and after the fourth step, since a node that names its layer is found by a search.
