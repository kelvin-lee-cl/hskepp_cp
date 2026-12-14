/**
 * Merge HSKEPP_PST_Control_Logic_SVG.html into HSKEPP_IW_Control_Logic.html
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const IW = path.join(ROOT, "HSKEPP_IW_Control_Logic.html");
const PST = path.join(ROOT, "HSKEPP_PST_Control_Logic_SVG.html");

function extractBetween(html, startMark, endMark) {
  const a = html.indexOf(startMark);
  if (a < 0) throw new Error("Missing: " + startMark.slice(0, 60));
  const b = html.indexOf(endMark, a);
  if (b < 0) throw new Error("Missing end after: " + startMark.slice(0, 60));
  return html.slice(a, b);
}

function normalizePstChunk(chunk) {
  let s = chunk;
  s = s.replace(/id="cl-tbc"/g, 'id="cl-tbc-pst"');
  s = s.replace(/href="#cl-tbc"/g, 'href="#cl-tbc-pst"');
  s = s.replace(
    /<div class="figure"><svg/g,
    '<div class="figure"><div class="diagram-svg" role="img"><svg'
  );
  s = s.replace(/<\/svg><\/div>\s*<div class="figcap">/g, "</svg></div></div>\n<div class=\"figcap\">");
  s = s.replace(/class="fn"/g, 'class="tbc"');
  return s;
}

const iw = fs.readFileSync(IW, "utf8");
if (iw.includes('id="cl-pv"')) {
  console.log("IW file already includes PST — skip merge.");
  process.exit(0);
}
const pst = fs.readFileSync(PST, "utf8");

const pstHero = extractBetween(
  pst,
  '<div class="hero"><div class="kicker">CONTROL PHILOSOPHY',
  '</div></div>\n<section class="card"><h4 style="margin-top:0">Diagram conventions'
);
const pstBody = normalizePstChunk(
  extractBetween(
    pst,
    '<section class="card"><h4 style="margin-top:0">Diagram conventions',
    "</main>"
  )
);

const navPst = `
<div class="grp">PRIMARY SEDIMENTATION (PST)</div>
<a href="#pst-intro"><span class="n">11</span><span><span class="c">PST</span>Overview &amp; scope</span></a>
<a href="#cl-pv"><span class="n">12</span><span><span class="c">CL-PV</span>System overview</span></a>
<a href="#cl-p0"><span class="n">13</span><span><span class="c">CL-P0</span>Mode &amp; restart gate</span></a>
<a href="#cl-p1"><span class="n">14</span><span><span class="c">CL-P1</span>Influent &amp; effluent channel</span></a>
<a href="#cl-p2"><span class="n">15</span><span><span class="c">CL-P2</span>Air scouring</span></a>
<a href="#cl-p2b"><span class="n">16</span><span><span class="c">CL-P2b</span>Water spray cleaning</span></a>
<a href="#cl-p3"><span class="n">17</span><span><span class="c">CL-P3</span>Sludge scraper</span></a>
<a href="#cl-p4"><span class="n">18</span><span><span class="c">CL-P4</span>De-scumming</span></a>
<a href="#cl-p5"><span class="n">19</span><span><span class="c">CL-P5</span>De-sludging</span></a>
<a href="#cl-p6"><span class="n">20</span><span><span class="c">CL-P6</span>Drain pump</span></a>
<a href="#cl-tbc-pst"><span class="n">21</span><span><span class="c">REGISTER</span>PST TBC register</span></a>`;

const pstIntroSection =
  '<section class="card" id="pst-intro"><div class="hero" style="margin:0">' +
  pstHero.slice(pstHero.indexOf("<div class=\"kicker\">")) +
  "</div></section>\n";

let out = iw;

out = out.replace(
  /<title>.*?<\/title>/,
  "<title>HSKEPP IWSTB - Inlet Works &amp; PST Control Logic</title>"
);

out = out.replace(
  /<h1>Inlet Works &middot; Control Logic<\/h1>/,
  "<h1>IWSTB &middot; Control Logic</h1>"
);
out = out.replace(
  /<div class="sub">Hung Shui Kiu Effluent Polishing Plant Phase 1<br>Contract DE\/2024\/09 &middot; REC-CEL JV<\/div>/,
  "<div class=\"sub\">Hung Shui Kiu Effluent Polishing Plant Phase 1<br>Inlet Works &amp; Primary Sedimentation Tank System<br>Contract DE/2024/09 &middot; REC-CEL JV</div>"
);

if (!out.includes('id="cl-pv"')) {
  out = out.replace(
    '<a href="#cl-06"><span class="n">09</span>',
    '<a href="#cl-06"><span class="n">09</span>'
  );
  out = out.replace(
    /<a href="#cl-06">[\s\S]*?<\/a>\s*(<div class="grp">REVIEW)/,
    (m, g1) =>
      m.slice(0, m.indexOf(g1)) +
      '<div class="grp">REVIEW — INLET WORKS</div>\n<a href="#cl-tbc"><span class="n">10</span><span><span class="c">REGISTER</span>IW TBC register</span></a>\n' +
      navPst +
      "\n" +
      g1
  );
  // If REVIEW block already exists without IW register first, use simpler insert
  if (!out.includes('PRIMARY SEDIMENTATION')) {
    out = out.replace(
      /<div class="grp">LOGIC FUNCTIONS<\/div>/,
      '<div class="grp">INLET WORKS (IW)</div>'
    );
    out = out.replace(
      '</a>\n<div class="grp">REVIEW',
      '</a>\n<div class="grp">REVIEW — INLET WORKS</div>\n<a href="#cl-tbc"><span class="n">10</span><span><span class="c">REGISTER</span>IW TBC register</span></a>\n' +
        navPst +
        '\n<div class="grp">REVIEW'
    );
  }
}

out = out.replace(
  /<div class="sidefoot">[\s\S]*?<\/div><\/aside>/,
  '<div class="sidefoot"><b>IW:</b> 9 functions · 161 tags · 44 open items<br><b>PST:</b> 9 functions · 129 tags · 35 open items<br><br>Derived from the approved DDA. Working document — not an approved submittal.</div></aside>'
);

out = out.replace(
  'placeholder="Filter tags and params across every figure - e.g. FSN-04, MCP, electrode, 12.5"',
  'placeholder="Filter IW &amp; PST — e.g. FSN-04, WPN-19, BSS, MCP, 19.70"'
);

if (!out.includes('id="btn-size"')) {
  out = out.replace(
    '<button class="btn" id="btn-src">',
    '<button class="btn" id="btn-size" type="button" title="Toggle diagram width">Fit width</button>\n<button class="btn" id="btn-src">'
  );
}

const insertBlock = pstIntroSection + pstBody;
out = out.replace("</main><script>", insertBlock + "</main><script>");

if (!out.includes(".sw.tm")) {
  out = out.replace(
    ".sw.term{background:#f1f5f9;border-color:#64748b;border-radius:8px}",
    ".sw.term{background:#f1f5f9;border-color:#64748b;border-radius:8px}\n.sw.tm{background:#e0f2fe;border-color:#0284c7}"
  );
}
if (!out.includes(".figure.fit")) {
  out = out.replace(
    ".diagram-svg svg{max-width:100%;height:auto;display:block}",
    ".diagram-svg svg{max-width:100%;height:auto;display:block}\n.figure.fit .diagram-svg svg{width:auto;max-width:none;max-height:85vh}"
  );
}
if (!out.includes("td.hi")) {
  out = out.replace(
    ".pill.hi{background:var(--alarm-soft);color:#991b1b;border-color:#fecaca}",
    ".pill.hi{background:var(--alarm-soft);color:#991b1b;border-color:#fecaca}\ntd.hi{color:#991b1b;font-weight:700}"
  );
}

if (!out.includes("getElementById('btn-size')")) {
  out = out.replace(
    "  /* search */",
    `  var btnSize=document.getElementById('btn-size');
  if(btnSize){
    btnSize.addEventListener('click',function(){
      document.querySelectorAll('.figure').forEach(function(f){ f.classList.toggle('fit'); });
      var on=document.querySelector('.figure.fit');
      btnSize.textContent=on?'Fit width':'Actual size';
    });
  }

  /* search */`
  );
}

// Renumber PST sechead .num inside merged content to match nav (optional visual) — skip; PST keeps 01-10 internal

fs.writeFileSync(IW, out, "utf8");
console.log("Merged PST into HSKEPP_IW_Control_Logic.html");