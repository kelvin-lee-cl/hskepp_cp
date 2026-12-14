const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html"), "utf8");
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ["cl-00", "cl-03", "cl-05", "cl-06"];
const BLOCK =
  /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1\.6"\/>((?:<text x="[\d.]*" y="[\d.]+" text-anchor="middle" font-family="ui-sans-serif,system-ui,Arial" font-size="12\.5" fill="#334155">[^<]+<\/text>){1,2})/g;

for (const id of ids) {
  const a = html.indexOf(`id="${id}"`);
  const s = html.indexOf("<svg", a);
  const e = html.indexOf("</svg>", s);
  const svg = html.slice(s, e);
  console.log("\n===", id);
  let m;
  BLOCK.lastIndex = 0;
  while ((m = BLOCK.exec(svg)) !== null) {
    const texts = [...m[6].matchAll(/>([^<]+)</g)].map((x) => x[1]);
    console.log({ y: m[2], rx: m[5], w: m[3], texts });
  }
}