# 155. Each drawn thing is one of five things, and every part asks by them

Decided: 2026-12-03

## The problem

The layout, the checker and the renderer each ask the laid-out picture what a text, an edge or a rounded corner must keep clear of, and on 2026-12-03 about 20 lists answered, each naming the sorts it holds. They disagreed at about 15 points. A text of a cell was solid for the checker and missing for a rounded corner, a mark stuck out of its node and only a badge kept off it, the layout kept an edge's label off a group's title and the checker never looked, and a blocked bar label was reported twice. Each new sort of drawn thing meant a line in each list, and nothing said which list was right.

## The choice

- Each sort of drawn thing says once which of five things it is, and its footprint is the box it draws.
  - **Solid:** nothing is drawn over it, and an edge meets it only where it ends there or is let through, such as a node, a text of a cell or a bar.
    - A bar runs across the picture, so it lies over groups and an edge passes it where the agent lets it.
  - **Text:** words or a picture outside a node, which an edge does not cross and another text keeps off, such as a label, a badge, a title, a note, a mark or the legend.
  - **Frame:** the outline of a region, which a text lies wholly inside or wholly outside, such as a group, a band or a lane.
    - An edge crosses a frame and never runs along its outline, whichever region it is, as the owner chose on 2026-12-03 after an edge was found along a group's frame in 6 of 200 fuzz seeds.
  - **Line:** an edge, a wall's divider or a note's dotted line, which a text keeps off.
  - **Space:** a wall, which no text enters and an edge crosses only where it allows.
- Every part that keeps one thing clear of another asks by these five and names no sort.
  - Each seeker keeps its own distances, which the specs give, such as 4 px for an edge's label and 8 px for a note's card.
  - A text never keeps clear of what it sits on: a mark of its node, a label of its edge, a title of its group, and a wall that its edge is let through.
  - A text is drawn over every frame, so a frame's fill never hides it.
  - A seeker sees what was drawn before it, so the order in which the layout seats things still decides what each one meets.
- Where two lists disagreed, the answer follows what the thing is, as the owner chose on 2026-12-03.
  - A picture that changes for it goes to the owner before and after.
- Which of two things meeting is at fault, and so who owns the defect, is asked apart: the one placed later.
  - What is placed first follows the tiers of "What a drawn thing keeps off follows where its place comes from".
  - An edge near a group's title stays the agent's `title-blocked`, and a text with no clear place stays `label-blocked`, each reported once.

## Not chosen

- Each list kept as it was, with its sorts named.
  - The lists disagree and a new sort has to be added to each.
- Today's answer kept wherever a picture would change.
  - It keeps an exception to hold a picture still, where each question has one answer in one place.
- A table of every sort against every part that asks.
  - It has a cell for each pair, and the cells drift apart as the lists did.
- A group's frame kept apart from a lane's in the router, as a box an edge may run along.
  - An edge along a frame merges with its line, and nothing in what a group is asks for it.

## Consequences

A new sort of drawn thing says what it is in one place, and every part keeps clear of it from then on. Pictures change where a list had left a thing out, such as a rounded corner that now keeps off a text of a cell. What each seeker keeps off and how far is still the seeker's, so a spec that lists what a text keeps clear of names the five things and not the sorts.
