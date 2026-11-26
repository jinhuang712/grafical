import { describe, expect, it } from "vitest";
import type { Diagram } from "../../src/objects/diagram.ts";
import {
  labelled,
  labelOf,
  labelsOf,
  setLabel,
  takeLabel,
  titleOf,
  withLabel,
} from "../../src/objects/labels.ts";
import { layered } from "../fixtures/build.ts";

/** A diagram with a label on an object of every sort that may hold one, and an edge and a column with none. */
function sample(): Diagram {
  return {
    grafical: 1,
    title: "T",
    ...layered([
      { id: "top", label: "Top", labelAt: 0.25, nodes: [{ id: "a", label: "A", kind: "service" }] },
      { id: "bot", nodes: [{ id: "b", label: "B", kind: "service" }] },
    ]),
    groups: [
      {
        id: "g",
        label: "Shop",
        sublabel: "write side",
        titleAt: { at: 1, side: "bottom", place: "outside" },
      },
      { id: "h", label: "Hub" },
    ],
    lanes: [{ id: "ops", label: "Ops", labelAlign: "right", labelAt: 0.5 }],
    columns: [{ id: "c1", label: "One", labelAt: 0 }, { id: "c2" }],
    walls: [{ id: "w", between: ["a"], and: ["b"], label: "Trust", labelAlign: "left" }],
    edges: [
      {
        id: "e",
        from: "a",
        to: "b",
        kind: "call",
        label: "pays",
        labelAlign: "left",
        seat: "beside",
        labelStyle: ["loud"],
        labelLook: { color: "#ff0000" },
      },
      { id: "f", from: "b", to: "a", kind: "call" },
    ],
  };
}

describe("the questions of a label", () => {
  it("gives an edge's label in its own words", () => {
    expect(labelOf(sample(), "e")).toEqual({
      text: "pays",
      align: "left",
      seat: "beside",
      style: ["loud"],
      look: { color: "#ff0000" },
    });
  });

  it("gives a layer's, a lane's, a column's and a wall's label, each with what its sort holds", () => {
    const d = sample();
    expect(labelOf(d, "top")).toEqual({ text: "Top", at: 0.25 });
    expect(labelOf(d, "ops")).toEqual({ text: "Ops", align: "right", at: 0.5 });
    expect(labelOf(d, "c1")).toEqual({ text: "One", at: 0 });
    expect(labelOf(d, "w")).toEqual({ text: "Trust", align: "left" });
  });

  it("gives a group's label with its second line and its place as at, side and place", () => {
    const d = sample();
    expect(labelOf(d, "g")).toEqual({
      text: "Shop",
      sublabel: "write side",
      at: 1,
      side: "bottom",
      place: "outside",
    });
    expect(labelOf(d, "h")).toEqual({ text: "Hub" });
  });

  it("gives nothing for an object with no label, for a node, and for an unknown id", () => {
    const d = sample();
    expect(labelOf(d, "f")).toBeUndefined();
    expect(labelOf(d, "bot")).toBeUndefined();
    expect(labelOf(d, "c2")).toBeUndefined();
    expect(labelOf(d, "a")).toBeUndefined();
    expect(labelOf(d, "zz")).toBeUndefined();
  });

  it("gives the words of a label whose block states no text", () => {
    const d = sample();
    d.layers[1] = { ...(d.layers[1] as Diagram["layers"][number]), labelAt: 0.5 };
    expect(labelOf(d, "bot")).toEqual({ at: 0.5 });
  });

  it("gives every label by its object's id, in the file's order of labels", () => {
    const d = sample();
    const all = labelsOf(d);
    expect([...all.keys()]).toEqual(["top", "g", "h", "ops", "c1", "w", "e"]);
    expect(all.get("e")).toEqual(labelOf(d, "e"));
  });

  it("gives a group's place as one, and none where the label states none", () => {
    const d = sample();
    expect(titleOf(labelOf(d, "g"))).toEqual({ at: 1, side: "bottom", place: "outside" });
    expect(titleOf(labelOf(d, "h"))).toBeUndefined();
    expect(titleOf(undefined)).toBeUndefined();
  });
});

