/**
 * Replace IW Mermaid-baked diagrams in HSKEPP_IW_Control_Logic.html
 * with inline SVGs from HSKEPP_IW_Control_Logic_SVG.html.
 * Preserves <details> Mermaid sources (START entry nodes).
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const IW = path.join(ROOT, "HSKEPP_IW_Control_Logic.html");
const IW_SVG = path.join(ROOT, "HSKEPP_IW_Control_Logic_SVG.html");

const SECTION_IDS = [
  "cl-ov",
  "cl-00",
  "cl-01",
  "cl-02",
  "cl-02b",
  "cl-03",
  "cl-04",
  "cl-05",
  "cl-06",
];

function sectionBounds(html, sectionId) {
  const start = html.indexOf(`<section class="card" id="${sectionId}">`);
  if (start < 0) throw new Error(`Missing section ${sectionId}`);
  const end = html.indexOf("</section>", start);
  if (end < 0) throw new Error(`Unclosed section ${sectionId}`);
  return { start, end: end + "</section>".length };
}

function extractFigureSvg(sectionHtml) {
  const m = sectionHtml.match(
    /<div class="figure">(<svg[\s\S]*?<\/svg>)<\/div>/
  );
  if (!m) throw new Error("No figure SVG in section");
  return m[1];
}

function uniquifyMarkers(svg, suffix) {
  let out = svg.replace(/\bid="(aar|aa|ar)(\d+)"/g, (_, p, n) => `id="${p}${n}${suffix}"`);
  out = out.replace(/url\(#(aar|aa|ar)(\d+)\)/g, (_, p, n) => `url(#${p}${n}${suffix})`);
  return out;
}

function replaceFigure(html, sectionId, svgInner) {
  const { start, end } = sectionBounds(html, sectionId);
  let chunk = html.slice(start, end);
  const re =
    /<div class="figure"><div class="diagram-svg" role="img">[\s\S]*?<\/svg><\/div><\/div>/;
  if (!re.test(chunk)) {
    throw new Error(`No diagram-svg figure in ${sectionId}`);
  }
  chunk = chunk.replace(
    re,
    `<div class="figure"><div class="diagram-svg" role="img">${svgInner}</div></div>`
  );
  return html.slice(0, start) + chunk + html.slice(end);
}

function main() {
  const iwHtml = fs.readFileSync(IW, "utf8");
  const svgHtml = fs.readFileSync(IW_SVG, "utf8");

  let out = iwHtml;
  let n = 0;
  SECTION_IDS.forEach((id, idx) => {
    const { start, end } = sectionBounds(svgHtml, id);
    const sec = svgHtml.slice(start, end);
    let svg = extractFigureSvg(sec);
    svg = uniquifyMarkers(svg, `-iw${idx}`);
    out = replaceFigure(out, id, svg);
    n++;
  });

  fs.writeFileSync(IW, out, "utf8");
  console.log(`Merged ${n} IW diagram(s) from HSKEPP_IW_Control_Logic_SVG.html`);
}

main();