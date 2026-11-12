# 038. A layer with no node as one bar

Decided: 2026-10-16

## The problem

Redrawing a dispatch diagram, the owner said "gateway becomes a horizontal long layer". An edge could end at a layer drawn as a band ("Edges that end at containers"), but a layer with no node was refused. So a gateway or a message bus had to keep a node inside its band, and the picture said "gateway" twice.

## The choice

- A layer with no node that is drawn is one bar across the content, with its name in it.
  - It is drawn when an edge ends at it or the agent gives it a look ("Layers unseen, groups as systems").
  - Its look is the agent's: a box's paint for a gateway that is a thing itself, or a band's.
  - Its styles and its own `fill` · `border` · `border-width` · `color` lie over that paint, as on a node.
- Edges meet it straight past their other ends, and the engine adds no node.
- An edge that passes a bar says so, or the write is refused as `bar-crossed`.
  - A reader takes an edge drawn over a gateway for an edge through it.
- An edge between two bars is refused as `bar-to-bar`, since neither end says where the edge goes across.
- A bar may cross a group's frame, and it is drawn over the frame.
  - It may not overlap a node or a label.
- A bar's name sits in its middle, since a bar is one thing across the picture.
  - An edge near the middle sends it to the first clear stretch from the left.
  - A fraction the agent states still places it.

## Not chosen

- An edge that passes the bar drawn over it with no fact.
  - It hides the question of whether the edge goes through the gateway.
- An opening cut in the bar where an edge passes.
  - Many passing edges would draw the bar in pieces.
- Passing edges routed round the bar's ends.
  - They are long edges with more bends.
- An allow list on the layer, as a wall has.
  - The owner asked for a flag on the edge.
- One look for every bar, set only in a stylesheet.
  - A gateway and a layer in one picture may want different looks.
- A node's height for the bar.
  - It would read as one very wide node.
- Refusing a bar between the first and last layers of a group.
  - An agent that wanted one message bus across several teams drew a queue node instead, and the only real limit is an overlap.
- Moving such a bar out of the group for the agent.
  - The engine would be choosing a layer.
- The name at the bar's left end.
  - It reads as the name of the bar's first stretch.

## Consequences

A bar takes 40 px instead of a band's head and padding. A group is no longer one unbroken frame where a bar crosses it, and a title on the group's side that the bar would cover refuses the write as `bar-in-group`.
