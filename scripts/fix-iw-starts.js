const fs = require("fs");
const path = require("path");

const FILES = [
  path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html"),
  path.join(__dirname, "..", "HSKEPP_IW_Control_Logic_SVG.html"),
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

const ENTRY_TEXT_RE = new RegExp(
  '(<rect x=")([\\d.]+)(" y=")([\\d.]+)(" width=")([\\d.]+)(" height=")([\\d.]+)(" rx="19.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.6"/>\\s*' +
    '<text x=")([\\d.]+)(" y=")([\\d.]+)(" text-anchor="middle" font-family="ui-sans-serif,system-ui,Arial" font-size="12.5" fill="#334155">)([^<]+)(</text>)',
  "g"
);

const ENTRY_LABEL =
  /^(CL-0\d|CL-00 common|Screen running|CL-03 Screenings|CL-05 Plant|CL-06 Channel)/;

function normalizeEntryBlock(m) {
  const cx = m[10];
  const ty = m[12];
  const rectY = m[4];
  const rectH = m[8];
  const w = 88;
  const x = (parseFloat(cx) - w / 2).toFixed(1);
  return (
    `${m[1]}${x}${m[3]}${rectY}${m[5]}${w}${m[7]}${rectH}${m[9]}` +
    `${m[11]}${cx}${m[13]}${ty}${m[15]}Start${m[17]}`
  );
}

function patchSvg(svg) {
  let changed = false;
  let best = null;
  let bestY = Infinity;
  let m;
  ENTRY_TEXT_RE.lastIndex = 0;
  while ((m = ENTRY_TEXT_RE.exec(svg)) !== null) {
    const label = m[14];
    const y = parseFloat(m[4]);
    if (label === "Start") continue;
    if (y < 78 || y > 2500) continue;
    if (!ENTRY_LABEL.test(label) && !/every 1 s scan/.test(label)) continue;
    if (y < bestY) {
      bestY = y;
      best = m;
    }
  }
  if (!best) return { svg, changed: false };
  const block = normalizeEntryBlock(best);
  const oldBlock = best[0];
  if (oldBlock.includes(">Start<")) return { svg, changed: false };
  return { svg: svg.replace(oldBlock, block), changed: true };
}

function patchFile(fp) {
  let html = fs.readFileSync(fp, "utf8");
  let n = 0;
  for (const id of SECTION_IDS) {
    const a = html.indexOf(`<section class="card" id="${id}">`);
    const b = html.indexOf("</section>", a);
    if (a < 0) continue;
    const sec = html.slice(a, b + 10);
    const si = sec.indexOf("<svg");
    const ei = sec.indexOf("</svg>", si) + 6;
    const { svg, changed } = patchSvg(sec.slice(si, ei));
    if (!changed) continue;
    const newSec = sec.slice(0, si) + svg + sec.slice(ei);
    html = html.slice(0, a) + newSec + html.slice(b + 10);
    n++;
  }
  if (n) fs.writeFileSync(fp, html, "utf8");
  return n;
}

for (const f of FILES) {
  console.log(path.basename(f) + ": " + patchFile(f));
}