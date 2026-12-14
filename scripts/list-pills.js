const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(
  path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html"),
  "utf8"
);
const id = process.argv[2] || "cl-00";
const a = html.indexOf(`id="${id}"`);
const s = html.indexOf("<svg", a);
const e = html.indexOf("</svg>", s);
const svg = html.slice(s, e);
const re =
  /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="19\.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1\.6"\/>[\s\S]*?<text x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)<\/text>/g;
let m;
while ((m = re.exec(svg))) {
  const y = +m[2];
  if (y > 80 && y < 600) console.log(y, m[7]);
}