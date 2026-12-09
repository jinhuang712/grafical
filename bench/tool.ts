// The `grafical` an agent of a round runs: the command line as it is, and a line in the chain's log for each command.
// A transcript cannot give these counts: agents call grafical through a shell function of their own, chain 45 commands
// in one call and send the answers to /dev/null (specs/benchmark.md).
//
//   node bench/tool.ts <log> <the words after grafical>

import { appendFileSync } from "node:fs";
import { run } from "../src/cli/main.ts";
import type { ToolCall } from "./grafical-calls.ts";

const [log = "", ...words] = process.argv.slice(2);
/** Each piece the command printed, on either stream. */
const said: string[] = [];

// Written as the process ends, so that an answer cut off by `| head` is logged too.
process.on("exit", (code) => {
  const call: ToolCall = { words, code, said: said.join("") };
  appendFileSync(log, `${JSON.stringify(call)}\n`);
});

process.exitCode = await run({
  words,
  cwd: process.cwd(),
  env: process.env,
  out: (s) => {
    said.push(s);
    process.stdout.write(s);
  },
  err: (s) => {
    said.push(s);
    process.stderr.write(s);
  },
});
