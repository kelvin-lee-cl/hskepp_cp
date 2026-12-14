/**
 * Set the first flow entry terminator in each IW logic SVG to "Start" (PST convention).
 * Updates HSKEPP_IW_Control_Logic.html and HSKEPP_IW_Control_Logic_SVG.html.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const FILES = [
  path.join(ROOT, "HSKEPP_IW_Control_Logic.html"),
  path.join(ROOT, "HSKEPP_IW_Control_Logic_SVG.html"),
];

const SECTION_IDS = [
  "cl-00",
  "cl-01",
  "cl-02",
  "cl-02b",
  "cl-03",
  "cl-04",
  "cl-05",
  "cl-06",
];

const ENTRY_RE =
  /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="19\.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1\.6"\/>((?:\s*<text x="[\d.]+" y="[\d.]+" text-anchor="middle" font-family="ui-sans-serif,system-ui,Arial" font-size="12\.5" fill="#334155">[^<]*<\/text>){1,2})/;

function patchSvgEntry(svg) {
  const m = svg.match(ENTRY_RE);
  if (!m) return { svg, changed: false };
  if (m[0].includes(">Start<")) return { svg, changed: false };
  const inner = m[5];
  const line1 = inner.match(
    /<text x="([\d.]+)" y="([\d.]+)" text-anchor="middle"/
  );
  if (!line1) return { svg, changed: false };
  const cx = line1[1];
  const ty = line1[2];
  const rectY = m[2];
  const rectH = m[4];
  const w = 88;
  const x = (parseFloat(cx) - w / 2).toFixed(1);
  const newBlock =
    `<rect x="${x}" y="${rectY}" width="${w}" height="${rectH}" rx="19.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.6"/>` +
    `<text x="${cx}" y="${ty}" text-anchor="middle" font-family="ui-sans-serif,system-ui,Arial" font-size="12.5" fill="#334155">Start</text>`;
  return { svg: svg.replace(m[0], newBlock), changed: true };
}

function patchFile(filePath) {
  let html = fs.readFileSync(filePath, "utf8");
  let total = 0;
  for (const id of SECTION_IDS) {
    const secStart = html.indexOf(`<section class="card" id="${id}">`);
    if (secStart < 0) continue;
    const secEnd = html.indexOf("</section>", secStart);
    if (secEnd < 0) continue;
    const sec = html.slice(secStart, secEnd + "</section>".length);
    const svgIdx = sec.indexOf("<svg");
    const svgEnd = sec.indexOf("</svg>", svgIdx);
    if (svgIdx < 0 || svgEnd < 0) continue;
    const before = sec.slice(0, svgIdx);
    const after = sec.slice(svgEnd + "</svg>".length);
    const svg = sec.slice(svgIdx, svgEnd + "</svg>".length);
    const { svg: patched, changed } = patchSvgEntry(svg);
    if (changed) {
      const newSec = before + patched + after;
      html = html.slice(0, secStart) + newSec + html.slice(secEnd + "</section>".length);
      total++;
    }
  }
  if (total) fs.writeFileSync(filePath, html, "utf8");
  return total;
}

let n = 0;
for (const f of FILES) {
  const c = patchFile(f);
  console.log(path.basename(f) + ": " + c + " diagram(s) patched");
  n += c;
}
if (!n) console.log("No entry nodes matched — check ENTRY_RE");