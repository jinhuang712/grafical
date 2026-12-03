// The diagram noun: its flags, its help pages and its line in `show`.

import { DIAGRAM_ATTRIBUTES, type Diagram } from "../../objects/diagram.ts";
import type { Noun } from "./shared.ts";

/** The example of `grafical diagram --set --help`: a whole draft, one command a line, which the tests build and check. */
const EXAMPLE_DRAFT = `grafical -f orders.grafical diagram --set --title "Order desk and shipping" --subtitle "Two services coupled only by the shared orders database."
grafical -f orders.grafical layer --set row-callers --label Callers
grafical -f orders.grafical layer --set row-entry --label Entry
grafical -f orders.grafical layer --set row-core --label Core
grafical -f orders.grafical layer --set row-store --label Store
grafical -f orders.grafical node --set shoppers --layer row-callers --label Shoppers --sublabel "web, mobile" --type actor
grafical -f orders.grafical node --set gateway --layer row-entry --label "API gateway" --sublabel "REST, :8080"
grafical -f orders.grafical node --set checkout --layer row-core --label checkout --sublabel "validate, price"
grafical -f orders.grafical node --set events --layer row-core --label "order topics" --sublabel "3 broker topics" --type queue --last
grafical -f orders.grafical node --set dispatcher --layer row-core --label dispatcher --sublabel "one per carrier" --last
grafical -f orders.grafical node --set orders-db --layer row-store --label "Orders DB" --sublabel "orders, parcels" --type store --style +emphasis
grafical -f orders.grafical group --set order-desk --label order-desk
grafical -f orders.grafical group --set shipping --label shipping
grafical -f orders.grafical node --set gateway,checkout --group order-desk
grafical -f orders.grafical node --set events,dispatcher --group shipping
grafical -f orders.grafical edge --set shoppers-gateway --from shoppers --to gateway
grafical -f orders.grafical edge --set gateway-checkout --from gateway --to checkout
grafical -f orders.grafical edge --set checkout-events --from checkout --to events --label publish --type async
grafical -f orders.grafical edge --set events-dispatcher --from events --to dispatcher --type async
grafical -f orders.grafical edge --set checkout-db --from checkout --to orders-db
grafical -f orders.grafical edge --set dispatcher-db --from dispatcher --to orders-db --label persist
grafical -f orders.grafical render
`;

const indent = (text: string) =>
  text
    .split("\n")
    .map((l) => (l === "" ? l : `  ${l}`))
    .join("\n");

export const diagram: Noun = {
  name: "diagram",
  about: "the whole diagram",
  verbs: [
    {
      noun: "diagram",
      verb: "set",
      own: DIAGRAM_ATTRIBUTES.own,
      about: "make the file, or change the whole diagram",
      args: [],
      flags: [
        ["--title <text>", "the title; the file is made with one"],
        ...DIAGRAM_ATTRIBUTES.help,
      ],
    },
  ],
  pages: {
    "diagram set": {
      about: `Make the diagram file, named <name>.grafical, or change the whole diagram. The file
is made with a --title; every other option changes what it names and keeps the rest.`,
      after: `
Good to know:
  - The title names the system or process. The subtitle says in one
    sentence what the diagram shows. The caption says what it leaves out.
  - Leave --stylesheet, --sizing and --style out unless the user asks.
  - Next, draw the draft one command at a time: layers first, then nodes,
    then groups and lanes, then edges.
  - An id is lowercase letters, digits, ".", "_" or "-", and unique across
    layers, nodes, groups, lanes and edges: a node cannot share its layer's id.
  - Give - to an option to clear it, or to set it back to its default.
  - The legend as a whole is set here: --legend-run (grid by kind, across or
    down), --legend-place (beside-title, under-title or under-picture) and
    --legend-frame (on draws a light frame around it, off by default).

Example: two systems around a shared store
${indent(EXAMPLE_DRAFT)}`,
    },
  },
};

/** The diagram's own line with the attributes it holds in the order of its block, then its subtitle and its caption. */
export function showDiagramHead(d: Diagram): string[] {
  const { subtitle, caption, ...held } = d;
  const lines = [`diagram ${JSON.stringify(d.title)}${DIAGRAM_ATTRIBUTES.show(held)}`];
  if (subtitle !== undefined) lines.push(`subtitle ${JSON.stringify(subtitle)}`);
  if (caption !== undefined) lines.push(`caption ${JSON.stringify(caption)}`);
  return lines;
}
