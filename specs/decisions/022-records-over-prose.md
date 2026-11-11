# 022. Records over prose

Decided: 2026-10-13

## The problem

grafical had begun to judge and advise in prose: warnings that a diagram has too many nodes "for one story", hints that picked moves by grafical's own idea of better, refusals that explained in sentences. Understanding a diagram is the agent's job, and grafical gives it the facts to do it.

## The choice

- **What the diagram is:** `show` gives the facts of the file.
- **How it is drawn:** a record of each node, each edge and the totals, so that the agent judges the drawing from numbers as well as by looking.
- **What a change would do:** `--try` measures a command without writing it.
  - The agent decides what to try, and grafical measures.
- **Counts carry no threshold and no advice.**
- **The form is records:** one line of `key=value` fields in the logfmt style, under the names the JSON uses.
- **The help is documentation and not output about a diagram**, so its principles and examples stay.

## Not chosen

- Phrases with the numbers in them, such as "most nodes in a row 4 (outside)".
  - The agent has to parse English to get the number, and each phrase is worded its own way.
- A table with a header row.
  - A column is read by its position, so an agent that reads one row alone cannot tell which number is which.
- Advice in the output, however helpful.
  - It decides for the agent, and one reader's advice is not another's.
- Hints: the engine searching for rearrangements and printing the best as commands.
  - Which moves to try is a judgement that is the agent's.

## Consequences

Counts, `show --drawn` and `--try` are records, while a refusal, a defect and a warning are blocks with one fixed sentence per code ("Refusals say what happened and which commands can change it"). grafical never says what looks wrong, so a record must carry what an agent needs to see it, such as an edge's length beside the shortest it could be and which edges leave as one bundle.
