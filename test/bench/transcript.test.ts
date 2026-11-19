import { describe, expect, it } from "vitest";
import { parseTranscript } from "../../bench/transcript.ts";
import { jsonl } from "./transcript-events.ts";

describe("parseTranscript", () => {
  it("skips blank and cut-off lines", () => {
    const text = `${jsonl([{ type: "system" }])}\n\n{"type":"assis`;
    expect(parseTranscript(text)).toEqual([{ type: "system" }]);
  });
});
