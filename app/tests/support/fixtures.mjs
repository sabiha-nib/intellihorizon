// Sample files the end-to-end suites upload: written fresh into $IH_FIXTURES (default /tmp/ih-fixtures).
// face.png and hw.jpg (photos), big.jpg (over the 12 MB limit), anim.gif (unsupported type), fixture.pdf (text PDF from
// tests/make-fixture.mjs), scan.pdf (image only, no text layer), locked.pdf (needs a password), broken.pdf (not a PDF).
import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";

const FX = process.env.IH_FIXTURES ?? "/tmp/ih-fixtures";
mkdirSync(FX, { recursive: true });
const pw = await import(process.env.PLAYWRIGHT ?? "playwright");
const b = await pw.chromium.launch();
const p = await b.newPage({ viewport: { width: 640, height: 480 } });
await p.setContent(`<div style="width:640px;height:480px;display:grid;place-items:center;background:#fbe9f2;font:48px sans-serif">☺</div>`);
await p.screenshot({ path: `${FX}/face.png` });
await p.setContent(`<div style="width:640px;height:480px;padding:40px;background:#fffdf5;font:36px serif;color:#223">ধারাবাহিক অনুপাত<br>3 : 4 এবং 4 : 5</div>`);
await p.screenshot({ path: `${FX}/hw.jpg`, type: "jpeg", quality: 80 });
// Scanned page: the words are pixels only, so the PDF has no text layer.
const png = (await p.screenshot({ type: "png" })).toString("base64");
await p.setContent(`<img src="data:image/png;base64,${png}" style="width:100%">`);
await p.pdf({ path: `${FX}/scan.pdf`, format: "A4" });
await b.close();
// Text PDF.
execFileSync(process.execPath, [new URL("../make-fixture.mjs", import.meta.url).pathname], { env: { ...process.env, IH_FIXTURES: FX }, stdio: "ignore" });
// Over 12 MB, with a JPEG signature.
const big = Buffer.alloc(13 * 1024 * 1024);
Buffer.from([0xff, 0xd8, 0xff, 0xe0]).copy(big);
writeFileSync(`${FX}/big.jpg`, big);
// 1x1 GIF.
writeFileSync(`${FX}/anim.gif`, Buffer.from("R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==", "base64"));
// Not a PDF beyond its first line.
writeFileSync(`${FX}/broken.pdf`, Buffer.concat([Buffer.from("%PDF-1.4\n"), randomBytes(2048)]));
// Standard security handler (RC4, revision 2) whose user password is not empty: readers must ask for a password.
{
  const hex = (n) => randomBytes(n).toString("hex");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>",
    `<< /Filter /Standard /V 1 /R 2 /O <${hex(32)}> /U <${hex(32)}> /P -4 >>`,
  ];
  let out = "%PDF-1.4\n";
  const offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  const id = hex(16);
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Encrypt 4 0 R /ID [<${id}> <${id}>] >>\nstartxref\n${xref}\n%%EOF\n`;
  writeFileSync(`${FX}/locked.pdf`, out, "latin1");
}
console.log(`fixtures in ${FX}`);
