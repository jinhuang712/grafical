# `grafical` — Proposal

> Diagrams that coding agents build in small, checked steps.

## In short

You ask your agent how a service works, and it explains it well: the queue, the retry path, the cache, who calls whom. Then you ask it to draw that. Minutes later you get a clean picture that left out the retry path, or a complete one that is a wall of text with lines through the nodes. You ask for one fix, and the whole picture comes back different. After two rounds you keep the picture that is "all right".

**With `grafical` the agent states the diagram as facts, one small operation at a time: what it holds and where things sit among each other. `grafical` does the coordinates, checks every step and draws the same picture every time, so a fix changes only what was asked.**

## Why it should exist

An agent can explain a system well and still cannot draw it well. A stronger model does not close that gap, since drawing by hand comes down to coordinates and coordinates are the work models get wrong. So every improvement to the picture is expensive, and people and agents both settle for a diagram that is only "all right". The pains below are the moments that show it.

The usual tools sit on two sides. Mermaid is easy for an agent, but it lays the graph out for its author: it has few shapes, little control over the layout and a plain look. SVG and draw.io can draw anything, but only coordinate by coordinate.

<!-- Pictures to come: one set of facts drawn by Mermaid and by `grafical`, side by side. -->

No tool closes the gap. We checked five on 2026-10-10 and a sixth on 2026-11-12, and none combines operations that state facts with places the agent states, stability under change and a file that can be reviewed:

| Tool | Has | Lacks |
|---|---|---|
| LikeC4 | a text model with a layout engine | agents edit whole files · a read-only MCP server |
| draw.io MCP servers | atomic operations · ELK layout | operations take coordinates · ELK lays out everything again |
| `mcp_excalidraw` | atomic operations · browser edits synced back | a layout engine |
| Lark board CLI | Dagre and flexbox layout | agents only rebuild or append |
| `diagram-design` skill | a strong visual style | the model computes coordinates · a cap of 9 nodes |
| `d2` with the `d2mcp` server | a text file · a layout engine · operations on one element | the layout engine chooses where things sit · it lays out everything again |

