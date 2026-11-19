// Reads a headless `stream-json` transcript: JSON Lines with a `system` init event, `assistant`
// and `user` events, and a final `result` event (specs/benchmark.md).

/** The token counts of one API call, as the stream reports them. */
export interface Usage {
  input_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  output_tokens?: number;
}

/** One content block of a message: text, a tool call (`tool_use`) or its answer (`tool_result`). */
export interface ContentBlock {
  type?: string;
  id?: string;
  name?: string;
  input?: Record<string, unknown>;
  text?: string;
  tool_use_id?: string;
  content?: unknown;
  is_error?: boolean;
}

/** One line of a transcript. The fields are the ones the metrics read; the stream holds more. */
export interface TranscriptEvent {
  type?: string;
  subtype?: string;
  session_id?: string;
  model?: string;
  message?: { id?: string; content?: unknown; usage?: Usage };
  /** On the `result` event: the step's totals. */
  usage?: Usage;
  result?: unknown;
  total_cost_usd?: number;
  duration_ms?: number;
  duration_api_ms?: number;
  num_turns?: number;
  is_error?: boolean;
  [field: string]: unknown;
}

/** One tool call of the agent. */
export interface ToolUse {
  id: string;
  name: string;
  input: Record<string, unknown>;
}

/** What a tool answered: its text, and whether the harness marked it an error. */
export interface ToolResult {
  text: string;
  isError: boolean;
}

/** Reads the lines of a transcript. A blank line and a cut-off last line are left out. */
export function parseTranscript(text: string): TranscriptEvent[] {
  const events: TranscriptEvent[] = [];
  for (const line of text.split("\n")) {
    if (line.trim() === "") continue;
    try {
      events.push(JSON.parse(line));
    } catch {
      // A cut-off last line (a run killed by its cap) is kept out, not fatal.
    }
  }
  return events;
}

/** The content blocks of an event's message, none when its content is plain text. */
function blocksOf(e: TranscriptEvent): ContentBlock[] {
  const content = e.message?.content;
  return Array.isArray(content) ? content : [];
}

/** Every tool call of the agent, in order. */
export function toolUses(events: TranscriptEvent[]): ToolUse[] {
  const out: ToolUse[] = [];
  for (const e of events) {
    if (e.type !== "assistant") continue;
    for (const b of blocksOf(e)) {
      if (b.type === "tool_use") {
        out.push({ id: b.id as string, name: b.name as string, input: b.input ?? {} });
      }
    }
  }
  return out;
}

/** The text of a tool result's content: a string, or the text parts of a list. */
function resultText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((part: ContentBlock) => part.text ?? "").join("");
}

/** The answer to every tool call, by tool_use id. */
export function toolResults(events: TranscriptEvent[]): Map<string, ToolResult> {
  const out = new Map<string, ToolResult>();
  for (const e of events) {
    if (e.type !== "user") continue;
    for (const b of blocksOf(e)) {
      if (b.type !== "tool_result") continue;
      out.set(b.tool_use_id as string, {
        text: resultText(b.content),
        isError: b.is_error === true,
      });
    }
  }
  return out;
}

/** The command of a Bash call, or undefined for any other tool. */
export function bashCommand(t: ToolUse): string | undefined {
  const command = t.input.command;
  return t.name === "Bash" && typeof command === "string" ? command : undefined;
}
