import { describe, expect, it } from "vitest";
import { classify, graficalStats } from "../../bench/grafical-calls.ts";
import { computeMetrics } from "../../bench/metrics.ts";
import { PAGES } from "../../src/cli/help.ts";
import { assistant, toolError, toolResult, toolUse } from "./transcript-events.ts";

describe("grafical calls: errors, defects, denials, successes", () => {
  const call = (id: string, command: string) =>
    assistant(`m-${id}`, { in: 1, cw: 1, cr: 1, out: 1 }, [toolUse(id, "Bash", { command })]);
  const denied =
    "Permission to use Bash has been denied because Claude Code is running in don't ask mode.";

  const events = [
    call("g", "grafical -f d.grafical check --help"), // a success, but not an edit
    toolResult("g", PAGES.check?.after ?? ""), // it quotes the failure lines, with placeholders
    call("1", "grafical -f d.grafical node --set a --layer nope --label A --json"),
    toolError("1", '{"outcome":"REFUSED","problems":[{"kind":"ERROR","code":"unknown-layer"}]}'),
    call("2", "grafical -f d.grafical node --set a --layer top --label A --json"), // retry, ok
    toolResult(
      "2",
      '{"outcome":"WRITTEN","changes":[{"action":"MADE","sort":"node","id":"a"}],"warnings":{"new":0,"cleared":[],"total":0}}',
    ),
    call("3", "grafical -f d.grafical node --set b --layer top --label B"), // a defect, as plain text
    toolError("3", "Exit code 1\nREFUSED\n<problems>\n  DEFECT overflow\n    detail:"),
    call("4", 'grafical -f d.grafical node --set b --layer top --label B; echo "exit $?"'), // the harness said no
    toolError("4", denied),
    call("5", "grafical -f d.grafical node --set b --layer top --label B --size s"), // retry, ok
    toolResult("5", "WRITTEN\n<changes>\n  MADE node=b\n</changes>"),
    call(
      "6",
      "grafical -f d.grafical edge --set a-b --from a --to b && grafical -f d.grafical render",
    ), // one call, two commands
    toolResult("6", "WRITTEN\n<changes>\n  MADE edge=a-b\n</changes>"),
    call("7", "grafical -f d.grafical node --set c --layer top"), // an operation error, as plain text
    toolError("7", "Exit code 1\nREFUSED\n<problems>\n  ERROR missing-field\n    detail:"),
    call("8", "ls"), // not grafical
    toolResult("8", "d.grafical"),
  ];

  it("counts per call, in four separate groups", () => {
    const s = graficalStats(events);
    expect(s).toMatchObject({
      calls: 8, // the chained call is one call
      successes: 4,
      editSuccesses: 3,
      opErrors: 2,
      defects: 1,
      permissionDenials: 1,
    });
    expect(s.successes + s.opErrors + s.defects + s.permissionDenials).toBe(s.calls);
  });

  it("counts what the agent read before its first write", () => {
    const read = [
      call("a", "grafical --help"),
      toolResult("a", "Usage: grafical [options] [command]"),
      call("b", 'grafical "node set" --help'),
      toolError("b", "REFUSED\n<problems>\n  ERROR unknown-command\n"),
      call("c", "grafical node --set --help && grafical edge --set --help | head -20"),
      toolResult("c", "Usage: grafical -f <file> node --set"),
      call("d", "grafical guide flowchart; grafical -f d.grafical show"),
      toolResult("d", "OK\n<diagram>"),
      call("e", "grafical -f d.grafical nodee --set a"),
      toolError("e", "REFUSED\n<problems>\n  ERROR unknown-command\n"),
      call("f", "grafical -f d.grafical layer --set top --try"),
      toolResult("f", "TRIED\n<changes>\n  MADE layer=top\n</changes>"),
      call("f2", "grafical -f d.grafical diagram --set --title T"),
      toolResult("f2", "WRITTEN\n<changes>\n  MADE diagram\n</changes>"),
      call("g", "grafical node --help"),
      toolResult("g", "Usage: grafical -f <file> node"),
      call("h", "grafical guide composition"),
      toolResult("h", "Composition"),
    ];
    expect(graficalStats(read).beforeWrite).toEqual({ help: 4, guides: 1, unknownCommands: 2 });
  });

  it("counts a refused write as the first write", () => {
    const read = [
      call("a", "grafical -f d.grafical node --set a --layer nope --label A"),
      toolError("a", "REFUSED\n<problems>\n  ERROR unknown-layer\n"),
      call("b", "grafical node --set --help"),
      toolResult("b", "Usage: grafical -f <file> node --set"),
    ];
    expect(graficalStats(read).beforeWrite).toEqual({ help: 0, guides: 0, unknownCommands: 0 });
  });

  it("leaves denials out of the share grafical itself rejected", () => {
    expect(graficalStats(events).rejectedShare).toBe(3 / 7);
  });

  it("counts a retry when an edit succeeds right after a failure on the same diagram", () => {
    const s = graficalStats(events);
    expect(s.retries).toBe(2); // calls 2 (after an error) and 5 (after a denial)
    expect(s.recovered).toBe(3); // calls 1, 3 and 4 were followed by a success; call 7 was not
  });

  it("keeps different diagrams apart", () => {
    const other = [
      call("a", "grafical -f a.grafical node --set x --layer l --label X"),
      toolError("a", "Exit code 1\nREFUSED\n<problems>\n  ERROR unknown-layer"),
      call("b", "grafical -f b.grafical node --set x --layer l --label X"),
      toolResult("b", "WRITTEN\n<changes>\n  MADE node=x\n</changes>"),
    ];
    expect(graficalStats(other).retries).toBe(0);
  });

  it("classifies a result", () => {
    expect(classify({ text: denied, isError: true })).toBe("denied");
    expect(classify({ text: '{"outcome":"WRITTEN"}', isError: false })).toBe("success");
    expect(classify({ text: '{"outcome":"UNCHANGED"}', isError: false })).toBe("success");
    expect(
      classify({ text: "WRITTEN\n<changes>\n  MADE node=a\n</changes>", isError: false }),
    ).toBe("success");
    expect(classify({ text: "UNCHANGED", isError: false })).toBe("success");
    // The blocks (specs/decisions, "An answer says what happened, and a write reports only what it changed").
    expect(
      classify({ text: "Exit code 1\nREFUSED\n<problems>\n  ERROR unknown-node\n", isError: true }),
    ).toBe("opError");
    expect(
      classify({ text: "Exit code 1\nREFUSED\n<problems>\n  DEFECT overflow\n", isError: true }),
    ).toBe("defect");
    expect(
      classify({
        text: "WRITTEN\n<problems>\n  WARNING bent-edge\n    next: node --move\n</problems>",
        isError: false,
      }),
    ).toBe("success");
    expect(
      classify({
        text: '{"outcome":"REFUSED","problems":[{"kind":"ERROR","code":"unknown-node"}]}',
        isError: true,
      }),
    ).toBe("opError");
    expect(
      classify({
        text: '{"outcome":"REFUSED","problems":[{"kind":"DEFECT","code":"overflow"}]}',
        isError: true,
      }),
    ).toBe("defect");
    expect(
      classify({
        text: '{"outcome":"WRITTEN","problems":[{"kind":"WARNING","code":"bent-edge"}]}',
        isError: false,
      }),
    ).toBe("success");
    // The help quotes the blocks with placeholders: they are not refusals.
    expect(
      classify({
        text: "ERROR|DEFECT|WARNING <code>\nERROR: nothing could be applied",
        isError: false,
      }),
    ).toBe("success");
    expect(classify({ text: "boom", isError: true })).toBe("opError");
  });

  it("is null for the raw arm and set for the grafical arm", () => {
    expect(computeMetrics(events, { arm: "raw", kind: "draft" }).grafical).toBeNull();
    expect(computeMetrics(events, { arm: "grafical", kind: "draft" }).grafical?.calls).toBe(8);
  });
});
