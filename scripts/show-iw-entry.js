const fs = require("fs");
const path = require("path");
const h = fs.readFileSync(
  path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html"),
  "utf8"
);
const id = process.argv[2] || "cl-01";
const start = h.indexOf(`<section class="card" id="${id}">`);
const svgStart = h.indexOf("<svg", h.indexOf("Logic flow", start));
const svgEnd = h.indexOf("</svg>", svgStart) + 6;
const svg = h.slice(svgStart, svgEnd);
const key = svg.match(
  /CL-0[^<]*every 1 s scan|CL-0[^<]*triggered|CL-00 common|Screen running|Lift-Up Pumping/
);
if (key) {
  const j = svg.indexOf(key[0]);
  console.log(svg.slice(Math.max(0, j - 350), j + key[0].length + 50));
}