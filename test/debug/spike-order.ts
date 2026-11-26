// catalog-sync with the node orders of the phase 0 router spike, for a like-for-like
// comparison of route measures. Run: node test/debug/spike-order.ts

import { layout, routeStats } from "../../src/layout/index.ts";
import type { Diagram } from "../../src/objects/diagram.ts";
import { nodesIn, withLayers } from "../../src/objects/places.ts";
import { createStubMeasurer } from "../../src/text/stub.ts";
import { catalogSync } from "../fixtures/diagrams.ts";
import { defects, mechanical } from "../geometry/checks.ts";
import { say } from "../say.ts";

const spikeOrders: Record<string, string[]> = {
  upstream: ["inventory", "pricing", "merchant", "operators", "promotions", "storefront"],
  topics: ["goods_topics", "ticket_topics", "upstream_change"],
  entry: ["relay", "admin", "grpc", "http"],
  kafka: ["goods_v1", "tickets_v1", "retry_v1"],
  processing: ["goods_pipe", "tickets_pipe", "retry_runner", "full_load", "api_service"],
  stores: [
    "auth",
    "geo",
    "postgres",
    "redis",
    "mongo_control",
    "mongo_catalog",
    "i18n",
    "mongo_inventory",
    "campaign",
  ],
};

export const spikeOrder: Diagram = withLayers(
  catalogSync,
  catalogSync.layers.map((l) => ({
    layer: l,
    nodes: (spikeOrders[l.id] ?? []).map((id) => {
      const n = nodesIn(catalogSync, l).find((x) => x.id === id);
      if (n === undefined) throw new Error(id);
      return n;
    }),
  })),
);

if (import.meta.main) {
  const s = layout(spikeOrder, createStubMeasurer());
  const st = routeStats(s.edges.map((e) => e.points));
  say(`spike order: crossings ${st.crossings}, bends ${st.bends}, length ${st.length}`);
  say(mechanical(defects(s)));
}
