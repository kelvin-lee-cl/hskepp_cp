/**
 * Replace <pre class="mermaid"> blocks with inline <svg> (via @mermaid-js/mermaid-cli).
 * Run: node scripts/bake-diagrams.js
 */
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFileSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const HTML_PATH = path.join(ROOT, "HSKEPP_IW_Control_Logic.html");
const CONFIG = path.join(ROOT, "mermaid-bake.json");
const MMDC = path.join(
  ROOT,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "mmdc.cmd" : "mmdc"
);

function decodeMermaid(inner) {
  return inner
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

function renderSvg(code, id) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hskepp-mmd-"));
  const inFile = path.join(dir, `${id}.mmd`);
  const outFile = path.join(dir, `${id}.svg`);
  fs.writeFileSync(inFile, code, "utf8");
  try {
    execFileSync(
      `"${MMDC}"`,
      ["-i", inFile, "-o", outFile, "-c", CONFIG, "-b", "transparent", "--quiet"],
      { cwd: ROOT, stdio: "pipe", windowsHide: true, shell: true }
    );
    return fs.readFileSync(outFile, "utf8");
  } finally {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch (_) {}
  }
}

function restoreMermaidFromDetails(html) {
  const blockRe =
    /(<div class="figure">)<div class="diagram-svg" role="img">[\s\S]*?<\/div><\/div>(\s*<div class="figcap">[\s\S]*?<\/div>\s*<details><summary>Show logic source \(Mermaid\)<\/summary><pre>)([\s\S]*?)(<\/pre><\/details>)/g;
  return html.replace(blockRe, (_, a, mid, src, end) => {
    const code = decodeMermaid(src);
    return `${a}<pre class="mermaid">\n${code}\n</pre>${mid}${src}${end}`;
  });
}

function main() {
  let html = fs.readFileSync(HTML_PATH, "utf8");
  if (!html.includes('<pre class="mermaid">') && html.includes('class="diagram-svg"')) {
    html = restoreMermaidFromDetails(html);
    console.log("Restored <pre class=\"mermaid\"> from logic source blocks.");
  }
  if (!html.includes('<pre class="mermaid">')) {
    console.log("No Mermaid blocks to bake.");
    return;
  }

  const re = /<pre class="mermaid">([\s\S]*?)<\/pre>/g;
  let n = 0;
  html = html.replace(re, (_, inner) => {
    const code = decodeMermaid(inner);
    const id = `d${n++}`;
    let svg = renderSvg(code, id);
    const uid = `hskepp-svg-${n - 1}`;
    svg = svg.replace(/id="my-svg"/g, `id="${uid}"`).replace(/#my-svg/g, `#${uid}`);
    return `<div class="diagram-svg" role="img">${svg}</div>`;
  });

  fs.writeFileSync(HTML_PATH, html, "utf8");
  console.log(`Baked ${n} diagram(s) to inline SVG.`);
}

main();