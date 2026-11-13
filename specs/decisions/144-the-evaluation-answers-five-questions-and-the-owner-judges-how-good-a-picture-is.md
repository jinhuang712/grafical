# 144. The evaluation answers five questions, and the owner judges how good a picture is

Decided: 2026-11-13

## The problem

The evaluation was being settled piece by piece: on 2026-11-13, 29 of its issues sat in seven sub-checkpoints, with no design that joined them. No agent had run since the command line was rebuilt on 2026-11-10. Counts cannot stand in for the owner's eye: in a blind test on 2026-11-12 the owner ranked a picture with 20 crossings above one with 3. The owner asked to design the evaluation as a whole.

## The choice

The evaluation answers five questions:

| Question | Asked | Answered by |
|---|---|---|
| Is `grafical` good enough: its floor · its ceiling · its red line | at each big checkpoint | the owner on the blind pages |
| Did a change make the pictures better or worse | at each change | machines for counts and defects · the owner for the pictures |
| What do agents lack | at each round | the agents' reflections, tagged by a model and counted by a script |
| What does a picture cost in money and time | at each round | the numbers a script records |
| How does one picture do on each point of the rubric | only when wanted | a model |

- The owner answers the question written before a round, with reasons from the points of the rubric that bear on it.
- Machines check the mechanical defects first and stop any count or defect that gets worse.
- A model may rank a round's pictures and fill the whole rubric, and it screens the pairs of before and after so that the owner looks at those it is unsure of.
- The owner checks a sample of what a model tags or scores.
- No count and no score of a model passes a picture.
- The material that only a tuned `grafical` can be judged on is made when CP8: The hardest pictures starts: the reference pictures · the rubric's pictures · a frozen set of diagrams agents drew.
- Each piece of that material is a challenge a tuned `grafical` can meet with effort, and no bar out of reach.
- The pipeline has two stages: from CP4.2: Command use a round answers what agents lack and what a picture costs · from CP8.4: The MVP bar a model screens pictures by the rubric.

## Not chosen

- Counts deciding whether a change made the pictures better: they did not predict the owner's ranking on 2026-11-12.
- A model's score passing a picture: how good a picture is stays the owner's to say ("A picture is judged by how it reads").
- The owner filling the whole rubric for every picture: a round of a dozen pictures asks over two hundred judgements, and a tired eye scores unevenly.
- The material made now: it would measure a tool not yet tuned, and a bar it cannot reach says nothing.

## Consequences

Every question but the cost needs a round with today's commands. The owner's time is the scarce part, so a model screens before the owner looks, and its agreement with the owner is measured before a round leans on it.
