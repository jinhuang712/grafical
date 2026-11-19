// Hand-made transcript events for the tests of the metrics, the grafical calls and the off-tool audit.

export type Usage = { in: number; cw: number; cr: number; out: number };

export function assistant(
  id: string,
  usage: Usage,
  content: unknown[] = [{ type: "text", text: "x" }],
) {
  return {
    type: "assistant",
    message: {
      id,
      content,
      usage: {
        input_tokens: usage.in,
        cache_creation_input_tokens: usage.cw,
        cache_read_input_tokens: usage.cr,
        output_tokens: usage.out,
      },
    },
  };
}

export function toolUse(id: string, name: string, input: Record<string, unknown>) {
  return { type: "tool_use", id, name, input };
}

export function toolResult(id: string, content: string) {
  return {
    type: "user",
    message: { content: [{ type: "tool_result", tool_use_id: id, content, is_error: false }] },
  };
}

/** A tool result that the harness marks as an error. */
export function toolError(id: string, content: string) {
  return {
    type: "user",
    message: { content: [{ type: "tool_result", tool_use_id: id, content, is_error: true }] },
  };
}

export const jsonl = (events: unknown[]) => events.map((e) => JSON.stringify(e)).join("\n");

export const result = {
  type: "result",
  subtype: "success",
  is_error: false,
  session_id: "sess-1",
  total_cost_usd: 0.25,
  duration_ms: 12_500,
  duration_api_ms: 9_000,
  num_turns: 3,
};
