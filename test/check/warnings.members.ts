import { readDiagram } from "../../src/pipeline/apply.ts";
// The diagram the warning tests name members and groups by: groups of nodes with an edge to a hub, and a group with a node
// that has none.

/**
 * A group of three nodes, each with an edge to the hub, inside a group with one more node that has none; a second group
 * whose two nodes each get an edge from the hub, one of them labelled; and a third whose nodes each send the hub an
 * event and a call.
 */
export const members = readDiagram(`<diagram> {
  format: 1
  title: "members"
}

<layer> top {
}

<layer> mid {
}

<layer> low {
}

<group> outer {
}

<group> ctx {
  in: @outer
}

<group> tools {
}

<group> ev {
}

<order> layers {
  of: @diagram
  axis: down
  items:
    @top
    @mid
    @low
}

<order> top-order {
  of: @top
  axis: across
  items:
    @a
    @b
    @c
    @z
}

<order> mid-order {
  of: @mid
  axis: across
  items:
    @hub
}

<order> low-order {
  of: @low
  axis: across
  items:
    @p
    @q
    @r
    @s
}

<node> a {
  type: @service
  text: "A"
  layer: @top
  group: @ctx
}

<node> b {
  type: @service
  text: "B"
  layer: @top
  group: @ctx
}

<node> c {
  type: @service
  text: "C"
  layer: @top
  group: @ctx
}

<node> z {
  type: @service
  text: "Z"
  layer: @top
  group: @outer
}

<node> hub {
  type: @service
  text: "Hub"
  layer: @mid
}

<node> p {
  type: @service
  text: "P"
  layer: @low
  group: @tools
}

<node> q {
  type: @service
  text: "Q"
  layer: @low
  group: @tools
}

<node> r {
  type: @service
  text: "R"
  layer: @low
  group: @ev
}

<node> s {
  type: @service
  text: "S"
  layer: @low
  group: @ev
}

<edge> a-hub {
  from: @a
  to: @hub
  type: @call
}

<edge> b-hub {
  from: @b
  to: @hub
  type: @call
}

<edge> c-hub {
  from: @c
  to: @hub
  type: @call
}

<edge> hub-p {
  from: @hub
  to: @p
  type: @call
}

<edge> hub-q {
  from: @hub
  to: @q
  type: @call
}

<edge> r-hub {
  from: @r
  to: @hub
  type: @async
}

<edge> s-hub {
  from: @s
  to: @hub
  type: @async
}

<edge> r-hub-2 {
  from: @r
  to: @hub
  type: @call
}

<edge> s-hub-2 {
  from: @s
  to: @hub
  type: @call
}

<label> top-label {
  on: @top
  text: "Top"
}

<label> mid-label {
  on: @mid
  text: "Mid"
}

<label> low-label {
  on: @low
  text: "Low"
}

<label> outer-label {
  on: @outer
  text: "Outer"
}

<label> ctx-label {
  on: @ctx
  text: "Context"
}

<label> tools-label {
  on: @tools
  text: "Tools"
}

<label> ev-label {
  on: @ev
  text: "Events"
}

<label> hub-q-label {
  on: @hub-q
  text: "runs"
}
`);
