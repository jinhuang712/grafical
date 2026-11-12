# 005. Our own gap router

Decided: 2026-10-11

## The problem

Edges must stay clear of nodes and text, and a change must move only the edges it touches. The routers on offer either lay everything out again or have licenses an MIT project cannot take.

## The choice

Edges run as horizontal and vertical runs through the gutters between layers and the gaps between neighbouring nodes, and never through a node. `grafical` routes them with its own gap router, in three passes:

1. **Path:** each edge's path through the gutters and gaps depends only on the placement and the edge itself.
2. **Channels:** each gutter and gap assigns ports and tracks from the edges inside it alone.
3. **Assembly:** each route is built from the chosen ports, tracks and gaps.

A change therefore spreads to another channel only through edges that use both.

A spike compared it with `libavoid-js` on the public brief of 30 nodes and 41 edges and on a 50-node variant:

| | Our gap router | `libavoid-js` 0.5.0-beta.5 |
|---|---|---|
| No edge through a node, no label collisions | Pass | Pass, after tuning |
| Adding one edge moves only what it touches | Pass | Pass |
| Same SVG bytes on macOS and Linux | Pass | Pass |
| License | MIT, our code | LGPL-2.1-or-later, with conditions on bundled builds |
| Route time, 30 nodes and 50 nodes | 0.09 ms, 0.24 ms | 80 ms, 1,840 ms |
| Unrelated edges drawn on top of each other | 0 | 3 |
| Crossings on the public brief | 68 | 40 |

## Not chosen

- `libavoid-js`.
  - It is LGPL-2.1-or-later, and its npm `latest` is a beta from one maintainer.
  - It took 1.8 s at 50 nodes, too slow to lay out on every change.
  - It drew unrelated edges on top of each other.
- ELK for routing.
  - By its own documentation ELK layered computes its own placement and cannot route around nodes that are already placed.
  - Its fixed-layout algorithm only reuses bend points it is given.
  - Sources, checked on 2026-10-10: the [ELK fixed algorithm reference](https://eclipse.dev/elk/reference/algorithms/org-eclipse-elk-fixed.html) and the [ELK libavoid post](https://eclipse.dev/elk/blog/posts/2022/22-11-17-libavoid.html).
- Graphviz.
  - It is another placement engine and a native binary.

## Consequences

`grafical` owns its router and maintains it. `libavoid-js` crossed less on the public brief, 40 against 68, and the router had to earn that back from node order and rules of its own. The fuzz test keeps looking for a defect the engine owns ("Defects owned by who can fix them").
