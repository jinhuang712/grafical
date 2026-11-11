# F11: Getting grafical

```
F11: Getting grafical
├── F11.1: The npm package — install with one command
├── F11.2: An MCP server — operations without a shell
└── F11.3: A skill for agents — an agent finds grafical and knows when to use it
```

How grafical reaches the agent that uses it.

## F11.1: The npm package

grafical installed from npm, so that it runs without a clone.

- **Design:** [12. The command line comes first, and the help is the agent's only reference](../DESIGNS.md#12-the-command-line-comes-first-and-the-help-is-the-agents-only-reference)

**Stories:**

- An engineer installs grafical with one command, to give an agent the tool.

## F11.2: An MCP server

The same operations served to an agent without a shell.

- **Design:** [12. The command line comes first, and the help is the agent's only reference](../DESIGNS.md#12-the-command-line-comes-first-and-the-help-is-the-agents-only-reference)

**Stories:**

- An agent that cannot run commands draws through the server.

## F11.3: A skill for agents

An agent that has grafical installed finds it and knows when a picture calls for it, without the person naming the tool.

- What the skill holds and where it lives is not designed yet.

**Stories:**

- An engineer asks an agent to draw how a service works, to get a grafical picture without saying "grafical".
