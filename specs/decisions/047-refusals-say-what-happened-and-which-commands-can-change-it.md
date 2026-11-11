# 047. Refusals say what happened and which commands can change it

Decided: 2026-10-18

## The problem

Agents got stuck where a refusal did not say clearly what had happened or which command could act. In one round the scale drafts were refused 19% to 26% of their calls. One change step met `title-blocked` for 15 calls: the record named the places clear of edges but no command, and the edge in the way came from another operation than the one the agent changed.

## The choice

grafical reports what happened and never teaches. A refusal gives the facts and the names of the commands that can change them, and never a command line with IDs or values filled in.

- **One block per problem**, with its kind · its code · its description · its source · its detail · its next.
- **Three kinds.** An `ERROR` could not be read or applied, a `DEFECT` would draw wrong and a `WARNING` is written and states a measured condition.
- **A description per code.** One fixed sentence says what happened and not what to do, and it is never made for the case at hand.
- **The source** says what caused the problem: the command or `already in the file`.
- **The detail** gives one fact per line, and carries what the agent needs to find the change itself.
- **Next** names the commands that can change it and never IDs, values or options.
- **`likely` is a value.** A word grafical does not know is answered with the word it most likely means, and never with a command line.
- **The help states no rule for a refusal.** A second copy of what the block says goes stale, and it is a rule in words before any mistake.

## Not chosen

- Generated fix commands.
  - They choose for the agent and teach a form that the agent copies without reading.
- A sentence made for each case, such as "move pricing-svc out of row-upstream".
  - It is advice in prose worded its own way each time ("Records over prose").
- One-line records for refusals.
  - A dozen `key=value` fields said what was there, and not what had happened or which command could act.
- A "When refused" section on each help page, written by hand or generated.
  - It is read before any mistake, as a rule in words.

## Consequences

The agent spends a step working out the fix from the facts. Each refusal must carry enough to find it: two agents once refused a bar inside a group could not tell why until the block said which layers the group covers.
