/**
 * Ensure each IW logic SVG flow begins with a single "Start" terminator (PST style).
 * Also removes misplaced duplicate Start pills and repairs known patch corruption.
 */
const fs = require("fs");
const path = require("path");

const FILES = [
  path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html"),
  path.join(__dirname, "..", "HSKEPP_IW_Control_Logic_SVG.html"),
];

const SECTION_IDS = [
  "cl-00",
  "cl-01",
  "cl-02",
  "cl-02b",
  "cl-03",
  "cl-04",
  "cl-05",
  "cl-06",
];

const TERM_BLOCK =
  /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="([\d.]+)" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1\.6"\/>((?:<text x="[^"]*" y="[\d.]+" text-anchor="middle" font-family="ui-sans-serif,system-ui,Arial" font-size="12\.5" fill="#334155">[^<]+<\/text>){1,2})/g;

const CL07_ENTRY =
  '<rect x="283.6" y="737.2" width="338.0" height="56.0" rx="28.0" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.6"/>' +
  '<text x="452.6" y="760.9" text-anchor="middle" font-family="ui-sans-serif,system-ui,Arial" font-size="12.5" fill="#334155">CL-07 plant service water flushing</text>' +
  '<text x="452.6" y="777.9" text-anchor="middle" font-family="ui-sans-serif,system-ui,Arial" font-size="12.5" fill="#334155">sub-routine entry</text>';

const RETURN_CALLING =
  '<rect x="494.9" y="1201.0" width="188.0" height="39.0" rx="19.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.6"/>' +
  '<text x="588.9" y="1224.7" text-anchor="middle" font-family="ui-sans-serif,system-ui,Arial" font-size="12.5" fill="#334155">Return to calling function</text>';

function parsePills(svg) {
  const pills = [];
  let m;
  TERM_BLOCK.lastIndex = 0;
  while ((m = TERM_BLOCK.exec(svg)) !== null) {
    const texts = [...m[6].matchAll(/>([^<]+)</g)].map((x) => x[1].trim());
    pills.push({
      start: m.index,
      end: m.index + m[0].length,
      x: m[1],
      y: parseFloat(m[2]),
      h: m[4],
      rx: m[5],
      label: texts.join(" · "),
      texts,
      raw: m[0],
    });
  }
  return pills;
}

function makeStartBlock(y, h, cx) {
  const cy = parseFloat(cx);
  const w = 88;
  const x = (cy - w / 2).toFixed(1);
  const yy = parseFloat(y);
  const hh = parseFloat(h);
  const ty = (yy + hh / 2 + 4.5).toFixed(1);
  const useH = hh >= 50 ? 39 : hh;
  const useY = yy;
  return (
    `<rect x="${x}" y="${useY}" width="${w}" height="${useH}" rx="19.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1.6"/>` +
    `<text x="${cy}" y="${ty}" text-anchor="middle" font-family="ui-sans-serif,system-ui,Arial" font-size="12.5" fill="#334155">Start</text>`
  );
}

function pillCenterX(pill) {
  const n = parseFloat(pill.x) + parseFloat(pill.raw.match(/width="([\d.]+)"/)[1]) / 2;
  return n.toFixed(1);
}

function patchSvg(svg) {
  let out = svg;
  let changed = false;

  if (out.includes("Startundefined") || out.includes('>760.9</text>')) {
    out = out.replace(
      /<rect x="408\.6" y="737\.2" width="88" height="39\.0" rx="19\.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1\.6"\/><text x="" y="452\.6"[^>]*>760\.9<\/text>Startundefined/,
      CL07_ENTRY
    );
    out = out.replace(
      /<rect x="408\.6" y="737\.2" width="88" height="39\.0" rx="19\.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1\.6"\/><text x="" y="[\d.]+"[^>]*>760\.9<\/text>Startundefined/,
      CL07_ENTRY
    );
    changed = true;
  }

  let pills = parsePills(out);
  if (!pills.length) return { svg: out, changed };

  const inFlow = pills.filter((p) => p.y >= 78 && p.y <= 280);
  if (!inFlow.length) return { svg: out, changed };

  inFlow.sort((a, b) => a.y - b.y);
  const entry = inFlow[0];
  const cx = pillCenterX(entry);

  if (entry.texts.join(" ") !== "Start") {
    const block = makeStartBlock(entry.y, entry.h, cx);
    out = out.slice(0, entry.start) + block + out.slice(entry.end);
    changed = true;
  }

  pills = parsePills(out);
  const entryY = pills.filter((p) => p.y >= 78 && p.y <= 280).sort((a, b) => a.y - b.y)[0]?.y;

  for (let i = pills.length - 1; i >= 0; i--) {
    const p = pills[i];
    const isStartOnly = p.texts.length === 1 && p.texts[0] === "Start";
    const isGarbage = /^[\d.]+$/.test(p.texts[0]) || p.texts[0] === "760.9";
    if (isGarbage) {
      out = out.slice(0, p.start) + out.slice(p.end);
      changed = true;
      continue;
    }
    if (isStartOnly && entryY != null && p.y > entryY + 5) {
      out = out.slice(0, p.start) + out.slice(p.end);
      changed = true;
    }
  }

  if (
    out.includes("ISOLATED, all buttons inoperable</text>") &&
    !out.includes("Return to calling function")
  ) {
    out = out.replace(
      "ISOLATED, all buttons inoperable</text><polygon points=\"511.2,324.6",
      "ISOLATED, all buttons inoperable</text>" + RETURN_CALLING + '<polygon points="511.2,324.6'
    );
    changed = true;
  } else if (out.includes('<text x="588.9" y="1224.7"')) {
    out = out.replace(
      /<rect x="544\.9" y="1201\.0" width="88" height="39\.0" rx="19\.5" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1\.6"\/><text x="588\.9" y="1224\.7" text-anchor="middle" font-family="ui-sans-serif,system-ui,Arial" font-size="12\.5" fill="#334155">Start<\/text>/,
      RETURN_CALLING
    );
    changed = true;
  }

  return { svg: out, changed };
}

function patchFile(fp) {
  let html = fs.readFileSync(fp, "utf8");
  let n = 0;
  for (const id of SECTION_IDS) {
    const marker =
      fp.includes("_SVG.html")
        ? `id="${id}"`
        : `<section class="card" id="${id}">`;
    const a = html.indexOf(marker);
    if (a < 0) continue;
    const secEnd =
      fp.includes("_SVG.html")
        ? html.indexOf("<section", a + marker.length)
        : html.indexOf("</section>", a) + 10;
    const sliceEnd = secEnd > a ? secEnd : html.length;
    const sec = html.slice(a, sliceEnd);
    const si = sec.indexOf("<svg");
    const ei = sec.indexOf("</svg>", si) + 6;
    if (si < 0) continue;
    const { svg, changed } = patchSvg(sec.slice(si, ei));
    if (!changed) continue;
    const newSec = sec.slice(0, si) + svg + sec.slice(ei);
    html = html.slice(0, a) + newSec + html.slice(sliceEnd);
    n++;
  }
  if (n) fs.writeFileSync(fp, html, "utf8");
  return n;
}

for (const f of FILES) {
  console.log(path.basename(f) + ": " + patchFile(f) + " section(s)");
}