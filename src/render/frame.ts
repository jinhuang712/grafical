import type { Scene } from "../layout/scene/scene.ts";
import { num } from "../shapes/draw.ts";
import type { Paint } from "../theme/paint.ts";
import { escapeXml, plain, texts } from "./draw.ts";

/** The head of the picture: the svg element, its title and description, and the page behind everything. */
export function drawFrameTop(scene: Scene, P: Paint): string[] {
  const w = num(scene.width);
  const h = num(scene.height);
  const title = plain(scene.title) || "Diagram";
  const groups = scene.groups ?? [];
  const groupNames = groups.map((g) => g.label.runs[0]?.text ?? g.id).join(", ");
  const nodeWord = scene.nodes.length === 1 ? "node" : "nodes";
  const edgeWord = scene.edges.length === 1 ? "edge" : "edges";
  const lanes = scene.lanes ?? [];
  const laneNames = lanes.map((x) => plain(x.label) || x.id).join(", ");
  const desc =
    (lanes.length > 0 ? `Lanes: ${laneNames}. ` : "") +
    `Groups: ${groupNames || "none"}. ` +
    `${scene.nodes.length} ${nodeWord}, ${scene.edges.length} ${edgeWord}.`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">`,
    `<title>${escapeXml(title)}</title>`,
    `<desc>${escapeXml(desc)}</desc>`,
    `<rect width="${w}" height="${h}" fill="${P.background}"/>`,
  ];
}

/** The title and the subtitle. */
export function drawTitles(scene: Scene, P: Paint): string[] {
  const out = texts(scene.title, P.text.title);
  if (scene.subtitle) out.push(...texts(scene.subtitle, P.text.subtitle));
  return out;
}

/** The footnote under the picture. */
export function drawCaption(scene: Scene, P: Paint): string[] {
  return scene.note ? texts(scene.note, P.text.note) : [];
}
