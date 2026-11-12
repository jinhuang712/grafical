# 120. A feature is weighed by its class and not by a measure

Decided: 2026-11-11

## The problem

The proposal said each new fact stays only if it measurably helps. Dashed frames, stacked bars and notes anywhere were agreed with no measure, and three facts that steer an edge stayed though no picture showed they help. The rule and the work disagreed. Nothing said when to build a feature either: clean edges and the npm package were both must-haves, though one changes every picture and the other no picture.

## The choice

- Every feature and sub-feature carries one of five classes, and the owner gives it:
  - **must have:** the basic needs to draw at all.
  - **magical:** it changes what `grafical` can be.
  - **better to have:** it draws better, more or more finely.
  - **invalid:** having it or not makes no difference.
  - **better not to have:** having it makes the product worse.
- A must-have or a magical feature is built first and a better-to-have one after them.
- An invalid or a better-not-to-have feature is not built, and one that exists is removed.
- A feature not yet built has an urgency, by how much it changes the quality of a picture: urgent · normal · not urgent.
- Better-to-have features are planned as big matters, each a body of work that feels whole when it is done.

The classes follow the Kano model of Noriaki Kano and others, "Attractive quality and must-be quality", 1984.

## Not chosen

- A measure before a feature stays.
  - Every feature would cost a benchmark round, and one made for a strong model's fine tuning shows little in a mean.
- No rule.
  - The vocabulary would grow by habit.
- The class alone.
  - It cannot tell clean edges from the npm package.
- Urgency as what the round of the MVP bar needs.
  - The owner judges a feature by the picture alone.

## Consequences

The features index gives each feature its class and its urgency, and a new feature gets both when it is agreed. The counts of which commands agents call help the owner find an invalid feature. A feature that conflicts with the philosophy waits in the open items until the owner decides.
