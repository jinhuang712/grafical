# 156. What a drawn thing keeps off follows where its place comes from

Decided: 2026-12-03

## The problem

Once an edge kept off a group's frame as it kept off a lane's, the routes moved in 69 of 200 fuzz seeds, and in 6 of them an edge newly ran onto a group's title or through a wall across. The router kept off a wall up and down and not one across, and off a band's label and not a group's title at a stated place: each was a boundary set for one sort. The first fix proposed set two more, an edge that keeps off walls and not titles. The owner asked for one rule for every sort instead. The owner then asked whether an order of placing makes a picture hang on the order of its commands, and the same diagram written in two orders gave the same file and the same SVG bytes.

## The choice

- Each drawn thing has one of three tiers by where its place comes from.
  - **Fixed:** the agent stated its place or a fixed rule takes it from fixed things alone: a node · a frame · a wall · a bar · a text of a cell · a group's title at a stated place · a column's heading · a lane's head · a band's label · a bar's label at a stated fraction · a mark in its slot.
  - **Routed:** an edge, whose way the engine finds.
  - **Seated:** a text whose place the engine finds clear of the edges: an edge's label · a badge · a note · a footnote's number · a wall's label · a group's title or a bar's label with no stated place.
- A thing keeps off every thing of a higher tier by what that thing is ("Each drawn thing is one of five things, and every part asks by them").
  - An edge goes round a solid · a text · a space that does not let it through, and crosses a frame without running along it.
  - A seated text keeps off the edges and every fixed thing.
- A bar runs across the content, so no edge goes round it and one passes where the agent lets it ("A layer with no node as one bar").
- A tier belongs to the thing and not to its sort.
  - A group's title is fixed at a stated place and seated without one.
- The tier follows from the file alone.
  - The same file gives the same picture whatever order its commands came in.
- A thing that still meets one of a higher tier is reported once and owned as before.
  - It is the agent's `title-blocked` · `label-blocked` · `wall-crossed` where the agent's places leave no other way.

## Not chosen

- A boundary for each sort, such as an edge that keeps off walls and not titles.
  - Each new sort needs a line, and the lines drift apart as the lists of 2026-12-03 did.
- Every text that gives way to every edge by its kind alone.
  - A band's label would give way too, and an agent would move every stated title off edges it cannot see before it writes.
- The order of the commands.
  - The file holds no such order, so a picture would hang on how it was built.

## Consequences

"A text the engine seats moves no node and no edge" now holds only for seated texts. A wall across is routed round as one up and down is ("Walls as space"), and the edges keep off a stated region's label ("A region's label sits at a fraction of a side") and a column's heading ("Columns beside layers"). The router keeps off a corner mark too ("An edge that meets a corner mark refuses the write"). An edge may pass close by a fixed text, such as 10 px from a group's title in fuzz seed 42, and moving a stated title can move the edges near it. A title along a group's side has no y until the gutters are filled, so the router keeps the edges off a box larger than the title.

On 2026-12-03 `pnpm bench diff c4601aca --seeds 200` changed 1 of 20 fixtures and 113 of 200 fuzz seeds: bends 13386 → 13517 · crossings 14208 → 14118 · `wall-crossed` 19 → 9. Of the 200 seeds written as files, none that drew is refused and 6 that were refused draw.
