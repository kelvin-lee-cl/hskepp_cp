const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(
  path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html"),
  "utf8"
);
const ids = [
  "cl-ov",
  "cl-00",
  "cl-01",
  "cl-02",
  "cl-02b",
  "cl-03",
  "cl-04",
  "cl-05",
  "cl-06",
];
for (const id of ids) {
  const start = html.indexOf(`<section class="card" id="${id}">`);
  const end = html.indexOf("</section>", start);
  const sec = html.slice(start, end);
  const sm = sec.match(/<details>[\s\S]*?<pre>([\s\S]*?)<\/pre>/);
  const mermaidStart = sm
    ? (sm[1].match(/START[^<\n]*/i) || [""])[0].slice(0, 80)
    : "no mermaid";
  const svgM = sec.match(/<svg[\s\S]*?<\/svg>/);
  if (!svgM) {
    console.log(id, "no svg");
    continue;
  }
  const svg = svgM[0];
  const hasStart = />Start</.test(svg);
  const termTexts = [];
  const re =
    /stroke="#94A3B8"[^/]*\/>\s*<text[^>]*text-anchor="middle"[^>]*>([^<]+)/g;
  let m;
  while ((m = re.exec(svg)) && termTexts.length < 4) {
    if (m[1].length < 80) termTexts.push(m[1]);
  }
  console.log("---", id);
  console.log("  mermaid:", mermaidStart);
  console.log("  has >Start<:", hasStart);
  console.log("  first terminals:", termTexts);
}