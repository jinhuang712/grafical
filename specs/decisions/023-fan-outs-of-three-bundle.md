# 023. Fan-outs of three bundle

Decided: 2026-10-13

## The problem

The owner called a picture "terrible... way too many lines to track", though it had one crossing: one service sent six edges out of one side, each to its own port, turning at six heights on their way to six nodes. Every architecture draft measured that day had a node with four to seven edges.

## The choice

- Three or more unlabelled edges of one style that leave one side of a node leave as a bundle.
  - A bundle is one port and one trunk that splits near its targets.
  - It holds on any side.
- A trunk splits at one knot on one run, and the knot's dot marks the join so that a reader does not take it for a crossing.
- An edge with a label, a number or two arrowheads keeps a port of its own.
- A side with more edges than ports still bundles two or more.

## Not chosen

- Bundling labelled edges.
  - Their labels have no place on a shared trunk.
- Bundling from two edges.
  - Two separate edges are as easy to follow as a trunk that splits.
- A trunk with branches to both sides that splits at two knots.
  - It takes a second track and draws a mark with no meaning of its own.

## Consequences

Three or more edges of one style read as one edge until they split, and a reader cannot tell them apart before the knot. On fifteen architecture drafts the line drawn fell 10%, and on the picture the owner called terrible it fell from 5,272 px to 2,408 px.