Sources: [LikeC4's documentation](https://likec4.dev/llms-full.txt), [jgraph/drawio-mcp](https://github.com/jgraph/drawio-mcp), [lgazo/drawio-mcp-server](https://github.com/lgazo/drawio-mcp-server), [yctimlin/mcp_excalidraw](https://github.com/yctimlin/mcp_excalidraw), the `@larksuite/whiteboard-cli` package on npm, the `SKILL.md` of the `diagram-design` skill and [i2y/d2mcp](https://github.com/i2y/d2mcp).

### Pain points

#### Even the strongest model draws badly

A better model does not fix the picture. On 2026-10-12 the owner rated Opus's drafts with no tool 5 of 25, at $0.312 each. The owner reports the same from Opus 5.5 at xhigh effort, and on 2026-11-12 from Fable 5.2 unless a long fine tuning follows.

The agent ends up computing coordinates: where each node goes, how wide it is and where each edge bends. In a test on 2026-10-10, four agents drew the same two services, and each wrote its own script to compute positions. The results had overlapping nodes, clipped text and lines through nodes, and they get worse as the diagram grows.

#### Every fix redraws everything

An agent draws in one shot. To fix one node it draws the whole picture again, and parts nobody asked about move or disappear. Mermaid lays out the whole graph again on every edit. A whiteboard tool with an agent command line accepts only a full rebuild or additions on top.

In the test of 2026-10-10 one diagram cost 2 to 6 minutes and 77k to 144k tokens, before any change was asked for. A fix that draws everything again pays for everything again.

#### Pretty or complete, not both

Tools that make diagrams look good cut content to do it. The `diagram-design` skill caps a picture at 9 nodes, and in the test of 2026-10-10 it left out the retry path and the admin entry points. Without a tool the details stayed, and the judges called the pictures walls of text.

#### The picture cannot be reproduced or reviewed

A pull request that changes the architecture shows the picture as a changed image, so a reviewer cannot see what moved. Ask for the same diagram twice, and it comes back different.

## Why now

Diagram tools were built for a person with a mouse. The one who draws now is often an agent, and diagram tools never made that shift: they still ask it to place every node, which is the part an agent does worst.

| Before | Now |
|---|---|
| a person drags, resizes and routes by hand | an agent describes a system in seconds |
| tools built for hands: a canvas and handles | the one who draws speaks in facts and calls tools |
| a diagram drawn once that goes stale | a diagram that could change with every change to the code |

## The idea

**The agent states facts, and the engine turns them into a picture.**

The agent says everything a fact can say: what the diagram holds, where each node sits among the others, how much room it gets and how it looks. The engine does what only coordinates can do: it gives every node its position, searches every route and seats every text, and it lays the picture out again after every change, like a typesetter after an edit. Each step is checked as it arrives, and a step that would draw wrong is refused with the facts that explain it. A better composition is the agent's to make, and that sets `grafical` apart from a tool that lays a graph out for its author.

The idea rests on four bets, each of which a test can settle:

- **Discrete facts are enough:** a few kinds of fact say a diagram, such as a layer or a group.
- **A weak model gets a floor:** a model that only has to choose well draws a basic diagram worth keeping.
- **A strong model gets a ceiling that rises with it:** a model that understands space and abstraction draws a complex diagram better.
- **Stability can be built in:** a layout computed again from facts keeps the structure a reader already knows.

## What we want

- **Fix one thing without losing the rest:** an operation changes only the facts it names, so a change costs few turns and few tokens.
- **Never place a node by hand:** the agent states facts such as an order or a connection, and the engine gives every node its position and every edge its route.
- **A picture that is complete and clear at once:** a large diagram draws without a defect and without hiding anything, and what to cut stays the agent's choice.
- **Get a good picture from a small model:** a weak model draws a basic diagram that is right and good enough to use, because the tool does the work a model would get wrong.
- **Get a better picture from a better model:** a model that understands space and abstraction says what it sees in facts, so the pictures get better as the models do.
- **Copy a picture and beat it:** an agent given someone else's diagram redraws the same content, and the result looks better.
- **Keep the diagram beside the code:** one `.grafical` file in git gives the same picture on any machine, and a change reads as operations in a diff.

## What we don't want

- **A canvas where people drag nodes:** agents draw diagrams worth keeping with `grafical`, and a person who wants a change asks for it in words.
- **Placement by coordinates for anyone:** coordinates are the work models fail at, and a free position would break the promise that a change keeps every fact it does not name.
- **`grafical` judging the picture:** readers prefer different things, so `grafical` states what it measures and the agent decides whether the diagram reads well.
- **The engine choosing for the agent:** `grafical` never changes what the agent stated to make a picture tidier, since every fact belongs to the agent.
- **A picture of how a thing looks:** a likeness and a technical drawing are other crafts, so `grafical` draws structure and workings in any kind of diagram.
- **The cheapest way to draw:** the picture comes first, so cost and time give way to it up to a line against the other ways to draw.
- **A new language to draw in:** drawing has always been arranging elements, so an agent states facts through operations and never writes the file.

## Who it is for

Coding agents first, and the engineers who ask them for diagrams.

- **The agent** gets a tool it can learn from the command line, which draws what it states and tells it facts back.
- **The engineer** gets a diagram of the system they work on, kept in the repository beside the code and changed with one sentence to the agent.

## Risks

- **The vocabulary grows until it is as hard as coordinates:** each feature is weighed by its class.
  - A must-have or a magical feature is built first.
  - A better-to-have feature waits behind them.
  - An invalid or a better-not-to-have feature goes.
- **Routing through the gaps is not enough for dense diagrams:** the edges were the main complaint of the first full benchmark round, so the agent fixes a bad route by placing nodes and a geometry check counts every defect.
- **Many small operations cost more round trips than one rewrite:** a shell chains many commands in one call, and each round measures cost and time against the other ways to draw.
- **A small model draws what the diagram says badly even when the picture is tidy:** the tool's answers show it what it drew, and the owner reviews each round's pictures.
- **A strong model draws no better than a weak one:** the tool then holds the model down, so each round sets the two side by side and what the strong one could not say becomes a new fact.
- **An agent leaves the composing undone:** none of the 328 first drafts saved by 2026-11-12 gives a busy node room, so the tool states what it measures of the whole picture after every change.
