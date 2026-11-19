// The page of `grafical view` (specs/decisions, "A viewer that only shows"): the picture, the list of changes beside it
// and the problems below, kept up to date from the server's events. The page and its script are one text each.

import { FONT_FILES } from "../text/fonts.ts";
import type { FontFace } from "../text/types.ts";

/** The width of the list of changes beside the picture, in px. */
export const SIDE = 300;
/** The heights of the bars a window adds above the picture, in px, which add up to the bars' height. */
const BAR_HEIGHTS = { title: 41, tabs: 32, header: 28 };
/** The window's own bars around the page, in px: its frame across, and its bars down. */
export const BARS = {
  width: 32,
  height: BAR_HEIGHTS.title + BAR_HEIGHTS.tabs + BAR_HEIGHTS.header,
};
/** The font weights the page loads: a face whose name ends in 600 is the bold one. */
const FONT_WEIGHT = { bold: 600, regular: 400 };
/** The smallest window the page opens in, in px. */
export const MIN_WINDOW = { width: 760, height: 520 };

/** The page's style: the bundled fonts, its colours in light and dark, and its parts. */
function pageStyle(faces: string): string {
  return `<style>
${faces}
:root{--bg:#eef0f3;--bar:#ffffff;--ink:#1f2328;--muted:#6b727c;--line:#d5d9df;--mark:#2f5fc4;--warn:#9a6700;--bad:#cf222e;--side:${SIDE}px}
@media (prefers-color-scheme: dark){:root{--bg:#0b0f14;--bar:#151a21;--ink:#e6e8eb;--muted:#9aa3ad;--line:#30363d;--mark:#4c8dff;--warn:#d29922;--bad:#f85149}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:13px/1.4 Inter,system-ui,sans-serif;height:100vh;display:flex;flex-direction:column}
header{display:flex;gap:12px;align-items:center;padding:8px 16px;background:var(--bar);border-bottom:1px solid var(--line)}
header b{font-weight:600}
#status{color:var(--muted);margin-left:auto;white-space:nowrap}
#status.stale{color:var(--bad)}
.view{flex:1;min-height:0;display:flex}
main{flex:1;min-width:0;min-height:0;overflow:auto;display:flex;justify-content:center;align-items:flex-start;padding:16px}
aside{width:var(--side);flex:none;display:flex;flex-direction:column;background:var(--bar);border-left:1px solid var(--line);min-height:0}
aside h2{margin:0;padding:10px 14px;font-size:12px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--muted);border-bottom:1px solid var(--line)}
#changes{list-style:none;margin:0;padding:0;overflow:auto;flex:1}
#changes li{padding:8px 14px 8px 12px;border-bottom:1px solid var(--line);border-left:3px solid var(--mark)}
#changes li.open{border-left-color:var(--line)}#changes li.error{border-left-color:var(--bad)}
#changes li.new{animation:flash 1.6s ease-out}
@keyframes flash{0%{background:color-mix(in srgb,var(--mark) 18%,transparent)}100%{background:transparent}}
#changes time{display:block;color:var(--muted);font-size:11px;font-variant-numeric:tabular-nums}
#changes code{display:block;font:12px/1.5 ui-monospace,Menlo,monospace;overflow-wrap:anywhere}
@media (max-width: 760px){.view{flex-direction:column}aside{width:auto;max-height:30vh;border-left:0;border-top:1px solid var(--line)}}
#stage{position:relative;flex:none;box-shadow:0 1px 3px rgba(0,0,0,.12);background:#fff;line-height:0}
#stage svg{width:100%;height:auto;display:block}
.mark{position:absolute;border:2px solid var(--mark);border-radius:6px;pointer-events:none;animation:fade 1.6s ease-out forwards}
@keyframes fade{0%{opacity:1}70%{opacity:.8}100%{opacity:0}}
#problems{margin:0;padding:8px 16px;background:var(--bar);border-top:1px solid var(--line);max-height:25vh;overflow:auto;font:12px/1.5 ui-monospace,Menlo,monospace}
#problems:empty{display:none}
#problems div.warning{color:var(--warn)}#problems div.bad{color:var(--bad)}
</style>`;
}

