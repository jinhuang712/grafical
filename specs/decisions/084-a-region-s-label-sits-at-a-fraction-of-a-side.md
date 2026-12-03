# 084. A region's label sits at a fraction of a side

Decided: 2026-11-06

## The problem

A group's label sat in its head where placement had made room, and in one C4 diagram the owner found it in a weird spot between two edges. The diagram's title sat at the top left with no choice, while a picture the owner drew centres it. A group's label then took 13 named places and other regions took none. The owner holds that a diagram, a group, a layer, a lane and a column are all regions.

## The choice

- The agent states where a region's label sits, and the label sits exactly there.
- The place is three things: a fraction from 0 to 1 along a side · the side · inside or outside the region.
  - At 0.7 the label's own 70% point meets the side's 70% point, so a label never runs past its side.
- No node moves for it, and the edges keep off it ("What a drawn thing keeps off follows where its place comes from").
- A label with no stated place takes the seat its kind has by default.

## Not chosen

- The engine moving a label to the bottom left when the head is crowded, the C4 habit.
  - The engine would choose a look for the agent.
- Left, centre and right as words.
  - A number holds all three, and a second form would be a second way.
- Named places, 13 for a group.
  - Each is a fraction, a side and inside or outside.
- A separate rule for the title.
  - It is one more region.
- Sliding a stated label along its side to the nearest clear stretch.
  - The label would no longer be where the agent said.

## Consequences

A fraction is stated against the label's own region, so it holds when the region moves or grows, and it is a fact as a layer or an order is. It moves no node, and it can move the edges near it. A label inside a region can make the region taller. A title takes `top` or `bottom`, and the label of a layer, a lane or a column takes a fraction along its head and no side.
