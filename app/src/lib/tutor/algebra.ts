// Exact checking of worked steps for linear equations in one variable ("2x + 3 = 11", "2x = 8", "x = 4").
// Each line is reduced to a*v + b = 0 with exact rational arithmetic; a step is correct when it has the same
// solution as the first line. Anything outside this (powers, two variables, functions) is left unchecked, never guessed.
type Q = { n: bigint; d: bigint };
const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? (a < 0n ? -a : a) : gcd(b, a % b));
const q = (n: bigint, d: bigint = 1n): Q => { if (d === 0n) throw new Error("div0"); if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d) || 1n; return { n: n / g, d: d / g }; };
const add = (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d);
const mul = (a: Q, b: Q) => q(a.n * b.n, a.d * b.d);
const neg = (a: Q) => q(-a.n, a.d);
const eq = (a: Q, b: Q) => a.n === b.n && a.d === b.d;
const zero = q(0n);
type Lin = { a: Q; b: Q }; // a*v + b
const BN = "০১২৩৪৫৬৭৮৯";
const norm = (s: string) => s.replace(/[০-৯]/g, (c) => String(BN.indexOf(c))).replace(/[×✕]/g, "*").replace(/[÷]/g, "/").replace(/[−–—]/g, "-").replace(/\s+/g, "");

function parseNum(s: string): Q {
  const [i, f = ""] = s.split(".");
  return q(BigInt(i + f || "0"), 10n ** BigInt(f.length));
}

/** Parses a linear expression in one variable; throws if it isn't linear. */
function parse(src: string, v: string): Lin {
  let i = 0;
  const peek = () => src[i];
  const expr = (): Lin => { let x = term(); while (peek() === "+" || peek() === "-") { const op = src[i++]; const y = term(); x = op === "+" ? { a: add(x.a, y.a), b: add(x.b, y.b) } : { a: add(x.a, neg(y.a)), b: add(x.b, neg(y.b)) }; } return x; };
  const term = (): Lin => {
    let x = factor();
    for (;;) {
      const c = peek();
      if (c === "*" || c === "/") {
        i++; const y = factor();
        if (c === "*") { if (!eq(x.a, zero) && !eq(y.a, zero)) throw new Error("nonlinear"); x = { a: add(mul(x.a, y.b), mul(y.a, x.b)), b: mul(x.b, y.b) }; }
        else { if (!eq(y.a, zero) || eq(y.b, zero)) throw new Error("nonlinear"); const inv = q(y.b.d, y.b.n); x = { a: mul(x.a, inv), b: mul(x.b, inv) }; }
      } else if (c === v || c === "(" || (c !== undefined && /[0-9.]/.test(c) && false)) {
        const y = factor(); // implicit multiplication: 2x, 3(x+1), x(2)
        if (!eq(x.a, zero) && !eq(y.a, zero)) throw new Error("nonlinear");
        x = { a: add(mul(x.a, y.b), mul(y.a, x.b)), b: mul(x.b, y.b) };
      } else return x;
    }
  };
  const factor = (): Lin => {
    const c = peek();
    if (c === "-") { i++; const y = factor(); return { a: neg(y.a), b: neg(y.b) }; }
    if (c === "+") { i++; return factor(); }
    if (c === "(") { i++; const y = expr(); if (src[i++] !== ")") throw new Error("paren"); return y; }
    if (c === v) { i++; return { a: q(1n), b: zero }; }
    const m = src.slice(i).match(/^\d+(?:\.\d+)?/);
    if (m) { i += m[0].length; return { a: zero, b: parseNum(m[0]) }; }
    throw new Error("unexpected");
  };
  const r = expr();
  if (i !== src.length) throw new Error("trailing");
  return r;
}

export type AlgebraStep = { line: string; status: "ok" | "wrong" | "unchecked"; solution: string | null };

/** Checks each line against the first line's solution. Returns null when the working isn't a one-variable linear equation. */
export function checkLinearWorking(text: string): { variable: string; steps: AlgebraStep[]; firstWrong: number | null } | null {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2 || lines.some((l) => (l.match(/=/g) ?? []).length !== 1)) return null;
  const vars = new Set((norm(text).match(/[a-z]/gi) ?? []).map((c) => c.toLowerCase()));
  if (vars.size !== 1) return null;
  const v = [...vars][0];
  const sol = (l: string): Q | "all" | "none" | null => {
    try {
      const [L, R] = norm(l).toLowerCase().split("=");
      const x = parse(L, v), y = parse(R, v);
      const a = add(x.a, neg(y.a)), b = add(x.b, neg(y.b));
      if (eq(a, zero)) return eq(b, zero) ? "all" : "none";
      return mul(neg(b), q(a.d, a.n));
    } catch { return null; }
  };
  const s0 = sol(lines[0]);
  if (s0 === null || typeof s0 === "string") return null;
  let firstWrong: number | null = null;
  const fmt = (x: Q) => (x.d === 1n ? `${x.n}` : `${x.n}/${x.d}`);
  const steps = lines.map((line, k): AlgebraStep => {
    const s = sol(line);
    if (s === null) return { line, status: "unchecked", solution: null };
    const ok = typeof s !== "string" && eq(s, s0);
    if (!ok && firstWrong === null && k > 0) firstWrong = k;
    return { line, status: k === 0 ? "ok" : ok ? "ok" : "wrong", solution: typeof s === "string" ? s : fmt(s) };
  });
  return { variable: v, steps, firstWrong };
}
