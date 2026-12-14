import { useMemo } from "react";

import { layout, parseDiagram, type Placed } from "../../lib/docs/diagram";

const v = (name: string) => `var(${name})`;

function wrap(label: string, max = 20): string[] {
  const words = label.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

function Node({ n }: { n: Placed }) {
  const lines = wrap(n.label);
  const cx = n.x + n.w / 2;
  const cy = n.y + n.h / 2;
  const common = { style: { fill: v("--color-sheet"), stroke: v("--color-line-strong") }, strokeWidth: 1 };
  return (
    <g>
      {n.shape === "decision" ? (
        <polygon points={`${cx},${n.y - 6} ${n.x + n.w + 6},${cy} ${cx},${n.y + n.h + 6} ${n.x - 6},${cy}`} {...common} />
      ) : n.shape === "db" ? (
        <g>
          <path d={`M${n.x},${n.y + 8} v${n.h - 16} a${n.w / 2},8 0 0 0 ${n.w},0 v${-(n.h - 16)}`} {...common} />
          <ellipse cx={cx} cy={n.y + 8} rx={n.w / 2} ry={8} {...common} />
        </g>
      ) : (
        <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={n.shape === "round" ? n.h / 2 : 10} {...common} />
      )}
      <text x={cx} y={cy - (lines.length - 1) * 8 + (n.shape === "db" ? 4 : 0)} textAnchor="middle" dominantBaseline="middle" style={{ fill: v("--color-ink"), fontSize: 13, fontWeight: 600 }}>
        {lines.map((l, i) => <tspan key={i} x={cx} dy={i === 0 ? 0 : 16}>{l}</tspan>)}
      </text>
    </g>
  );
}

export function Diagram({ src, title }: { src: string; title?: string }) {
  const { d, L } = useMemo(() => { const d = parseDiagram(src); return { d, L: layout(d) }; }, [src]);
  if (!d.nodes.length) return <pre className="ih-panel overflow-x-auto p-4 text-sm">{src}</pre>;
  const byId = new Map(L.nodes.map((n) => [n.id, n]));
  const lr = d.dir === "LR";
  return (
    <figure className="ih-panel my-5 overflow-x-auto p-3" data-testid="docs-diagram">
      <svg role="img" aria-label={title ?? `Diagram: ${d.nodes.map((n) => n.label).join(", ")}`} viewBox={`0 0 ${L.width} ${L.height}`} className="mx-auto block h-auto" style={{ width: "100%", maxWidth: L.width, minWidth: Math.round(L.width * 0.75) }}>
        <defs>
          <marker id="docs-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" style={{ fill: v("--color-ink-low") }} />
          </marker>
        </defs>
        {L.edges.map((e, i) => {
          const a = byId.get(e.from);
          const b = byId.get(e.to);
          if (!a || !b) return null;
          let path: string;
          let lx: number;
          let ly: number;
          if (e.back) {
            // Return arrow: leaves under/right of the source and comes back under/right of the target.
            if (lr) {
              const y = L.height - 14;
              path = `M${a.x + a.w / 2},${a.y + a.h} V${y} H${b.x + b.w / 2} V${b.y + b.h + 2}`;
              lx = (a.x + b.x + b.w) / 2; ly = y - 6;
            } else {
              const x = L.width - 14;
              path = `M${a.x + a.w},${a.y + a.h / 2} H${x} V${b.y + b.h / 2} H${b.x + b.w + 2}`;
              lx = x - 4; ly = (a.y + b.y) / 2;
            }
          } else if (lr) {
            const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x - 2, y2 = b.y + b.h / 2, mx = (x1 + x2) / 2;
            path = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
            lx = mx; ly = (y1 + y2) / 2 - 6;
          } else {
            const x1 = a.x + a.w / 2, y1 = a.y + a.h, x2 = b.x + b.w / 2, y2 = b.y - 2, my = (y1 + y2) / 2;
            path = `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`;
            lx = (x1 + x2) / 2 + 6; ly = my;
          }
          return (
            <g key={i}>
              <path d={path} fill="none" markerEnd="url(#docs-arrow)" strokeWidth={1.4} strokeDasharray={e.dotted ? "5 4" : undefined} style={{ stroke: v("--color-ink-low") }} />
              {e.label && <text x={lx} y={ly} textAnchor={lr || e.back ? "middle" : "start"} style={{ fill: v("--color-ink-mid"), fontSize: 11.5 }}>{e.label}</text>}
            </g>
          );
        })}
        {L.nodes.map((n) => <Node key={n.id} n={n} />)}
      </svg>
      {d.errors.length > 0 && <figcaption className="ih-meta mt-2">Lines not understood: {d.errors.join(" · ")}</figcaption>}
    </figure>
  );
}
