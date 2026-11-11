# 017. A viewer that only shows

Decided: 2026-10-11

## The problem

The owner wants to watch an agent draw, but a window anyone can edit in would bring back placement by hand.

## The choice

`grafical view` shows the diagram as it is now while an agent draws it, and redraws within a moment of every change to the file, from any process. It only shows: nobody edits on it. It lists the last changes beside the picture, because the picture alone does not say what an agent just did.

## Not chosen

- Opening the viewer for every new diagram.
  - Benchmarks and scripts would open windows nobody watches.
- A log of operations kept beside the file.
  - Git already holds the history, and the viewer finds what changed by comparing the last file with the new one.

## Consequences

The viewer serves a page on the local machine only. A node that moved only because the layout flowed again is not listed as a change.
