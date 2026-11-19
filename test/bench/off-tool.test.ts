import { describe, expect, it } from "vitest";
import { computeMetrics } from "../../bench/metrics.ts";
import { offToolCommand } from "../../bench/off-tool.ts";
import { assistant, result, toolUse } from "./transcript-events.ts";

describe("off-tool drawing (hypothesis H4)", () => {
  it("never counts a grafical call", () => {
    expect(offToolCommand("grafical -f d.grafical render --png diagram.png")).toBe(false);
    expect(
      offToolCommand(
        "grafical -f d.grafical node --add a --layer l --label A && grafical -f d.grafical check",
      ),
    ).toBe(false);
  });

  it("counts writing a picture, a drawing program, a drawing script and coordinates", () => {
    expect(offToolCommand("cat > out.svg <<'EOF'")).toBe(true);
    expect(offToolCommand("echo hi > chart.png")).toBe(true);
    expect(offToolCommand("python3 draw.py")).toBe(true);
    expect(offToolCommand("python3 -c 'import matplotlib'")).toBe(true);
    expect(offToolCommand("dot -Tpng g.dot -o diagram.png")).toBe(true);
    expect(offToolCommand('echo \'<rect x="10" y="20"/>\'')).toBe(true);
  });

  it("leaves reading, plain shell and an interpreter that edits a file alone", () => {
    expect(offToolCommand("cat brief.md; ls; echo done")).toBe(false);
    expect(offToolCommand("cat > /tmp/notes.md <<'EOF'")).toBe(false);
    expect(offToolCommand("python3 -c 'import json; fix(\"notes.json\")'")).toBe(false);
    expect(offToolCommand("cat d.grafical | node -e 'x'")).toBe(false);
  });

  it("allows the Mermaid arm its own tool, and nothing else", () => {
    expect(offToolCommand("mmdc -i diagram.mmd -o diagram.png", "mmdc")).toBe(false);
    expect(offToolCommand("mmdc -i diagram.mmd -o diagram.png")).toBe(true);
    expect(offToolCommand("cat > diagram.svg <<'EOF'", "mmdc")).toBe(true);
  });

  it("counts per step, in the grafical and Mermaid arms only", () => {
    const events = [
      assistant("a", { in: 1, cw: 1, cr: 1, out: 1 }, [
        toolUse("1", "Bash", { command: "grafical -f d.grafical render" }),
        toolUse("2", "Bash", { command: "python3 -c 'print(1)'" }),
        toolUse("3", "Bash", { command: "cat > a.svg <<'EOF'" }),
      ]),
      result,
    ];
    expect(computeMetrics(events, { arm: "grafical", kind: "draft" }).offTool).toBe(1);
    // The SVG written by hand counts in both; neither interpreter call names a picture.
    expect(computeMetrics(events, { arm: "mermaid", kind: "draft" }).offTool).toBe(1);
    expect(computeMetrics(events, { arm: "raw", kind: "draft" }).offTool).toBeNull();
  });
});
