import { Fragment, type ReactNode } from "react";
import { MathText } from "./MathText";

/**
 * The small formatting a teacher's answer needs: paragraphs and line breaks, **bold**, "- " bullet lists, simple
 * "| a | b |" tables, and maths in $...$. Everything is rendered as text; no HTML from the model is ever interpreted.
 */
function Inline({ text }: { text: string }) {
  const parts = text.split(/\*\*([^*]+)\*\*/g);
  return <>{parts.map((p, i) => (i % 2 ? <strong key={i} className="font-semibold"><MathText commands text={p} /></strong> : <Fragment key={i}><MathText commands text={p} /></Fragment>))}</>;
}

const cells = (line: string) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
const isRule = (line: string) => /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test(line.trim());

export function RichText({ text, className = "" }: { text: string; className?: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const out: ReactNode[] = [];
  let i = 0;
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push(<p key={out.length}>{para.map((l, k) => <Fragment key={k}>{k > 0 && <br />}<Inline text={l} /></Fragment>)}</p>);
    para = [];
  };
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*\|.*\|\s*$/.test(line)) {
      flush();
      const rows: string[][] = [];
      let head: string[] | null = null;
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        if (isRule(lines[i])) { if (rows.length === 1 && !head) head = rows.pop()!; }
        else rows.push(cells(lines[i]));
        i++;
      }
      out.push(
        <div key={out.length} className="overflow-x-auto">
          <table className="ih-rich-table">
            {head && <thead><tr>{head.map((c, k) => <th key={k} scope="col"><Inline text={c} /></th>)}</tr></thead>}
            <tbody>{rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}><Inline text={c} /></td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^\s*[-•]\s+/.test(line)) {
      flush();
      const items: string[] = [];
      while (i < lines.length && /^\s*[-•]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-•]\s+/, "")); i++; }
      out.push(<ul key={out.length} className="ih-rich-list">{items.map((t, k) => <li key={k}><Inline text={t} /></li>)}</ul>);
      continue;
    }
    if (!line.trim()) { flush(); i++; continue; }
    para.push(line);
    i++;
  }
  flush();
  return <div className={`ih-rich space-y-2 ${className}`}>{out}</div>;
}
