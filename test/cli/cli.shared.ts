// What the tests of one subject share, split from one long file.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runTyped, tempDir } from "./sandbox.ts";

export const dir = tempDir("cli");

export const run = (...args: string[]) => runTyped(dir, args);
export const read = (f: string) => readFileSync(join(dir, f), "utf8");

// tiny: 3 layers, 5 nodes, 4 edges.
export const SINGLE: string[][] = [
  ["diagram", "set", "single.grafical", "--title", "Tiny"],
  ["layer", "set", "single.grafical", "clients", "--label", "Clients"],
  ["layer", "set", "single.grafical", "services", "--label", "Services"],
  ["layer", "set", "single.grafical", "storage", "--label", "Storage"],
  [
    "node",
    "set",
    "single.grafical",
    "web",
    "--layer",
    "clients",
    "--label",
    "Web",
    "--type",
    "actor",
  ],
  [
    "node",
    "set",
    "single.grafical",
    "api",
    "--layer",
    "services",
    "--label",
    "API",
    "--style",
    "+emphasis",
  ],
  [
    "node",
    "set",
    "single.grafical",
    "worker",
    "--layer",
    "services",
    "--label",
    "Worker",
    "--last",
  ],
  [
    "node",
    "set",
    "single.grafical",
    "db",
    "--layer",
    "storage",
    "--label",
    "DB",
    "--type",
    "store",
  ],
  [
    "node",
    "set",
    "single.grafical",
    "mq",
    "--layer",
    "storage",
    "--label",
    "MQ",
    "--type",
    "queue",
    "--last",
  ],
  ["edge", "set", "single.grafical", "web-api", "--from", "web", "--to", "api", "--label", "call"],
  ["edge", "set", "single.grafical", "api-db", "--from", "api", "--to", "db", "--type", "data"],
  ["edge", "set", "single.grafical", "api-mq", "--from", "api", "--to", "mq", "--type", "async"],
  [
    "edge",
    "set",
    "single.grafical",
    "mq-worker",
    "--from",
    "mq",
    "--to",
    "worker",
    "--type",
    "async",
  ],
];
