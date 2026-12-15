/**
 * Refresh parameter full names from SVG reference data-s slugs (richer names).
 */
const fs = require("fs");
const path = require("path");
const { fullNameFromDataS, splitAdjustable, stripHtml } = require("./param-table-lib");

const ROOT = path.join(__dirname, "..");
const MAIN = path.join(ROOT, "HSKEPP_IW_Control_Logic.html");
const IW_REF = path.join(ROOT, "HSKEPP_IW_Control_Logic_SVG.html");
const PST_REF = path.join(ROOT, "HSKEPP_PST_Control_Logic_SVG.html");

function paramTbodiesBySection(html) {
  const out = {};
  const re = /<section class="card" id="(cl-[^"]+)">([\s\S]*?)<\/section>/gi;
  let m;
  while ((m = re.exec(html))) {
    const pm = m[2].match(
      /<h4>Parameters \(SCADA adjustable\)<\/h4>[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/i
    );
    if (pm) out[m[1]] = pm[1];
  }
  return out;
}

function rowDataS(row) {
  const dm = row.match(/data-s="([^"]*)"/i);
  return dm ? dm[1] : "";
}

function rowMeta(row) {
  const ds = rowDataS(row);
  const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => stripHtml(c[1]));
  const adj = cells[5] || cells[4] || "";
  const split = splitAdjustable(adj);
  return {
    ds,
    fullName: fullNameFromDataS(ds),
    adjustableBy: split.by || adj,
    description: split.desc,
  };
}

function cellsText(row) {
  const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => c[1]);
  if (cells.length === 7) cells.pop();
  return cells;
}

function buildRow(mainRow, refRow) {
  const mainCells = cellsText(mainRow);
  if (mainCells.length < 5) return mainRow;
  const refCells = refRow ? cellsText(refRow) : mainCells;
  const refMeta = refRow ? rowMeta(refRow) : rowMeta(mainRow);
  const hasFull = mainCells.length >= 6;
  const fullName =
    refCells.length >= 6 ? stripHtml(refCells[1]) : refMeta.fullName;
  const adjustableBy =
    refCells.length >= 6
      ? stripHtml(refCells[5])
      : refMeta.adjustableBy || stripHtml(mainCells[5] || mainCells[4] || "");
  const esc = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const def = hasFull ? mainCells[2] : mainCells[1];
  const unit = hasFull ? mainCells[3] : mainCells[2];
  const range = hasFull ? mainCells[4] : mainCells[3];
  return (
    `<tr data-s="${rowDataS(mainRow)}">` +
    `<td class="mono">${mainCells[0].trim()}</td>` +
    `<td>${esc(fullName)}</td>` +
    `<td>${def.trim()}</td>` +
    `<td class="mono">${stripHtml(unit)}</td>` +
    `<td class="mono">${stripHtml(range)}</td>` +
    `<td>${esc(adjustableBy)}</td>` +
    `</tr>`
  );
}

function applyRefToMain(mainHtml, refHtml) {
  const mainMap = paramTbodiesBySection(mainHtml);
  const refMap = paramTbodiesBySection(refHtml);
  let html = mainHtml;

  for (const sectionId of Object.keys(mainMap)) {
    const refTbody = refMap[sectionId];
    if (!refTbody) continue;
    const mainRows = mainMap[sectionId].match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const refRows = refTbody.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const newTbody = mainRows.map((row, i) => buildRow(row, refRows[i])).join("\n");
    const secRe = new RegExp(
      `(<section class="card" id="${sectionId}">[\\s\\S]*?<h4>Parameters \\(SCADA adjustable\\)<\\/h4>\\s*<div class="tw"><table>[\\s\\S]*?<tbody>)[\\s\\S]*?(<\\/tbody><\\/table><\\/div>)`,
      "i"
    );
    html = html.replace(secRe, `$1\n${newTbody}\n$2`);
  }
  return html;
}

function refreshRefFile(fp) {
  let html = fs.readFileSync(fp, "utf8");
  const sections = paramTbodiesBySection(html);
  for (const [sectionId, tbody] of Object.entries(sections)) {
    const rows = tbody.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const newTbody = rows.map((row) => buildRow(row, row)).join("\n");
    const secRe = new RegExp(
      `(<section class="card" id="${sectionId}">[\\s\\S]*?<h4>Parameters \\(SCADA adjustable\\)<\\/h4>\\s*<div class="tw"><table>[\\s\\S]*?<tbody>)[\\s\\S]*?(<\\/tbody><\\/table><\\/div>)`,
      "i"
    );
    html = html.replace(secRe, `$1\n${newTbody}\n$2`);
  }
  fs.writeFileSync(fp, html, "utf8");
}

function run() {
  refreshRefFile(IW_REF);
  refreshRefFile(PST_REF);

  let main = fs.readFileSync(MAIN, "utf8");
  const before = main.length;
  main = applyRefToMain(main, IW_REF);
  main = applyRefToMain(main, PST_REF);
  fs.writeFileSync(MAIN, main, "utf8");
  console.log(
    "Parameter full names synced from SVG reference tables.",
    main.length !== before ? "(updated)" : "(no textual change)"
  );
}

module.exports = { applyRefToMain, buildRow, paramTbodiesBySection };

if (require.main === module) run();