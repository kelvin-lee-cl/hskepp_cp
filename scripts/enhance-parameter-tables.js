/**
 * Add Full name + Description columns to parameter tables using data-s slugs.
 */
const fs = require("fs");
const path = require("path");

const FILES = [
  path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html"),
  path.join(__dirname, "..", "HSKEPP_IW_Control_Logic_SVG.html"),
  path.join(__dirname, "..", "HSKEPP_PST_Control_Logic_SVG.html"),
];

const { fullNameFromDataS, splitAdjustable, stripHtml } = require("./param-table-lib");

const THEAD_NEW = `<thead><tr>
<th style="width:200px">Parameter</th>
<th style="width:min(280px,28vw)">Full name</th>
<th style="width:150px">Default</th>
<th style="width:70px">Unit</th>
<th style="width:110px">Range</th>
<th style="width:145px">Adjustable by</th>
</tr></thead>`;

function enhanceRow(rowHtml) {
  const dm = rowHtml.match(/data-s="([^"]*)"/i);
  const ds = dm ? dm[1] : "";
  const cells = [...rowHtml.matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/gi)];
  if (cells.length < 5) return rowHtml;
  if (cells.length >= 6) return rowHtml;

  const param = cells[0][2].trim();
  const def = cells[1][2].trim();
  const unit = cells[2][2].trim();
  const range = cells[3][2].trim();
  const adjRaw = stripHtml(cells[4][2]);
  const split = splitAdjustable(adjRaw);
  const fullName = fullNameFromDataS(ds);

  const esc = (s) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  return (
    `<tr data-s="${ds}"><td class="mono">${param}</td><td>${esc(fullName)}</td><td>${def}</td>` +
    `<td class="mono">${unit}</td><td class="mono">${range}</td><td>${esc(split.by)}</td></tr>`
  );
}

function enhanceFile(fp) {
  let html = fs.readFileSync(fp, "utf8");
  const blockRe =
    /<h4>Parameters \(SCADA adjustable\)<\/h4>\s*<div class="tw"><table>[\s\S]*?<tbody>([\s\S]*?)<\/tbody><\/table><\/div>/gi;

  html = html.replace(blockRe, (_full, tbodyInner) => {
    const rows = tbodyInner.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const newRows = rows.map(enhanceRow).join("\n");
    return `<h4>Parameters (SCADA adjustable)</h4>
<div class="tw"><table>${THEAD_NEW}<tbody>
${newRows}
</tbody></table></div>`;
  });

  fs.writeFileSync(fp, html, "utf8");
  const count = (html.match(/<h4>Parameters \(SCADA adjustable\)<\/h4>/gi) || []).length;
  console.log(path.basename(fp) + ": " + count + " parameter table(s) updated");
}

for (const f of FILES) {
  if (fs.existsSync(f)) enhanceFile(f);
}