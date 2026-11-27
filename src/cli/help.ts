// The help pages: how to use grafical (specs/decisions, "Help for the tool, guides for best practice"). The entry page
// is read once, before a first draft: what grafical is, how to work, and every way to draw, by the story each tells. A
// command's page is read when the command is used: commander's usage and options, then this file's sections, always in
// this order: When to use, Types, Good to know, Common mistakes, Limits, Output, See also, Example. A page shows the
// ones it has. How common kinds of diagram are usually drawn is not here but in the guides (guides.ts), which no page
// tells an agent to read. Numbers are only the limits grafical enforces.

import { NOUNS } from "./nouns/index.ts";
import type { Page } from "./nouns/shared.ts";

/** What grafical is: the top of `grafical --help`. */
export const PROGRAM_ABOUT = `grafical draws diagrams from facts: what exists and who talks to whom, what
moves where, the steps of a process, the states of a thing. You say which layer
a node is in, what it connects to and which group it belongs to; grafical
places, sizes and routes everything, and refuses a change that would draw
wrong. The diagram is one file, <name>.grafical, kept in git. It
does not draw sequence diagrams, ER or class diagrams, mind maps or timelines
on a time scale, such as Gantt charts.`;

/** The rest of `grafical --help`: how to work, every way to draw, and where the guides are. */
export const PROGRAM_AFTER = `
How to work:
  1. grafical -f <file> diagram --set --title <text> --subtitle <text>
  2. Draw the draft one command at a time: layers, then nodes, then groups
     and lanes, then edges. diagram --set --help shows a whole draft.
  3. grafical -f <file> render and look at the PNG, or read
     grafical -f <file> show --drawn.
  4. Improve one change at a time. A command that writes takes --try, which
     prints the counts before and after it and writes nothing.
  --set makes an object or changes what it names, and run twice it changes
  nothing. A refused command writes nothing; a block for each problem says
  what happened, what caused it and which commands can change it. Never
  edit the file by hand.

Ways to draw, by the story each tells:
  the way things move     layers, top to bottom (layer --set); the order of a
                          layer decides most crossings (node --move)
  a thing, step or state  node --set --type; node --merge for several a reader
                          need not tell apart; mark --set for a mark
  a node beside a node    node --set --attach <node> --side right, which moves
                          with it; node --set --align, directly above or below
  what talks to what      edge --set --from --to --type; an end may be a group,
                          a layer or a lane, for one line to the whole
  one path, in order      edge --set --number numbers its edges; --weight
                          draws it thick
  what every request      a layer with no nodes that edges end at, drawn as
  passes                  one bar: a gateway or a bundle
  one system or team      group --set, nested with --in; node --set --group puts
                          nodes in it; label --set places its label; a second
                          zone is a group --copy
  who does what           lane --set; layer --set or node --set --lane
  two sides               column --set and node --set --column; wall --set keeps
                          two parts apart, and with --label draws a divider
  what the nodes cannot   note --set, a card or a footnote; text --set, words of
  say                     the picture's own; legend --set; the subtitle and
                          the caption (diagram --set)
  how far apart           style --set --row-gap, --column-gap or a margin, and
                          --style on the diagram or on what it spaces; one
                          node's room is node --set --margin-left and the like

How common kinds of diagram are usually drawn, if you want it: grafical guide.
`;

/**
 * Each command's page, by its path ("node add"): `about` is the paragraph under its
 * usage (the parent's list keeps the one-line description), `after` its sections.
 */
