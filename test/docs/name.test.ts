// A document writes the tool's name as `grafical`, in a heading too, so that it stands apart from the words around
// it (AGENTS.md, "Rules for the documents"). This test fails on a bare name in prose. A code block, inline code, a
// link's target, an image's alt text, a URL, a path and the `.grafical` file keep their own form.

import { describe, expect, it } from "vitest";
import { documents, prose } from "./documents.ts";

/** What a line keeps as it is: inline code, an image's alt text, a link's target and a URL. */
const KEPT = /``.+?``|`[^`\n]*`|!\[[^\]]*\]|\]\([^)]*\)|<https?:\/\/[^>]*>|https?:\/\/\S+/g;
/** The name on its own: no part of a path, of a longer word or of the `.grafical` file. */
const BARE = /(?<![\w./@#`-])grafical(?![\w/`-]|\.[a-z])/;

describe("the tool's name in the documents", () => {
  it("is written as `grafical` wherever prose names it", () => {
    const files = documents();
    expect(files.length).toBeGreaterThan(0);
    const bare: string[] = [];
    for (const file of files) {
      for (const { n, text } of prose(file)) {
        if (BARE.test(text.replace(KEPT, " ")))
          bare.push(`${file}:${n}: ${text.trim().slice(0, 90)}`);
      }
    }
    expect(bare).toEqual([]);
  });
});
