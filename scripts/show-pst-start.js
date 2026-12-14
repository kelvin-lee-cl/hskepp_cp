const fs = require("fs");
const path = require("path");
const h = fs.readFileSync(
  path.join(__dirname, "..", "HSKEPP_PST_Control_Logic_SVG.html"),
  "utf8"
);
const id = "cl-p1";
const start = h.indexOf(`<section class="card" id="${id}">`);
const svgStart = h.indexOf("<svg", h.indexOf("Logic flow", start));
const svgEnd = h.indexOf("</svg>", svgStart) + 6;
const svg = h.slice(svgStart, svgEnd);
const j = svg.indexOf(">Start<");
console.log(svg.slice(Math.max(0, j - 500), j + 300));