export const PAGES: Record<string, Page> = {
  ...Object.fromEntries(NOUNS.flatMap((n) => Object.entries(n.pages))),
  render: {
    about:
      "Write the picture as SVG and PNG beside the file; --svg or --png alone writes only that one.",
    after: `
Good to know:
  - Look at the PNG after a draft, and after any change you are unsure of.
  - Like check, it prints every warning and the counts.
`,
  },
  show: {
    about: `Print a compact view of the diagram: layers, nodes in order, groups, lanes and
edges, in the words of the operations. Read it instead of the file.`,
    after: `
Good to know:
  - --drawn prints how it is drawn, one record per line, as key=value:
      counts ...                    as check prints them
      node id= layer= place= of= width= height= edges= sides= reach=
      group id= members= width= height=
      edge id= from= to= leaves= enters= bends= length= direct= detour=
           skip= crosses= passes= bundle=
      gutter above= below= edges= crossings= tight= crowded=
      wall id= run= length= space= edges=   edges: the edges through it
      note on= as= number= lines=   as: callout or footnote
      text id= place= in= at= width= height= lines=   place: cell, side or foot;
           in: the layer of a cell, or the side; at: along the side
      legend id= width= text=   each type, style and width the picture
           draws, and each named mark, by address (type:async); text=- has
           no entry
    place counts from 1 at the layer's left, and of is how many nodes the
    layer holds; an attached node has layer=-, and its place and of count
    the attached nodes level with it. sides counts a node's edges by side,
    as top:1,bottom:2, and reach is their length together. direct is the
    shortest an edge between its two ends could be, and detour its length
    over direct. skip counts the layers between its ends' layers. passes
    names the layers it runs through without meeting a node of. gutter is
    the space between two neighbouring layers that hold nodes: the edges
    with a run in it, and the crossings, tight pairs and crowded labels in
    it, counted as check's counts are. Sizes and lengths are in pixels; -
    means none. Judge the drawing from them, and change what you decide to
    change.
  - bundle names the edges an edge leaves or arrives with as one: three or
    more lines of one style and width from one side of a node, or two on a
    side too crowded for a port each. A labelled edge is never bundled, so
    a label keeps an edge on its own.
`,
  },
  diff: {
    about: `Print how the file differs from a git revision, HEAD by default, as one command
line per change. Run in order on the revision's file, they give the file on disk.`,
  },
  view: {
    about: `Open a live window that shows the diagram as it is now, redrawn within a moment
of every change, with the changed parts marked. Ctrl-C stops it.`,
  },
  check: {
    about: `Report the defects you can fix, every warning and the counts, without changing
anything. --all adds the engine's own defects, which are its bugs.`,
    after: `
Output:
  The first line says what happened: WRITTEN, the file changed; UNCHANGED,
  it already said so; TRIED, --try wrote nothing; REFUSED, nothing written;
  OK, a read answered. Then sections, each in a tag, left out when empty:
    <changes>   each object a write touched, one a line:
                  MADE <sort>=<id>
                  CHANGED <sort>=<id> fields=<the flags whose value changed>
                  REMOVED <sort>=<id>
                by=<sort>:<id> ends a change the command did not name, for
                the object it named that caused it; place is a new order
    <warnings>  new= cleared= total=, then CLEARED <code> <facts> for each
                warning the write took away
    <before> <after> <delta>   the counts, on --try
    <files>     what render wrote
    <counts>    the counts, on check and render
    <problems>  a block for each problem, a blank line between them:
                  ERROR|DEFECT|WARNING <code>
                    description: <what happened, one sentence per code>
                    source: <the command, or "already in the file">
                    detail:
                      <key>: <value>
                    next: <the commands that can change it, or ->
  A detail key named for one thing (node, edge) holds one value; one named
  for several (nodes, edges, ends) holds a list, even of one, in --json too.
  ERROR: nothing could be applied; DEFECT: it would draw wrong; WARNING:
  written, a measured fact. A write prints only the warnings it brought; check
  and render print every warning the file has:
    bent-edge          a line of over 2 bends: edge, bends, skip (the layers
                       between its ends' layers)
    passing-layer      an edge through layers it does not connect: edge, layers
    edge-across-group  an edge through a group holding neither of its ends:
                       edge, groups
    tight-edges        two lines under 12 px apart for over 100 px: edges,
                       over (the pixels they share)
    crowded-label      a label under 8 px from an edge, node, border or label
                       on two sides: edge
    lonely-node         a node no edge reaches, neither its own nor one to its
                       group, layer or lane: node
    node-aside          a node beside every node it connects to: node, nodes
    edge-per-member    every node of a group has an edge alike to one end, or
                       from it: group, edges
    crossing           two lines that cross: edges
  counts nodes= edges= crossings= bends= bent= length= width= height=
         fullest= busiest= longest= passing= across= tight= crowded=
    crossings counts the points where edges cross; length is every edge's
    length together, in pixels. fullest: the layer with most nodes,
    <layer>:<nodes>; busiest: the node with most edges, <node>:<edges>;
    longest: <edge>:<length>; bent, passing, across, tight and crowded
    count the warnings of their kind. grafical -f <file> show --drawn prints a
    record per node and edge.
  Exit codes: 0 done, 1 refused, 2 a usage error.
`,
  },
  library: {
    about: `List the built-in stylesheets a diagram may name with --stylesheet, or those whose
name or look holds a word. Change the stylesheet only when the user asks.`,
    after: `
A stylesheet of your own is a <name>.grafical file inside the diagram's
folder. It starts from a built-in one (default unless it names a base) and
says only what it changes:

  <stylesheet> {
    format: 1
    base: dark
  }

  <type> service {
    fill: #1c2a3a
    border: #4c8dff
  }

  <weight> critical {
    width: 6
  }

Its blocks:
  <type> diagram          fill · muted (quieter text) · margin-top ·
                          margin-right · margin-bottom · margin-left ·
                          row-gap · column-gap
  <type> title, subtitle, note
                          color · text-size · text-weight
  <type> legend           color · text-size · text-weight; also fill · border,
                          the legend's frame
  <type> group            fill · border · border-width · radius · color ·
                          nesting · text-size · text-weight · sublabel-size ·
                          sublabel-weight
  <type> boundary         dash
  <type> band, lane       fill · border · border-width · radius · text-size ·
                          text-weight; a lane also head-fill · color
  <type> node             radius · border-width · color · sublabel-color ·
                          text-size · text-weight · sublabel-size ·
                          sublabel-weight
  <type> service and each other type of node
                          fill · border · dash · radius
  <style> of your own     what style --set takes; a diagram marks it as its own,
                          and it comes before the diagram's own styles
  <type> edge             radius · label-color · label-fill · label-pad-x ·
                          label-pad-y · label-radius · text-size · text-weight
  <type> call and each other type of edge
                          color; async and optional also dash
  <weight> thin, thick or a level of your own
                          width; thin and thick also arrow-length · arrow-width

The built-in ones hold the styles compact and airy, for a tighter or a
roomier diagram: diagram --set --style compact. They also hold emphasis,
for a node that stands out: node --set --style +emphasis.
`,
  },
};
