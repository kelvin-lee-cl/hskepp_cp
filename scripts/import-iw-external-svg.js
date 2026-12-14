/**
 * Replace IW section figures in HSKEPP_IW_Control_Logic_SVG.html from standalone .svg files.
 * Detects target section from the diagram title (CL-xx), not the filename.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const IW_SVG = path.join(ROOT, "HSKEPP_IW_Control_Logic_SVG.html");

const SECTION_MARKER = [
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

function detectSection(svgText) {
  const title = (svgText.match(/font-weight="700" fill="#0F172A">([^<]+)/) || [])[1] || "";
  const t = title.replace(/&#160;/g, " ").replace(/\s+/g, " ");
  if (t.includes("CL-OV")) return "cl-ov";
  if (/CL-06\s*\/\s*CL-07|CL-06.*CL-07/i.test(t)) return "cl-06";
  if (/CL-02b/i.test(t)) return "cl-02b";
  const m = t.match(/CL-(\d{2})\b/);
  if (m) return "cl-" + m[1];
  return null;
}

function normalizeSvg(raw) {
  let s = raw.trim();
  s = s.replace(/^\s*<\?xml[^?]*\?>\s*/i, "");
  const m = s.match(/<svg[\s\S]*<\/svg>/i);
  if (!m) throw new Error("No <svg> root in file");
  s = m[0];
  if (!/preserveAspectRatio=/i.test(s)) {
    s = s.replace(/<svg\b/, '<svg preserveAspectRatio="xMidYMin meet"');
  }
  if (!/xmlns=/i.test(s)) {
    s = s.replace(/<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  const idx = SECTION_MARKER.indexOf("cl-00");
  const arNum = (sectionId) => {
    const i = SECTION_MARKER.indexOf(sectionId);
    return i >= 0 ? i + 1 : 1;
  };
  return s;
}

function renumberMarkers(svg, sectionId) {
  const n = SECTION_MARKER.indexOf(sectionId) + 1;
  if (n < 1) return svg;
  let out = svg;
  out = out.replace(/id="a"/g, `id="ar${n}"`);
  out = out.replace(/id="aa"/g, `id="aa${n}"`);
  out = out.replace(/url\(#a\)/g, `url(#ar${n})`);
  out = out.replace(/url\(#aa\)/g, `url(#aa${n})`);
  return out;
}

function sectionBounds(html, sectionId) {
  const start = html.indexOf(`<section class="card" id="${sectionId}">`);
  if (start < 0) throw new Error(`Missing section ${sectionId}`);
  const end = html.indexOf("</section>", start);
  return { start, end: end + "</section>".length };
}

function replaceFigureInSection(sectionHtml, svgInner) {
  const re = /<div class="figure"><svg[\s\S]*?<\/svg><\/div>/;
  if (!re.test(sectionHtml)) throw new Error("No figure in section");
  return sectionHtml.replace(re, `<div class="figure">${svgInner}</div>`);
}

function main() {
  const imports = fs
    .readdirSync(ROOT)
    .filter((f) => /\(1\)\.svg$/i.test(f))
    .map((f) => path.join(ROOT, f));

  if (!imports.length) {
    console.log("No (1).svg import files in project root.");
    return;
  }

  const bySection = new Map();
  for (const fp of imports) {
    const raw = fs.readFileSync(fp, "utf8");
    const sectionId = detectSection(raw);
    if (!sectionId) {
      console.warn("Skip (unknown CL):", path.basename(fp));
      continue;
    }
  if (bySection.has(sectionId)) {
      console.warn(`Duplicate for ${sectionId}; keeping first, skip ${path.basename(fp)}`);
      continue;
    }
    let svg = normalizeSvg(raw);
    svg = renumberMarkers(svg, sectionId);
    bySection.set(sectionId, { file: path.basename(fp), svg });
  }

  let html = fs.readFileSync(IW_SVG, "utf8");
  for (const [sectionId, { file, svg }] of bySection) {
    const { start, end } = sectionBounds(html, sectionId);
    const sec = html.slice(start, end);
    const newSec = replaceFigureInSection(sec, svg);
    html = html.slice(0, start) + newSec + html.slice(end);
    console.log(`${sectionId} <- ${file}`);
  }

  fs.writeFileSync(IW_SVG, html, "utf8");
  console.log(`Updated ${bySection.size} diagram(s) in HSKEPP_IW_Control_Logic_SVG.html`);
}

main();