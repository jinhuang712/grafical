# 116. Every object names its shapes with one set of words

Decided: 2026-11-11

## The problem

A node type took `box` · `round` · `pill` and a mark took `square` · `rounded` · `pill` for the same outlines. That broke "An attribute means the same on every object it fits", and a badge was about to take a shape as well.

## The choice

`shape` takes the words of a node type on every object: `box` for a rectangle, `round` for one with round corners and `pill` for a capsule. A mark's `square` and `rounded` become `box` and `round`, and the old words are refused.

## Not chosen

- The words of a mark for the badge, with both sets kept.
  - An agent would learn which object takes which word.
- `square` and `rounded` on every object.
  - A node's box is seldom square, and a type has eight shapes to name.

## Consequences

A mark written with `square` or `rounded` is refused before the first release, and the refusal lists the words it takes.
