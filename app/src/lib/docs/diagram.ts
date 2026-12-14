// Diagrams for /docs: a subset of Mermaid's flowchart syntax, so the same text renders here as SVG with no third-party
// script, and as a real Mermaid diagram on GitHub when the Markdown export is opened there.
//   flowchart LR            (or TD)
//   ui[Web app] -->|server functions| api[API layer]
//   api --> db[(Postgres)]
// Node shapes: [box], ([rounded]), [(database)], {decision}. Edges: --> or -.-> (dotted), optional |label|.

export type DNode = { id: string; label: string; shape: "box" | "round" | "db" | "decision" };
export type DEdge = { from: string; to: string; label: string; dotted: boolean };
export type Diagram = { dir: "LR" | "TD"; nodes: DNode[]; edges: DEdge[]; errors: string[] };

const NODE = /([A-Za-z_][\w]*)\s*(\(\[(.+?)\]\)|\[\((.+?)\)\]|\[(.+?)\]|\{(.+?)\})?/y;

function readNode(s: string, pos: number, nodes: Map<string, DNode>): { id: string; pos: number } | null {
  NODE.lastIndex = pos;
  const m = NODE.exec(s);
  if (!m) return null;
  const id = m[1];
  const label = (m[3] ?? m[4] ?? m[5] ?? m[6])?.trim().replace(/^"|"$/g, "");
  const shape: DNode["shape"] = m[3] ? "round" : m[4] ? "db" : m[6] ? "decision" : "box";
  const prev = nodes.get(id);
  if (!prev) nodes.set(id, { id, label: label ?? id, shape: label ? shape : "box" });
  else if (label) nodes.set(id, { id, label, shape });
  return { id, pos: NODE.lastIndex };
}

export function parseDiagram(src: string): Diagram {
  const lines = src.split("\n").map((l) => l.replace(/%%.*$/, "").trim()).filter(Boolean);
  let dir: Diagram["dir"] = "LR";
  const nodes = new Map<string, DNode>();
  const edges: DEdge[] = [];
  const errors: string[] = [];
  const head = /^(flowchart|graph)\s+(LR|RL|TD|TB|BT)$/i.exec(lines[0] ?? "");
  if (head) { dir = /^(TD|TB|BT)$/i.test(head[2]) ? "TD" : "LR"; lines.shift(); }
  for (const line of lines) {
    let pos = 0;
    const first = readNode(line, pos, nodes);
    if (!first) { errors.push(line); continue; }
    pos = first.pos;
    let from = first.id;
    for (;;) {
      const rest = line.slice(pos);
      const arrow = /^\s*(-->|-\.->|==>)\s*(?:\|([^|]*)\|\s*)?/.exec(rest);
      if (!arrow) { if (rest.trim()) errors.push(line); break; }
      pos += arrow[0].length;
      const to = readNode(line, pos, nodes);
      if (!to) { errors.push(line); break; }
      edges.push({ from, to: to.id, label: (arrow[2] ?? "").trim(), dotted: arrow[1] === "-.->" });
      from = to.id;
      pos = to.pos;
    }
  }
  return { dir, nodes: [...nodes.values()], edges, errors };
}

export type Placed = DNode & { x: number; y: number; w: number; h: number; rank: number };
export type Layout = { width: number; height: number; nodes: Placed[]; edges: (DEdge & { back: boolean })[] };

/** Layered layout: rank = longest path from a source, ignoring edges that close a cycle (drawn as return arrows). */
export function layout(d: Diagram, opts = { w: 160, h: 56, gapMain: 112, gapCross: 24 }): Layout {
  const ids = d.nodes.map((n) => n.id);
  const order = new Map(ids.map((id, i) => [id, i]));
  const back = new Set<number>();
  const state = new Map<string, 0 | 1 | 2>();
  const visit = (id: string) => {
    state.set(id, 1);
    d.edges.forEach((e, i) => {
      if (e.from !== id) return;
      const s = state.get(e.to) ?? 0;
      if (s === 1) back.add(i);
      else if (s === 0) visit(e.to);
    });
    state.set(id, 2);
  };
  for (const id of ids) if (!state.get(id)) visit(id);
  const rank = new Map(ids.map((id) => [id, 0]));
  for (let k = 0; k < ids.length; k++) {
    d.edges.forEach((e, i) => {
      if (back.has(i)) return;
      const r = (rank.get(e.from) ?? 0) + 1;
      if (r > (rank.get(e.to) ?? 0)) rank.set(e.to, r);
    });
  }
  const layers: string[][] = [];
  for (const id of ids) (layers[rank.get(id)!] ??= []).push(id);
  for (const l of layers) l?.sort((a, b) => order.get(a)! - order.get(b)!);
  const maxCross = Math.max(1, ...layers.map((l) => l?.length ?? 0));
  const lr = d.dir === "LR";
  const crossSize = lr ? opts.h : opts.w;
  const span = maxCross * crossSize + (maxCross - 1) * opts.gapCross;
  const pad = 16;
  const placed: Placed[] = [];
  layers.forEach((layer, r) => {
    if (!layer) return;
    const used = layer.length * crossSize + (layer.length - 1) * opts.gapCross;
    layer.forEach((id, k) => {
      const main = pad + r * ((lr ? opts.w : opts.h) + opts.gapMain);
      const cross = pad + (span - used) / 2 + k * (crossSize + opts.gapCross);
      const n = d.nodes.find((x) => x.id === id)!;
      placed.push({ ...n, rank: r, w: opts.w, h: opts.h, x: lr ? main : cross, y: lr ? cross : main });
    });
  });
  const ranks = layers.length;
  const mainSize = ranks * (lr ? opts.w : opts.h) + Math.max(0, ranks - 1) * opts.gapMain;
  const hasBack = back.size > 0;
  const width = (lr ? mainSize : span) + pad * 2 + (!lr && hasBack ? 40 : 0);
  const height = (lr ? span : mainSize) + pad * 2 + (lr && hasBack ? 40 : 0);
  return { width, height, nodes: placed, edges: d.edges.map((e, i) => ({ ...e, back: back.has(i) })) };
}
