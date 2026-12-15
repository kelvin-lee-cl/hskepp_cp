/**
 * Shared helpers: read standalone SVG files and patch HTML diagram figures.
 */
const fs = require("fs");
const path = require("path");

const IW_SECTION_IDS = [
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

const PST_SECTION_IDS = [
  "cl-pv",
  "cl-p0",
  "cl-p1",
  "cl-p2",
  "cl-p2b",
  "cl-p3",
  "cl-p4",
  "cl-p5",
  "cl-p6",
];

/** Stable filenames used in svg/iw and svg/pst (matches figure captions). */
const CANONICAL_IW = {
  "cl-ov": "01_CL-OV_Inlet_Works_System_Overview.svg",
  "cl-00": "02_CL-00_Common_Mode_Arbitration_and_Restart_Gate.svg",
  "cl-01": "03_CL-01_Influent_Flowmeter_System.svg",
  "cl-02": "04_CL-02_Fine_Screening_Channel_Queue_and_Screen_Speed.svg",
  "cl-02b": "05_CL-02b_Fine_Screening_Screen_Blockage_Clearing.svg",
  "cl-03": "06_CL-03_Screenings_Conveying_System.svg",
  "cl-04": "07_CL-04_Grit_Removal_System.svg",
  "cl-05": "08_CL-05_Plant_Sewerage_Lift_Up_Pumping_System.svg",
  "cl-06": "09_CL-06_CL-07_Aeration_and_Service_Water_Utilities.svg",
};

const CANONICAL_PST = {
  "cl-pv": "01_CL-PV_PST_System_Overview.svg",
  "cl-p0": "02_CL-P0_PST_Common_Mode_and_Restart_Gate.svg",
  "cl-p1": "03_CL-P1_PST_Influent_Distribution_and_Effluent_Channel.svg",
  "cl-p2": "04_CL-P2_Plate_Settler_Air_Scouring.svg",
  "cl-p2b": "05_CL-P2b_Air_Scouring_with_Water_Spray.svg",
  "cl-p3": "06_CL-P3_Bottom_Sludge_Scraper.svg",
  "cl-p4": "07_CL-P4_De_Scumming_System.svg",
  "cl-p5": "08_CL-P5_De_Sludging_System.svg",
  "cl-p6": "09_CL-P6_PST_Drain_Pump_System.svg",
};

function detectIwSection(svgText) {
  const title =
    (svgText.match(/font-weight="700" fill="#0F172A">([^<]+)/) || [])[1] || "";
  const t = title.replace(/&#160;/g, " ").replace(/\s+/g, " ");
  if (t.includes("CL-OV")) return "cl-ov";
  if (/CL-06\s*\/\s*CL-07|CL-06.*CL-07/i.test(t)) return "cl-06";
  if (/CL-02b/i.test(t)) return "cl-02b";
  const m = t.match(/CL-(\d{2})\b/);
  if (m) return "cl-" + m[1];
  return null;
}

function detectPstSection(svgText) {
  const title =
    (svgText.match(/font-weight="700" fill="#0F172A">([^<]+)/) || [])[1] || "";
  const t = title.replace(/&#160;/g, " ").replace(/\s+/g, " ");
  if (/CL-PV/i.test(t)) return "cl-pv";
  if (/CL-P2b/i.test(t)) return "cl-p2b";
  if (/CL-P0\b/i.test(t)) return "cl-p0";
  const m = t.match(/CL-P(\d)\b/i);
  if (m) return "cl-p" + m[1];
  return null;
}

function sectionFromFilename(name, family) {
  const base = path.basename(name, path.extname(name));
  if (family === "iw") {
    if (/CL-OV/i.test(base)) return "cl-ov";
    if (/CL-06.*CL-07/i.test(base)) return "cl-06";
    if (/CL-02b/i.test(base)) return "cl-02b";
    const m = base.match(/CL-(\d{2})/i);
    if (m) return "cl-" + m[1];
  } else {
    if (/CL-PV/i.test(base)) return "cl-pv";
    if (/CL-P2b/i.test(base)) return "cl-p2b";
    if (/CL-P0/i.test(base)) return "cl-p0";
    const m = base.match(/CL-P(\d)/i);
    if (m) return "cl-p" + m[1];
  }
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
  return s;
}

function renumberIwMarkers(svg, sectionId) {
  const n = IW_SECTION_IDS.indexOf(sectionId) + 1;
  if (n < 1) return svg;
  let out = svg;
  out = out.replace(/id="a"/g, `id="ar${n}"`);
  out = out.replace(/id="aa"/g, `id="aa${n}"`);
  out = out.replace(/url\(#a\)/g, `url(#ar${n})`);
  out = out.replace(/url\(#aa\)/g, `url(#aa${n})`);
  return out;
}

function renumberPstMarkers(svg, sectionId) {
  const n = PST_SECTION_IDS.indexOf(sectionId) + 1;
  if (n < 1) return svg;
  let out = svg;
  out = out.replace(/id="a"/g, `id="ar${n}"`);
  out = out.replace(/id="aa"/g, `id="aar${n}"`);
  out = out.replace(/url\(#a\)/g, `url(#ar${n})`);
  out = out.replace(/url\(#aa\)/g, `url(#aar${n})`);
  return out;
}

function uniquifyMarkers(svg, suffix) {
  let out = svg.replace(/\bid="(aar|aa|ar)(\d+)"/g, (_, p, n) => `id="${p}${n}${suffix}"`);
  out = out.replace(/url\(#(aar|aa|ar)(\d+)\)/g, (_, p, n) => `url(#${p}${n}${suffix})`);
  return out;
}

function sectionBounds(html, sectionId) {
  const start = html.indexOf(`<section class="card" id="${sectionId}">`);
  if (start < 0) throw new Error(`Missing section ${sectionId}`);
  const end = html.indexOf("</section>", start);
  if (end < 0) throw new Error(`Unclosed section ${sectionId}`);
  return { start, end: end + "</section>".length };
}

function loadSvgDir(dir, family) {
  if (!fs.existsSync(dir)) return new Map();
  const detect = family === "pst" ? detectPstSection : detectIwSection;
  const renumber = family === "pst" ? renumberPstMarkers : renumberIwMarkers;
  const bySection = new Map();
  const files = fs
    .readdirSync(dir)
    .filter((f) => /\.svg$/i.test(f) && !f.startsWith("."))
    .map((f) => path.join(dir, f));

  for (const fp of files) {
    const raw = fs.readFileSync(fp, "utf8");
    let sectionId = sectionFromFilename(fp, family);
    if (!sectionId) sectionId = detect(raw);
    if (!sectionId) {
      console.warn("Skip (unknown section):", path.basename(fp));
      continue;
    }
    if (bySection.has(sectionId)) {
      console.warn(`Duplicate for ${sectionId}; keeping first, skip ${path.basename(fp)}`);
      continue;
    }
    let svg = normalizeSvg(raw);
    svg = renumber(svg, sectionId);
    bySection.set(sectionId, { file: path.basename(fp), svg });
  }
  return bySection;
}

function replaceSvgOnlyFigure(sectionHtml, svgInner) {
  const re = /<div class="figure"><svg[\s\S]*?<\/svg><\/div>/;
  if (!re.test(sectionHtml)) throw new Error("No <div class=\"figure\"><svg…> in section");
  return sectionHtml.replace(re, `<div class="figure">${svgInner}</div>`);
}

function replaceDiagramSvgFigure(sectionHtml, svgInner) {
  const re =
    /<div class="figure"><div class="diagram-svg" role="img">[\s\S]*?<\/svg><\/div><\/div>/;
  if (!re.test(sectionHtml)) throw new Error("No diagram-svg figure in section");
  return sectionHtml.replace(
    re,
    `<div class="figure"><div class="diagram-svg" role="img">${svgInner}</div></div>`
  );
}

function patchHtmlSections(html, bySection, sectionIds, mode) {
  const replace =
    mode === "annotated" ? replaceDiagramSvgFigure : replaceSvgOnlyFigure;
  let out = html;
  let count = 0;
  for (const sectionId of sectionIds) {
    const entry = bySection.get(sectionId);
    if (!entry) continue;
    const { start, end } = sectionBounds(out, sectionId);
    const sec = out.slice(start, end);
    const newSec = replace(sec, entry.svg);
    out = out.slice(0, start) + newSec + out.slice(end);
    console.log(`  ${sectionId} <- ${entry.file}`);
    count++;
  }
  return { html: out, count };
}

function mergeSuffixMarkers(html, sourceHtml, sectionIds, suffixTag) {
  let out = html;
  let n = 0;
  sectionIds.forEach((id, idx) => {
    const entry = (() => {
      try {
        const { start, end } = sectionBounds(sourceHtml, id);
        const sec = sourceHtml.slice(start, end);
        const m = sec.match(/<div class="figure">(<svg[\s\S]*?<\/svg>)<\/div>/);
        if (!m) return null;
        return m[1];
      } catch {
        return null;
      }
    })();
    if (!entry) return;
    let svg = entry;
    svg = uniquifyMarkers(svg, `${suffixTag}${idx}`);
    try {
      const { start, end } = sectionBounds(out, id);
      let chunk = out.slice(start, end);
      chunk = replaceDiagramSvgFigure(chunk, svg);
      out = out.slice(0, start) + chunk + out.slice(end);
      n++;
    } catch (e) {
      console.warn(`Skip merge ${id}:`, e.message);
    }
  });
  return { html: out, count: n };
}

function archiveFile(src, archiveDir) {
  if (!fs.existsSync(archiveDir)) fs.mkdirSync(archiveDir, { recursive: true });
  const dest = path.join(archiveDir, path.basename(src));
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const finalDest = fs.existsSync(dest)
    ? path.join(archiveDir, stamp + "_" + path.basename(src))
    : dest;
  fs.renameSync(src, finalDest);
  return finalDest;
}

function saveSvgForSection(root, family, sectionId, svgText) {
  const canon = family === "pst" ? CANONICAL_PST : CANONICAL_IW;
  const sectionIds = family === "pst" ? PST_SECTION_IDS : IW_SECTION_IDS;
  if (!sectionIds.includes(sectionId)) {
    throw new Error(`Unknown section: ${sectionId}`);
  }
  const name = canon[sectionId];
  const dir = path.join(root, "svg", family === "pst" ? "pst" : "iw");
  const dest = path.join(dir, name);
  if (fs.existsSync(dest)) {
    archiveFile(dest, path.join(root, "svg", "archived"));
  }
  const renumber = family === "pst" ? renumberPstMarkers : renumberIwMarkers;
  let svg = normalizeSvg(svgText);
  svg = renumber(svg, sectionId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(dest, svg, "utf8");
  return { path: dest, name };
}

module.exports = {
  IW_SECTION_IDS,
  PST_SECTION_IDS,
  CANONICAL_IW,
  CANONICAL_PST,
  loadSvgDir,
  saveSvgForSection,
  patchHtmlSections,
  mergeSuffixMarkers,
  normalizeSvg,
  detectIwSection,
  detectPstSection,
  sectionFromFilename,
  renumberIwMarkers,
  renumberPstMarkers,
  uniquifyMarkers,
  archiveFile,
};