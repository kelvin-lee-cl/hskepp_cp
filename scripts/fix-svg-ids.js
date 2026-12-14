const fs = require("fs");
const path = require("path");

const HTML_PATH = path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html");
let html = fs.readFileSync(HTML_PATH, "utf8");
let i = 0;
html = html.replace(/<div class="diagram-svg" role="img">([\s\S]*?)<\/div>/g, (_, svg) => {
  const uid = `hskepp-svg-${i++}`;
  const fixed = svg.replace(/id="my-svg"/g, `id="${uid}"`).replace(/#my-svg/g, `#${uid}`);
  return `<div class="diagram-svg" role="img">${fixed}</div>`;
});
fs.writeFileSync(HTML_PATH, html, "utf8");
console.log(`Fixed ${i} diagram SVG id(s).`);