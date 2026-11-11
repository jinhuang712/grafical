# 030. Notes as callouts or footnotes

Decided: 2026-10-14

## The problem

A note is a short text that keeps detail out of extra nodes, attached to what it is about. Asked whether it should be a card beside its target or a numbered footnote, the owner chose both. The engine then turned a card with no room into a footnote the agent never asked for: 61% of the notes over 2,000 fuzz seeds.

## The choice

- A note is a card beside its target or a footnote, as the agent states.
  - A note is a card unless the agent states a footnote.
- The engine seats a card and never turns it into a footnote.
  - A card keeps clear of every node, edge, text and other card, and nothing moves for it ("A label moves no node and no edge").
  - A card with no room refuses the write as `label-blocked`.
- Each footnote starts with its target's name, so a reader finds it even where its number found no clear place.
- One target takes one note.

## Not chosen

- Callouts only.
  - A dense picture has no room, and moving nodes to make room would break stability.
- Footnotes only.
  - A reader looks away from what the note is about, even when there is room beside it.
- A card with no room that the engine makes a footnote.
  - The engine would choose the note's form for the agent.
- A note that the agent places.
  - A note belongs beside its object, and words about no single object are a text ("A text is the picture's own words, and a note is words about one object").
- Several notes on one target.
  - One note holds a sentence or two, and more is a node or a second diagram.

## Consequences

Dense pictures seldom have room for a card, since nothing moves for one, so an agent should expect to state footnotes there.
