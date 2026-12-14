import { Fragment, type ReactNode } from "react";

import { parseMarkdown, type Inline } from "../../lib/docs/markdown";
import type { DocsContent, LiveData } from "../../lib/docs/types";
import { Diagram } from "./Diagram";
import { LIVE_BLOCKS } from "./LiveBlocks";

function Inl({ v }: { v: Inline[] }): ReactNode {
  return v.map((x, i) => {
    switch (x.t) {
      case "text": return <Fragment key={i}>{x.v}</Fragment>;
      case "strong": return <strong key={i} className="font-semibold text-ink"><Inl v={x.v} /></strong>;
      case "em": return <em key={i}><Inl v={x.v} /></em>;
      case "code": return <code key={i} className="rounded-[6px] bg-lilac px-1.5 py-0.5 text-[0.88em]">{x.v}</code>;
      case "link": {
        const ext = /^https?:/.test(x.href);
        return <a key={i} href={x.href} {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="font-semibold text-ink underline decoration-dotted underline-offset-4 hover:text-brand"><Inl v={x.v} /></a>;
      }
    }
  });
}

export function Markdown({ md, live, content }: { md: string; live: LiveData; content: DocsContent }) {
  const blocks = parseMarkdown(md);
  return (
    <div className="space-y-4 text-[16px] leading-[1.7] text-ink-mid">
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h": return b.level === 3
            ? <h3 key={i} id={b.id} className="font-display pt-3 text-xl font-bold text-ink"><Inl v={b.v} /></h3>
            : <h4 key={i} id={b.id} className="font-display pt-2 text-[17px] font-bold text-ink"><Inl v={b.v} /></h4>;
          case "p": return <p key={i} className="max-w-[72ch]"><Inl v={b.v} /></p>;
          case "ul": return <ul key={i} className="max-w-[72ch] list-disc space-y-1.5 pl-5 marker:text-ink-low">{b.items.map((it, j) => <li key={j}><Inl v={it} /></li>)}</ul>;
          case "ol": return <ol key={i} className="max-w-[72ch] list-decimal space-y-1.5 pl-5 marker:font-semibold marker:text-ink-low">{b.items.map((it, j) => <li key={j}><Inl v={it} /></li>)}</ol>;
          case "note": return <p key={i} className="max-w-[72ch] border-l-2 border-brand pl-4 text-[15px]"><Inl v={b.v} /></p>;
          case "code": return <pre key={i} className="ih-panel overflow-x-auto p-4 text-[13px] leading-relaxed text-ink"><code>{b.v}</code></pre>;
          case "diagram": return <Diagram key={i} src={b.src} />;
          case "table": return (
            <div key={i} className="overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse text-left text-[14.5px]">
                <thead><tr>{b.head.map((h, j) => <th key={j} scope="col" className="border-b border-line-strong py-2 pr-4 font-semibold text-ink"><Inl v={h} /></th>)}</tr></thead>
                <tbody>{b.rows.map((r, j) => <tr key={j} className="border-b border-line">{r.map((c, k) => <td key={k} className="py-2 pr-4 align-top"><Inl v={c} /></td>)}</tr>)}</tbody>
              </table>
            </div>
          );
          case "live": {
            const block = LIVE_BLOCKS[b.name];
            return block ? <div key={i}>{block.render({ live, content, arg: b.arg })}</div> : <p key={i} className="ih-meta">Unknown live block “{b.name}”.</p>;
          }
        }
      })}
    </div>
  );
}
