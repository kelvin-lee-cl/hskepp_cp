/**
 * Remove Description column from parameter tables.
 */
const fs = require("fs");
const path = require("path");

const FILES = [
  path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html"),
  path.join(__dirname, "..", "HSKEPP_IW_Control_Logic_SVG.html"),
  path.join(__dirname, "..", "HSKEPP_PST_Control_Logic_SVG.html"),
];

const THEAD = `<thead><tr>
<th style="width:200px">Parameter</th>
<th style="width:min(280px,28vw)">Full name</th>
<th style="width:150px">Default</th>
<th style="width:70px">Unit</th>
<th style="width:110px">Range</th>
<th style="width:145px">Adjustable by</th>
</tr></thead>`;

function stripRow(row) {
  const cells = [...row.matchAll(/<td[^>]*>[\s\S]*?<\/td>/gi)];
  if (cells.length !== 7) return row;
  return row.replace(/<td[^>]*>[\s\S]*?<\/td>(\s*<\/tr>)$/i, "$1").trim();
}

for (const fp of FILES) {
  if (!fs.existsSync(fp)) continue;
  let html = fs.readFileSync(fp, "utf8");
  html = html.replace(
    /(<h4>Parameters \(SCADA adjustable\)<\/h4>\s*<div class="tw"><table>)[\s\S]*?(<\/table><\/div>)/gi,
    (_block, head, tail) => {
      const tbodyM = _block.match(/<tbody>([\s\S]*?)<\/tbody>/i);
      if (!tbodyM) return _block;
      const rows = tbodyM[1].match(/<tr[\s\S]*?<\/tr>/gi) || [];
      const newRows = rows.map(stripRow).join("\n");
      return `${head}${THEAD}<tbody>\n${newRows}\n</tbody>${tail}`;
    }
  );
  fs.writeFileSync(fp, html, "utf8");
  console.log(path.basename(fp));
}