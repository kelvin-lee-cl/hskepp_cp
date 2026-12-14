const fs = require("fs");
const path = require("path");

const FILES = [path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html")];
const id = process.argv[2] || "cl-00";

const RECT_RE =
  /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="19\.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1\.6"\/>/g;

const html = fs.readFileSync(FILES[0], "utf8");
const a = html.indexOf(`id="${id}"`);
const s = html.indexOf("<svg", a);
const e = html.indexOf("</svg>", s);
const svg = html.slice(s, e);

let m;
while ((m = RECT_RE.exec(svg)) !== null) {
  const y = parseFloat(m[2]);
  if (y >= 78 && y <= 420) {
    const chunk = svg.slice(m.index, m.index + 500);
    console.log("y=" + y + "\n" + chunk + "\n---");
  }
}