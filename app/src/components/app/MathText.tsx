import { Fragment, type ReactNode } from "react";

/**
 * Renders the small maths markup reviewers use in corrected text: $...$ spans with a^{b}, a_{b}, \frac{a}{b} and \sqrt{a}.
 * Anything else is shown exactly as written. No HTML is ever interpreted.
 */
// Symbol commands understood when `commands` is on (the app's maths screens). Unknown commands stay as written.
const SYMBOLS: Record<string, string> = {
  times: "×", div: "÷", cdot: "·", pm: "±", mp: "∓", le: "≤", leq: "≤", ge: "≥", geq: "≥", ne: "≠", neq: "≠", approx: "≈", equiv: "≡",
  therefore: "∴", because: "∵", degree: "°", circ: "°", infty: "∞", pi: "π", theta: "θ", alpha: "α", beta: "β", gamma: "γ", delta: "δ",
  Delta: "Δ", lambda: "λ", mu: "μ", sigma: "σ", Sigma: "Σ", omega: "ω", Omega: "Ω", rightarrow: "→", to: "→", leftarrow: "←", Rightarrow: "⇒",
  angle: "∠", triangle: "△", perp: "⊥", parallel: "∥", percent: "%", colon: ":", ldots: "…", cdots: "⋯",
  sin: "sin ", cos: "cos ", tan: "tan ", csc: "cosec ", sec: "sec ", cot: "cot ", log: "log", quad: " ", left: "", right: "",
  rho: "ρ", eta: "η", phi: "φ", nu: "ν", epsilon: "ε", tau: "τ", propto: "∝", sum: "Σ", deg: "°", cap: "∩", cup: "∪", in: "∈", subset: "⊂",
};

/** Every command the renderer understands (tests check content against this). */
export const MATH_COMMANDS = [...Object.keys(SYMBOLS), "frac", "sqrt", "text", "mathrm"];

function parse(s: string, key: { n: number }, commands = false): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  let buf = "";
  const flush = () => { if (buf) { out.push(<Fragment key={key.n++}>{buf}</Fragment>); buf = ""; } };
  const group = (): string => {
    if (s[i] !== "{") { const c = s[i] ?? ""; i++; return c; }
    let depth = 0;
    const start = i + 1;
    for (; i < s.length; i++) {
      if (s[i] === "{") depth++;
      else if (s[i] === "}" && --depth === 0) { i++; return s.slice(start, i - 1); }
    }
    return s.slice(start);
  };
  while (i < s.length) {
    if (s.startsWith("\\frac", i)) {
      i += 5; flush();
      const a = group(); const b = group();
      out.push(<span key={key.n++} className="mx-0.5 inline-flex flex-col items-center align-middle text-[0.85em] leading-tight"><span className="border-b border-current px-0.5">{parse(a, key, commands)}</span><span className="px-0.5">{parse(b, key, commands)}</span></span>);
    } else if (s.startsWith("\\sqrt", i)) {
      i += 5; flush();
      const a = group();
      out.push(<span key={key.n++}>√<span className="border-t border-current">{parse(a, key, commands)}</span></span>);
    } else if (commands && s[i] === "\\" && /[A-Za-z]/.test(s[i + 1] ?? "")) {
      const m = /^\\([A-Za-z]+)/.exec(s.slice(i))!;
      if (m[1] === "text" || m[1] === "mathrm") { i += m[0].length; buf += group(); }
      else if (SYMBOLS[m[1]]) { i += m[0].length; buf += SYMBOLS[m[1]]; }
      else { buf += m[0]; i += m[0].length; }
    } else if (commands && s[i] === "\\" && "%{}$ ".includes(s[i + 1] ?? "")) {
      buf += s[i + 1]; i += 2;
    } else if (s[i] === "^" || s[i] === "_") {
      const sup = s[i] === "^"; i++; flush();
      const a = group();
      out.push(sup ? <sup key={key.n++}>{parse(a, key, commands)}</sup> : <sub key={key.n++}>{parse(a, key, commands)}</sub>);
    } else { buf += s[i]; i++; }
  }
  flush();
  return out;
}

/** `commands` turns on symbol commands such as \\times and \\le (off by default so existing text renders exactly as before). */
export function MathText({ text, commands = false }: { text: string; commands?: boolean }) {
  const parts = text.split(/(?<!\\)\$([^$]+)\$/g);
  if (parts.length === 1) return <>{text}</>;
  const key = { n: 0 };
  return <>{parts.map((p, k) => (k % 2 ? <span key={k} className="font-[cambria,serif] italic" role="math" aria-label={p}>{parse(p, key, commands)}</span> : <Fragment key={k}>{p}</Fragment>))}</>;
}
