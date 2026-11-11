# 026. Edge weights

Decided: 2026-10-13

## The problem

An edge had one emphasis, the thick main path. The owner wants some edges thicker than others, in more than one step.

## The choice

A weight is a named level or a width in pixels. The levels are the agent's usual choice, and a stylesheet may retune them and add its own. Two edges of the same width look the same, whatever their level names.

## Not chosen

- Three fixed levels with fixed widths.
  - The owner wants to retune them.
- A numeric width only, with no names.
  - The agent would pick a different number for every edge, and the reader would have to decode each one.

## Consequences

The file is read before its stylesheet, so a level is checked once the stylesheet is loaded. A width the legend does not explain leaves the reader to guess what it means.
