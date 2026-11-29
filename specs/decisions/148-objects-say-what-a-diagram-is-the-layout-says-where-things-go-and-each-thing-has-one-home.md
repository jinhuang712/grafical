# 148. Objects say what a diagram is, the layout says where things go, and each thing has one home

Decided: 2026-11-20

## The problem

The owner asked three things of the code on 2026-11-20: a new shape or type of node costs little · each thing has one source and one home · a new type of diagram forces no broad rewrite. Four surveys of `src` the same day found what stands in the way.

- A shape is reached only through a type of node: 9 files name the built-in types and 6 name a shape, and a new shape forces a new built-in type.
- The sorts of object are listed in about 20 places, and four of those lists say which sort an ID names.
- An attribute's table gives its type, its schema and its file form, while how it is set, compared, flagged and shown is written out for each attribute.
- What a text keeps off is answered by about 15 lists of sorts that do not agree, and the search for a clear place is written about 6 times.
- 69 files read a diagram's layers, and no part says what belongs to a layered diagram alone.
- Two names each meant two things.
  - `model` named what a diagram may hold and how it changes, beside the models that draw with `grafical`.
  - `engine` named one folder, beside the whole of `grafical` that places, routes, checks and draws.

## The choice

- The first cut of `src` follows what a diagram is: `objects` holds what a diagram holds and no pixel, and `layout` turns objects into positions.
  - `objects` holds the sorts in families: nodes · edges · regions · cells · texts · looks.
  - `operations` holds how objects change, which was the other half of the model.
  - `pipeline` carries one command from the file to its result, which was `src/engine/` and the writing of the file.
  - `layout` stays the name for placing, routing and seating text.
  - `geometry` inside it holds what the layout of every type of diagram shares.
- A sort of object is declared once, and every sort is registered in one place.
  - The file form, the flags with their help and the line of `show` come from the declaration, with the regular part of setting and comparing.
  - What only one sort does stays code in one place.
- A thing lies where it is what it is, and no folder or layer is made only to clear an import.
  - A wall is a region, since it is a space of the picture as a bar is.
  - What the layout gives back lies in the layout.
- A sort's file holds only what is its own, and what links two sorts belongs to neither.
  - A rule that links sorts, such as whether an edge may cross a wall, lies a layer above the objects, with the checks of the whole diagram in the operations.
  - An operation that links sorts, such as merging nodes or copying a group, lies apart from the operations of each sort.
- A shape is one file and a type of node is data, so no list in the code names the built-in types.
- A sort is turned into geometry in one place, and the algorithms of the layout and the checker take geometry and name no sort.
- A type of diagram brings its own regions, cells and layout with the checks and the help only it can state, each at a fixed place, and shares everything else.
- A test holds each of these rules through a list that may only shrink.

## Not chosen

- One folder for each sort of object across the parts.
  - What sees every object at once would have no home, as "One file for each sort of object in every part of the code" found.
- One folder for each type of diagram with its objects and its layout inside.
  - Nodes and edges would belong to one type, and objects would lie beside pixels.
- A layer between the objects and the operations for what derives a fact from two sorts.
  - It would have been made to clear a ring of imports, and it names no thing of a diagram.
- A wall among the edges because it says what an edge may cross.
  - A bar says the same of an edge and is a layer.
- Another name for what a diagram holds.
  - `facts` read odd, `diagram` names the whole and `schema` names the check of a file's fields.
- A narrower scope: the folders, the shapes and the declarations now, and the rest when a second type of diagram comes.
  - The owner chose all of it on 2026-11-20, since most of what the roadmap still holds adds a sort, an attribute, a region or a type of diagram.

## Consequences

The work comes in five steps: the folders · shapes and types · declarations and the registry · one translation to geometry · the places of a type of diagram. The folders of the families wait for the sorts to stop reading one another, as "A sort's file reads no other sort, and what links two sorts lies with the whole diagram" sets on 2026-11-26. The fourth changes pictures where today's lists disagree, and the owner sees each such change. A table that also holds what a command does with an attribute was not chosen in "An attribute is declared once, and its order is its block's", since it was no shorter than the code, so only the regular part of setting and comparing comes from a declaration. That nodes and edges are shared by every type of diagram is an assumption until a second type is built. The code of one type of diagram lies in several parts, as the code of one sort of object does. The column grid moved from the objects to `src/layout/grid/` on 2026-11-29 ("An agent states relations, and the engine turns them into cells of its grid").
