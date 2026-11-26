# 146. The parts of src are layers, and a part reads only the parts under it

Decided: 2026-11-20

## The problem

The folders of `src` read one another in one ring, so `broom` counted 48 files that import across a cycle between folders, and no folder could be cleared on its own. Three things held the ring. The root of `src` held the files every part reads beside the entry that reads every part. The model read the looks and the layout to check a diagram. The layout's root held 29 files beside four folders, and no folder said which of its three parts it was. The write path stood in the command line, and the benchmark and the tests imported it from there.

## The choice

- The parts are layers in this order, and a part reads only the parts under it: command line · pipeline · checker and renderer · layout and operations · looks · objects · shapes · text measurer · core.
- `src/core/` holds what reads no part: problem codes · records · points and boxes with their geometry.
- The types of the laid-out picture lie in the layout that makes it, at `src/layout/scene.ts`.
- `src/pipeline/` holds one write from the file to a checked picture, and the command line keeps what turns it into an answer.
- The layout's files lie in folders by its parts, which keep an order of their own: stages · text placement · routing · placement · what they share.
- The folder of the looks is `src/theme/` since 2026-11-26, and the owner had first chosen `src/style/` over `look`.
- A test holds both orders, and an import against them is a record in a list that may only shrink.

## Not chosen

- The scene in the core: the scene reads the model's words for a node's type and its look, so it lies above the model.
- The scene as a part of its own under the layout: it held one file of types and no work, so it was named by who may read it and not by what it is.
- The files of the root left where they were: the root would stay in a ring with every part, since the entry reads them all.
- An order kept by `broom` alone: it counts cycles between leaf folders, so it no longer sees the model reading the layout, and it runs only on the owner's machine.

## Consequences

Thirteen imports of the model ran against the order when it was set, eleven to the looks and two to the layout. They were cleared the same day ("A diagram is judged by its own file, and the themes are handed in"), and the test's list is empty. The model then parted into the operations and the objects, and the column grid joined the objects ("Objects say what a diagram is, the layout says where things go, and each thing has one home"). On 2026-11-26 the owner took the scene back into the layout, where it had been a layer of its own, and the shapes took a layer of their own under the objects ("The code is cut by five concepts: element, shape, class, theme and layout"). The same day the operations came to lie beside the layout and over the looks, so that they may ask a theme. The fixed sizes of the layout then moved into the layout, which this decision had not chosen while the outlines of shapes read them: the shapes hold their own sizes since they are a part of their own. The folder of the looks took the name `src/theme/`, so that only an object of the file is called style.
