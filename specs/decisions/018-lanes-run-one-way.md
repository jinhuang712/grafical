# 018. Lanes run one way

Decided: 2026-10-11

## The problem

A diagram must show who owns what, and lanes that run both ways at once would leave a node's place unclear.

## The choice

A lane names who owns what. A diagram's lanes all run one way, as layers or as columns, and the way follows from what the members are: layers make lanes that run as layers, and nodes make lanes that run as columns. The way therefore cannot disagree with the members. A lane's members name it, as a group's do ("Layers unseen, groups as systems").

## Not chosen

- Layers and columns in one diagram, as a grid of lanes and phases.
  - It is the most expressive form and the most work, and columns give a lane process its phases ("Columns beside layers").
- Listing members on the lane.
  - Every other membership in the file is named by the member.
- A setting for the way lanes run.
  - It would be one more fact that could disagree with the members.

## Consequences

Lanes that run as columns keep every layer in lane order on every write, so that each lane takes a block of the grid. A node outside its lane is a defect the engine owns, `lane-stray`. An edge to such a lane leaves its source by no side, since the lane's border would cut a side exit to a stub.
