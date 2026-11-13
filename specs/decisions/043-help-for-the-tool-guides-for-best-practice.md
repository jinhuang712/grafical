# 043. Help for the tool, guides for best practice

Decided: 2026-10-17

## The problem

In a real setup an agent knows only that a `grafical` command exists, and `--help` is where it looks first. The stage 1 benchmarks hid this, since their prompt told every agent to read a guide first. The help then grew toward one page that listed 15 of the 60 operations, and the owner asked whether agents draw layers and groups only because the help suggests nothing else. One agent spent 32 of its 37 calls reading help, and 11 of them printed a page it did not ask for.

## The choice

- **The help is the reference for the tool.** `grafical --help` and each command's `--help` say how to use `grafical`.
  - The entry page is enough for a first draft: what `grafical` is · how to work · every way to draw by the story it tells · what it does not draw.
  - A command's page is read when the command is used: its usage · its options · its own sections.
  - Every page is at most two hops from the entry page.
  - `--help` is the one way to a page, and a wrong command is refused with the one it most likely means.
- **The help gives direction and no numbers.** Advice leaves the call to the model, and a number appears only for a limit `grafical` enforces.
- **The help states no rule for a refusal.** A refusal explains itself ("Refusals say what happened and which commands can change it").
- **The guides hold best practice**, kept apart for an agent that wants it.
  - What a guide holds and how the guides are laid out follow ("A guide guides and is no manual").
  - The traps that are the tool's own stay in the help, such as a type that draws no label.
  - The entry page names the guides once, and no command page names one.

## Not chosen

- The help pointing at a guide to read first.
  - Each hop is a place where an agent stops following.
- A snippet for users to paste into their agent's instructions.
  - It works only where a user adds it.
- One page with all the help and the guides.
  - The owner forbade it, since a page that long decides by its size what is left out.
- A map with guides to read first and flat references of every operation, record and code.
  - A guide is a hop the agent must choose to take, and a page of codes asks the agent to look up what its refusal should have said.
- The guides in the help.
  - Every agent reads them before it draws and draws alike.
- Rules every diagram of a kind must follow.
  - `grafical` refuses only what would draw wrong.
- A `help <command>` command beside `--help`.
  - Two ways to one page are two forms an agent tries.

## Consequences

An agent may draw straight away, and a refusal corrects it where it goes wrong. The conventions of a kind of diagram are the agent's to take or leave: without the type guides Haiku drew a flowchart's Start and End as state-machine dots and was refused 16% of its calls against 3%. The help and the guides rank below what the tool says while it runs ("An agent learns from the tool's answers and its own looking, before the help and the guides").
