/**
 * Sync all control-logic diagrams from svg/iw and svg/pst into the HTML pages.
 *
 *   svg/iw/*.svg   → HSKEPP_IW_Control_Logic_SVG.html
 *   svg/pst/*.svg  → HSKEPP_PST_Control_Logic_SVG.html
 *   both           → HSKEPP_IW_Control_Logic.html (annotated, with uniquified marker ids)
 */
const fs = require("fs");
const path = require("path");
const {
  IW_SECTION_IDS,
  PST_SECTION_IDS,
  loadSvgDir,
  patchHtmlSections,
  mergeSuffixMarkers,
} = require("./svg-lib");

const ROOT = path.join(__dirname, "..");
const IW_DIR = path.join(ROOT, "svg", "iw");
const PST_DIR = path.join(ROOT, "svg", "pst");
const IW_SVG_HTML = path.join(ROOT, "HSKEPP_IW_Control_Logic_SVG.html");
const PST_SVG_HTML = path.join(ROOT, "HSKEPP_PST_Control_Logic_SVG.html");
const MAIN_HTML = path.join(ROOT, "HSKEPP_IW_Control_Logic.html");

function main() {
  const iwMap = loadSvgDir(IW_DIR, "iw");
  const pstMap = loadSvgDir(PST_DIR, "pst");

  if (!iwMap.size && !pstMap.size) {
    console.log("No .svg files in svg/iw or svg/pst — nothing to sync.");
    process.exit(0);
  }

  if (iwMap.size) {
    console.log(`IW (${iwMap.size} file(s)) → ${path.basename(IW_SVG_HTML)}`);
    let html = fs.readFileSync(IW_SVG_HTML, "utf8");
    const r = patchHtmlSections(html, iwMap, IW_SECTION_IDS, "svg-only");
    fs.writeFileSync(IW_SVG_HTML, r.html, "utf8");
    console.log(`  Updated ${r.count} IW diagram(s)`);
  }

  if (pstMap.size) {
    console.log(`PST (${pstMap.size} file(s)) → ${path.basename(PST_SVG_HTML)}`);
    let html = fs.readFileSync(PST_SVG_HTML, "utf8");
    const r = patchHtmlSections(html, pstMap, PST_SECTION_IDS, "svg-only");
    fs.writeFileSync(PST_SVG_HTML, r.html, "utf8");
    console.log(`  Updated ${r.count} PST diagram(s)`);
  }

  const iwSvgHtml = fs.readFileSync(IW_SVG_HTML, "utf8");
  const pstSvgHtml = fs.readFileSync(PST_SVG_HTML, "utf8");
  let main = fs.readFileSync(MAIN_HTML, "utf8");

  console.log(`Merge → ${path.basename(MAIN_HTML)}`);
  let m1 = mergeSuffixMarkers(main, iwSvgHtml, IW_SECTION_IDS, "-iw");
  main = m1.html;
  console.log(`  ${m1.count} IW section(s)`);
  let m2 = mergeSuffixMarkers(main, pstSvgHtml, PST_SECTION_IDS, "-pst");
  main = m2.html;
  console.log(`  ${m2.count} PST section(s)`);
  fs.writeFileSync(MAIN_HTML, main, "utf8");
  console.log("Done.");
}

main();