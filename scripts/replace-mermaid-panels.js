/**
 * Replace Mermaid "logic source" <details> blocks with SVG revision panels.
 */
const fs = require("fs");
const path = require("path");

const HTML = path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html");
const PANEL =
  '<details class="svg-revision-panel"><summary>SVG revisions</summary><div class="svg-rev-body"></div></details>';

let html = fs.readFileSync(HTML, "utf8");
const re = /<details><summary>Show logic source \(Mermaid\)<\/summary><pre>[\s\S]*?<\/pre><\/details>/g;
const n = (html.match(re) || []).length;
html = html.replace(re, PANEL);
html = html.replace(
  /<button class="btn" id="btn-src">Show logic source<\/button>/,
  '<button class="btn" id="btn-src">Show SVG revisions</button>'
);
fs.writeFileSync(HTML, html, "utf8");
console.log(`Replaced ${n} Mermaid panel(s).`);