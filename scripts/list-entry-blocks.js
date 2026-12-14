const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html"), "utf8");
const ids = ["cl-00", "cl-03", "cl-05", "cl-06"];
const TERM =
  /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1\.6"\/>([\s\S]*?)(?=<rect |<polygon |<line x1="26" y1="1240|<\/svg>)/g;

for (const id of ids) {
  const a = html.indexOf(`id="${id}"`);
  const s = html.indexOf("<svg", a);
  const e = html.indexOf("</svg>", s);
  const svg = html.slice(s, e);
  console.log("\n===", id);
  let m;
  TERM.lastIndex = 0;
  const items = [];
  while ((m = TERM.exec(svg)) !== null) {
    const y = parseFloat(m[2]);
    if (y > 500) continue;
    const texts = [...m[6].matchAll(/fill="#334155">([^<]+)/g)].map((x) => x[1]);
    items.push({ y, rx: m[5], w: m[3], texts });
  }
  items.sort((a, b) => a.y - b.y);
  console.log(items);
}