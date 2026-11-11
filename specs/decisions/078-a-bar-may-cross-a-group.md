# 078. A bar may cross a group

Decided: 2026-11-06

## The problem

A bar between the first and last layers of a group was refused as `bar-in-group`, since the group's frame would cover it. An agent that wanted one message bus across several teams drew a queue node instead.

## The choice

A bar may cross a group's frame. It may not overlap a node or a label, and a write that would is refused.

## Not chosen

- Keeping the refusal.
  - The owner holds that the only real limit is an overlap.
- Moving the bar out of the group for the agent.
  - The engine would be choosing a layer.

## Consequences

A group is no longer one unbroken frame where a bar crosses it.

Built on 2026-11-11, after the owner compared three drawings side by side:

- The bar is drawn over the group's frame, so it is whole across the picture and the frame shows above and below it.
- Its name sits as "A bar's name sits in its middle unless an edge passes there" says, inside the group or not.
- A title on the group's side that the bar would cover refuses the write as `bar-in-group`, the only overlap a bar inside a group can make.
- The other drawings were the group's outline drawn again over the bar, and the name moved outside the group.