/** The page's script: it shows each frame the server sends, marks what changed and lists the changes. */
const PAGE_SCRIPT = `<script>
const stage = document.getElementById("stage");
const status = document.getElementById("status");
const problems = document.getElementById("problems");
const main = document.querySelector("main");
const changes = document.getElementById("changes");
let count = 0;
let size;
// Each entry of the list of changes, newest first.
function entry(e, fresh) {
  const li = document.createElement("li");
  li.className = e.kind + (fresh ? " new" : "");
  const t = document.createElement("time");
  t.textContent = new Date(e.at).toLocaleTimeString();
  li.append(t);
  for (const line of e.lines) {
    const c = document.createElement("code");
    c.textContent = line;
    li.append(c);
  }
  changes.prepend(li);
}
// The window follows the picture's size, where the browser lets a page resize its window.
let shaped;
function shape(f) {
  const key = f.width + "x" + f.height;
  if (shaped === key) return;
  shaped = key;
  try {
    const side = innerWidth > 760 ? ${SIDE} : 0;
    const roomW = screen.availWidth - side - ${BARS.width};
    const roomH = screen.availHeight - ${BARS.height};
    const scale = Math.min(1, roomW / f.width, roomH / f.height);
    const w = Math.max(760, Math.round(f.width * scale + side + ${BARS.width}));
    const h = Math.max(520, Math.round(f.height * scale + ${BARS.height}));
    if (Math.abs(outerWidth - w) > 24 || Math.abs(outerHeight - h) > 24) resizeTo(w, h);
  } catch {}
}
// The whole picture stays in view: it shrinks to the window, and grows at most twice.
function fit() {
  if (!size) return;
  const scale = Math.min((main.clientWidth - 32) / size.width, (main.clientHeight - 32) / size.height, 2);
  stage.style.width = Math.max(scale, 0.1) * size.width + "px";
}
addEventListener("resize", fit);
const at = (v, whole) => "calc(" + (v / whole) * 100 + "% - 3px)";
const span = (v, whole) => "calc(" + (v / whole) * 100 + "% + 6px)";
function show(f) {
  if (f.history) for (const e of f.history) entry(e, false);
  if (f.event) entry(f.event, true);
  if (f.svg) {
    stage.innerHTML = f.svg;
    size = f;
    shape(f);
    for (const r of f.changed) {
      const m = document.createElement("div");
      m.className = "mark";
      m.style.left = at(r.x, f.width);
      m.style.top = at(r.y, f.height);
      m.style.width = span(r.w, f.width);
      m.style.height = span(r.h, f.height);
      stage.appendChild(m);
    }
  }
  count += 1;
  const time = new Date().toLocaleTimeString();
  status.className = f.stale ? "stale" : "";
  status.textContent = f.stale
    ? (f.svg ? "cannot draw the file right now · showing the last good picture · " : "nothing to draw yet · ") + time
    : (count === 1 ? "live · " : "updated · ") + f.changed.length + " changed · " + time;
  problems.innerHTML = "";
  for (const line of f.problems) {
    const div = document.createElement("div");
    div.textContent = line;
    div.className = line.startsWith("warning") ? "warning" : "bad";
    problems.appendChild(div);
  }
  fit();
}
const events = new EventSource("/events");
events.onmessage = (e) => show(JSON.parse(e.data));
events.onerror = () => { status.textContent = "disconnected: is grafical view still running?"; status.className = "stale"; };
</script>`;

/** The page of the viewer for the file `name`. */
export function page(name: string): string {
  const faces = (Object.keys(FONT_FILES) as FontFace[])
    .map((f) => {
      const family = f.startsWith("inter") ? "Inter" : "Noto Sans SC";
      const weight = f.endsWith(String(FONT_WEIGHT.bold)) ? FONT_WEIGHT.bold : FONT_WEIGHT.regular;
      return `@font-face{font-family:"${family}";font-weight:${weight};src:url(/fonts/${f}) format("truetype")}`;
    })
    .join("\n");
  const title = name.replace(/[<>&"]/g, "");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · grafical</title>
${pageStyle(faces)}</head>
<body>
<header><b>grafical</b><span>${title}</span><span id="status">connecting…</span></header>
<div class="view"><main><div id="stage"></div></main><aside><h2>Changes</h2><ol id="changes"></ol></aside></div>
<div id="problems"></div>
${PAGE_SCRIPT}
</body></html>
`;
}