describe("the changes of a label", () => {
  it("sets the words a change names, takes off those it names as undefined, and keeps the rest", () => {
    const d = sample();
    setLabel(d, "e", { text: "charges", align: undefined, style: ["quiet"] });
    expect(labelOf(d, "e")).toEqual({
      text: "charges",
      seat: "beside",
      style: ["quiet"],
      look: { color: "#ff0000" },
    });
  });

  it("puts a label on an object that had none with its text", () => {
    const d = sample();
    setLabel(d, "f", { text: "back" });
    setLabel(d, "c2", { text: "Two", at: 1 });
    expect(labelOf(d, "f")).toEqual({ text: "back" });
    expect(labelOf(d, "c2")).toEqual({ text: "Two", at: 1 });
  });

  it("keeps no list or look of the caller's", () => {
    const d = sample();
    const style = ["quiet"];
    setLabel(d, "e", { style });
    style.push("loud");
    expect(labelOf(d, "e")?.style).toEqual(["quiet"]);
  });

  it("sets a head's place along it, a lane's alignment, and a wall's", () => {
    const d = sample();
    setLabel(d, "top", { at: undefined });
    setLabel(d, "ops", { align: "center", at: 1 });
    setLabel(d, "w", { align: undefined });
    expect(labelOf(d, "top")).toEqual({ text: "Top" });
    expect(labelOf(d, "ops")).toEqual({ text: "Ops", align: "center", at: 1 });
    expect(labelOf(d, "w")).toEqual({ text: "Trust" });
  });

  it("sets a group's place with at, side and place together, and takes it off with at", () => {
    const d = sample();
    setLabel(d, "h", { at: 0.5, side: "left", place: "inside" });
    setLabel(d, "g", { sublabel: undefined, at: undefined });
    expect(labelOf(d, "h")).toEqual({ text: "Hub", at: 0.5, side: "left", place: "inside" });
    expect(labelOf(d, "g")).toEqual({ text: "Shop" });
  });

  it("passes over a word the sort does not hold", () => {
    const d = sample();
    setLabel(d, "w", { seat: "beside", at: 0.5 });
    expect(labelOf(d, "w")).toEqual({ text: "Trust", align: "left" });
  });

  it("takes a label off with every word of it, and leaves a group's and a lane's", () => {
    const d = sample();
    takeLabel(d, "e");
    takeLabel(d, "top");
    takeLabel(d, "c1");
    takeLabel(d, "w");
    takeLabel(d, "g");
    takeLabel(d, "ops");
    takeLabel(d, "zz");
    expect([...labelsOf(d).keys()]).toEqual(["g", "h", "ops"]);
    expect("labelLook" in (d.edges[0] as object)).toBe(false);
  });
});

describe("the new and the derived objects", () => {
  it("makes a group, a lane or a layer with its label first after its id", () => {
    expect(labelled("group", "g", { text: "Shop", sublabel: "write side" })).toEqual({
      id: "g",
      label: "Shop",
      sublabel: "write side",
    });
    expect(Object.keys(labelled("lane", "ops", { text: "Ops" }))).toEqual(["id", "label"]);
    expect(labelled("layer", "mid", { text: "Mid" })).toEqual({ id: "mid", label: "Mid" });
  });

  it("gives a diagram whose object has another label, and leaves the input as it was", () => {
    const d = sample();
    const out = withLabel(d, "h", { at: 0, side: "top", place: "outside" });
    expect(titleOf(labelOf(out, "h"))).toEqual({ at: 0, side: "top", place: "outside" });
    expect(labelOf(d, "h")).toEqual({ text: "Hub" });
    expect(out.groups?.[0]).toBe(d.groups?.[0]);
    expect(out.edges).toBe(d.edges);
    expect(withLabel(d, "zz", { text: "x" })).toBe(d);
  });
});
