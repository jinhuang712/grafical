# 121. A warning states a measured condition and judges nothing

Decided: 2026-11-11

## The problem

The stance says `grafical` never judges a diagram, and answers never say what looks wrong. Yet a warning was called what the picture draws poorly, and `crowded-label` reads like a verdict. A reader could not tell whether `grafical` judges.

## The choice

A warning states a condition that can be measured, such as a label with under 8 px of room on two sides, and judges nothing. Its code names the condition, and whether it matters is the agent's to decide. A write reports a warning when it brings or clears one, and never refuses for one.

## Not chosen

- A warning as a judgement, with the stance changed to allow it.
  - The agent would take `grafical`'s taste for its own.
- No warnings, with the counts alone left.
  - The agent would lose where each condition sits.

## Consequences

Every warning keeps a fixed measure, and a new warning comes with one. The documents call a warning a measured condition, and never a picture drawn poorly.
