# 114. A border width of 0 draws no border

Decided: 2026-11-11

## The problem

The help and CLI.md said a border width runs from 0.5 to 8, while the engine took any number from 0 to 8 and drew 0 as no border. A shape of fill alone, such as a group with no line round it, had no stated way to be drawn.

## The choice

A border width runs from 0 to 8 px, and 0 draws no border, as `border-width: 0` does in CSS. It holds on every object that takes a border, in a style and in a type.

## Not chosen

- Refusing 0 and keeping 0.5 to 8.
  - An agent would hide a border by giving it the fill's color, a second way to say the same thing.
- A word such as `none` for a border's color.
  - It adds a value to every color where a width already says it.

## Consequences

The engine draws as it did, and only the help and the documents change. A width between 0 and 0.5 still draws a hairline, and nothing refuses it.
