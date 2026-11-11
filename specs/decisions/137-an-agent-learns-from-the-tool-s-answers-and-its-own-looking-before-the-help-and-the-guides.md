# 137. An agent learns from the tool's answers and its own looking, before the help and the guides

Decided: 2026-11-12

## The problem

"Help for the tool, guides for best practice" kept the guides apart, and "An agent checks its own picture against a list" sends the agent to one before it stops. Nothing ranked the ways an agent learns what a good picture is. On 2026-11-12 the owner named nine faults in four pictures of one diagram, and the strong model that drew them had taken none for a fault.

## The choice

- The best way is the run itself: prompts · warnings · errors.
- The tool gives the agent rich means to inspect what it drew.
- The help and the guides are useful and come second.
- The tool never writes the answer for the agent.
- Nothing is pressed on an agent before it draws.

## Not chosen

- The guides as the main way to teach composition.
  - The owner ranks them below what the tool says while it runs.
  - Guidance given ahead to every agent makes every diagram alike ("Help for the tool, guides for best practice").
- The engine proposing a composition when asked.
  - The owner did not choose it.
- A composition of the engine's own for each kind of diagram.
  - The owner did not choose it.

## Consequences

What the tool tells counts only when it is acted on. On 2026-10-12 hints that were only printed were followed in 0 of 9 drafts, and in 9 of 11 once a step of the work named them and one command applied them. No warning states any of the nine faults yet, and the check before stopping of "An agent checks its own picture against a list" is not built.
