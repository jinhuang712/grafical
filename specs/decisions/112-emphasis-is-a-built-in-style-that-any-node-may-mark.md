# 112. Emphasis is a built-in style that any node may mark

Decided: 2026-11-11

## The problem

A node stood out with `node --set --emphasis on`, which drew it with the stylesheet's `<style> emphasis`: a fill, a border and a border width, the three things any style sets. That block could not be marked as other styles are, and at most two nodes could stand out, a cap that came with the first code on 2026-10-11 and no decision. An agent had two ways to make a node look different, and the engine judged how many may.

## The choice

- `emphasis` is an ordinary style in every built-in stylesheet, and an object marks it with `--style +emphasis`.
- Any number of objects may mark it.
- `--emphasis` and a node's `emphasis` attribute go.

## Not chosen

- Keeping `--emphasis` and dropping only the cap.
  - It stays a second way to mark one style ("One shortest way for each situation").
- Keeping the cap of two.
  - How much stands out is the agent's taste ("Curation stays with the agent").

## Consequences

A file with `emphasis: true` on a node is refused as an unknown field, and no old form is kept before the first release. A picture where many nodes stand out stands out nowhere, and that is the agent's to see.
