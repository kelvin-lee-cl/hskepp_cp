/**
 * Restore annotated main page: SVG revision UI, version-scoped annotations, box resize.
 * Run after sync-diagrams.js and replace-mermaid-panels.js
 */
const fs = require("fs");
const path = require("path");

const HTML = path.join(__dirname, "..", "HSKEPP_IW_Control_Logic.html");
const REV_INC = path.join(__dirname, "inc", "diagram-revision-client.inc");

let html = fs.readFileSync(HTML, "utf8");

if (!html.includes("svg-revision-panel")) {
  console.log("Run replace-mermaid-panels.js first.");
  process.exit(1);
}

if (html.includes("function visibleMarks()")) {
  console.log("Annotated UI already patched.");
  process.exit(0);
}

const CSS_REV = `
.svg-rev-body{padding:12px 14px 14px;border-top:1px solid var(--line);font-size:13px;display:grid;gap:10px}
.svg-rev-body label{font-size:11px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.svg-rev-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.svg-rev-body select{flex:1;min-width:min(100%,220px);padding:7px 9px;border-radius:8px;border:1px solid var(--line);font-size:13px}
.svg-rev-body .btn-rev{padding:7px 12px;border-radius:8px;border:1px solid var(--line);background:#fff;cursor:pointer;font-size:12px;font-weight:600}
.svg-rev-body .btn-rev.primary{background:var(--brand);color:#fff;border-color:var(--brand)}
.svg-rev-meta{font-size:12px;color:var(--muted);line-height:1.45}
`;

const CSS_BOX = `
.mark.box.selected{border-color:#312e81;box-shadow:0 0 0 2px rgba(79,70,229,.35)}
.mark.box .resize-handle{position:absolute;width:12px;height:12px;background:#fff;border:2px solid var(--brand);border-radius:3px;box-sizing:border-box;display:none;z-index:2}
.mark.box.selected .resize-handle{display:block}
.mark.box .resize-handle.se{right:-6px;bottom:-6px;cursor:nwse-resize}
.mark.box .resize-handle.e{right:-6px;top:50%;transform:translateY(-50%);cursor:ew-resize;width:10px;height:18px}
.mark.box .resize-handle.s{left:50%;bottom:-6px;transform:translateX(-50%);cursor:ns-resize;width:18px;height:10px}
`;

if (!html.includes(".svg-rev-body")) {
  html = html.replace(
    /details pre\{margin:0;padding:14px 16px;[\s\S]*?border-radius:0 0 10px 10px\}/,
    (m) => m + CSS_REV
  );
}

if (!html.includes("resize-handle")) {
  html = html.replace(
    /\.mark\.box\{background:transparent;border:2px solid var\(--brand\);box-shadow:[^}]+\}/,
    (m) => m + CSS_BOX
  );
}

const revBlock = fs.readFileSync(REV_INC, "utf8");
html = html.replace(
  /\/\* expand all sources \*\/[\s\S]*?\/\* ---------- SVG download ---------- \*\//,
  revBlock + "\n  /* ---------- SVG download ---------- */"
);

html = html.replace(
  /var noteSaveTimer = \{\};\n  var skipTextHighlight = false;/,
  "var noteSaveTimer = {};\n  var geometrySaveTimer = {};\n  var skipTextHighlight = false;\n  var boxResize = null;"
);

html = html.replace(
  /function nearestSection\(y\)\{[\s\S]*?return best;\n  \}/,
  `function nearestSection(y){
    var best = '', top = -1;
    document.querySelectorAll('section.card[id]').forEach(function(sec){
      var t = sec.offsetTop;
      if(t <= y + 40 && t >= top){ top = t; best = sec.id; }
    });
    return best;
  }

  function visibleMarks(){
    return marks.filter(function(a){
      if(!a.sectionId) return true;
      var ver = versionForSection(a.sectionId);
      if(!ver) return true;
      return a.diagramVersionId === ver;
    });
  }`
);

const elForMarkNew = `  function attachBoxHandles(el, a){
    ['se','e','s'].forEach(function(edge){
      var h = document.createElement('span');
      h.className = 'resize-handle ' + edge;
      h.dataset.edge = edge;
      h.addEventListener('mousedown', function(e){
        if(a.id !== selectedId) return;
        e.preventDefault();
        e.stopPropagation();
        skipTextHighlight = true;
        var x0 = e.clientX, y0 = e.clientY;
        boxResize = { id: a.id, edge: edge, x0: x0, y0: y0, w: a.w, h: a.h };
        function onMove(ev){
          if(!boxResize) return;
          var mark = marks.find(function(m){ return m.id === boxResize.id; });
          if(!mark) return;
          var dx = ev.clientX - boxResize.x0, dy = ev.clientY - boxResize.y0;
          var nw = boxResize.w, nh = boxResize.h;
          if(edge === 'se' || edge === 'e') nw = Math.max(6, Math.round(boxResize.w + dx));
          if(edge === 'se' || edge === 's') nh = Math.max(6, Math.round(boxResize.h + dy));
          mark.w = nw;
          mark.h = nh;
          el.style.width = nw + 'px';
          el.style.height = nh + 'px';
        }
        function onUp(){
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
          var mark = marks.find(function(m){ return m.id === boxResize.id; });
          boxResize = null;
          setTimeout(function(){ skipTextHighlight = false; }, 30);
          if(mark) scheduleGeometrySave(mark.id);
        }
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      });
      el.appendChild(h);
    });
  }

  function elForMark(a){
    var d = document.createElement('div');
    d.className = 'mark ' + (a.type==='box' ? 'box' : 'highlight');
    d.dataset.id = a.id;
    d.style.left = a.x + 'px';
    d.style.top = a.y + 'px';
    d.style.width = a.w + 'px';
    d.style.height = a.h + 'px';
    if(a.color){
      if(a.type==='highlight') d.style.background = 'color-mix(in srgb, ' + a.color + ' 42%, transparent)';
      else d.style.borderColor = a.color;
    }
    var tip = (a.author ? a.author + ': ' : '') + (a.note || (a.type==='box' ? 'Box' : 'Highlight'));
    d.title = tip;
    if(a.type === 'box') attachBoxHandles(d, a);
    d.addEventListener('click', function(e){
      if(e.target.classList && e.target.classList.contains('resize-handle')) return;
      e.stopPropagation();
      selectMark(a.id);
    });
    return d;
  }`;

html = html.replace(/  function elForMark\(a\)\{[\s\S]*?return d;\n  \}/, elForMarkNew);

html = html.replace(
  /sectionId: nearestSection\(geom\.y\)\n    \};\n    persistMark\(payload\);/,
  `sectionId: nearestSection(geom.y),
      diagramVersionId: versionForSection(nearestSection(geom.y))
    };
    persistMark(payload);`
);

html = html.replace(
  /if\(e\.target\.closest\('#annot-side, \.topbar, \.btn-dl-svg'\)\) return;/,
  "if(e.target.closest('#annot-side, .topbar, .btn-dl-svg, .svg-revision-panel')) return;"
);

html = html.replace(
  /function renderMarks\(\)\{\n    layer\.querySelectorAll\('\.mark'\)\.forEach\(function\(n\)\{ n\.remove\(\); \}\);\n    marks\.forEach\(function\(a\)\{ layer\.appendChild\(elForMark\(a\)\); \}\);/,
  `function renderMarks(){
    layer.querySelectorAll('.mark').forEach(function(n){ n.remove(); });
    visibleMarks().forEach(function(a){ layer.appendChild(elForMark(a)); });`
);

html = html.replace(
  /function renderList\(\)\{\n    var items = listEl\.querySelectorAll\('\.annot-item'\);\n    items\.forEach\(function\(n\)\{ n\.remove\(\); \}\);\n    if\(!marks\.length\)\{\n      emptyEl\.style\.display = '';\n      return;\n    }\n    emptyEl\.style\.display = 'none';\n    marks\.slice\(\)\.reverse\(\)\.forEach\(function\(a\)\{/,
  `function renderList(){
    var items = listEl.querySelectorAll('.annot-item');
    items.forEach(function(n){ n.remove(); });
    var shown = visibleMarks();
    if(!shown.length){
      emptyEl.style.display = '';
      if(marks.length && !shown.length){
        emptyEl.textContent = 'No comments on this SVG revision. Switch revision or add a new mark.';
      } else {
        emptyEl.textContent = 'No comments yet. Enter your name, then highlight text or draw a box.';
      }
      return;
    }
    emptyEl.style.display = 'none';
    shown.slice().reverse().forEach(function(a){`
);

html = html.replace(
  /tag\.textContent = \(a\.type==='box'\?'Box':'Highlight'\) \+ \(a\.sectionId \? ' · '\+a\.sectionId : ''\);/,
  "tag.textContent = (a.type==='box'?'Box':'Highlight') + (a.sectionId ? ' · '+a.sectionId : '') + (a.diagramVersionId ? ' · rev' : '');"
);

html = html.replace(
  /function selectMark\(id, skipScroll\)\{\n    selectedId = id;\n    syncSelection\(\);/,
  `function selectMark(id, skipScroll){
    selectedId = id;
    syncSelection();
    var sel = marks.find(function(m){ return m.id === id; });
    if(sel && sel.type === 'box' && mode !== 'highlight'){
      statusEl.textContent = 'Box selected — drag the handles on the box to change width and height';
      statusEl.classList.add('live');
    }`
);

html = html.replace(
  /function scheduleNoteSave\(id\)\{\n    clearTimeout\(noteSaveTimer\[id\]\);\n    noteSaveTimer\[id\] = setTimeout\(function\(\)\{ patchMark\(id\); \}, 500\);\n  \}/,
  `function scheduleNoteSave(id){
    clearTimeout(noteSaveTimer[id]);
    noteSaveTimer[id] = setTimeout(function(){ patchMark(id); }, 500);
  }

  function scheduleGeometrySave(id){
    clearTimeout(geometrySaveTimer[id]);
    geometrySaveTimer[id] = setTimeout(function(){ patchMarkGeometry(id); }, 400);
  }

  function patchMarkGeometry(id){
    var a = marks.find(function(m){ return m.id === id; });
    if(!a || a.type !== 'box') return;
    if(!apiOk || String(a.id).indexOf('local-') === 0){
      saveLocalMarks();
      return;
    }
    fetch('/api/annotations/'+encodeURIComponent(id),{
      method:'PATCH',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ x: a.x, y: a.y, w: a.w, h: a.h })
    }).then(function(r){
      if(!r.ok) throw new Error();
    }).catch(function(){
      footEl.textContent = 'Could not save box size — is the server running?';
      saveLocalMarks();
    });
  }`
);

html = html.replace(
  /layer\.addEventListener\('mousedown', function\(e\)\{\n    if\(mode !== 'box'\) return;/,
  `layer.addEventListener('mousedown', function(e){
    if(e.target.closest('.resize-handle')) return;
    if(mode !== 'box') return;`
);

html = html.replace(
  /sectionId: nearestSection\(y\)\n      \};\n      persistMark\(payload\);/,
  `sectionId: nearestSection(y),
        diagramVersionId: versionForSection(nearestSection(y))
      };
      persistMark(payload);`
);

html = html.replace(
  /fetch\('\/api\/annotations'\)\.then\(function\(r\)\{[\s\S]*?: 'Open via the server \(npm start\) for saved comments\. Offline markings use browser storage only\.';\n  \}\);/,
  `function startAnnotationSession(){
    return fetch('/api/annotations').then(function(r){
      if(!r.ok) throw new Error();
      apiOk = true;
      footEl.textContent = 'Connected · marks stored per SVG revision in annotations.db';
      return r.json();
    }).then(function(rows){
      marks = rows || [];
      renderMarks();
    });
  }

  initDiagramVersionsFromServer()
    .then(function(){ return startAnnotationSession(); })
    .catch(function(){
      apiOk = false;
      marks = loadLocalMarks();
      renderMarks();
      document.querySelectorAll('.svg-rev-body').forEach(function(el){
        el.innerHTML = '<p class="svg-rev-meta">Connect via npm start to use SVG revision history and uploads.</p>';
      });
      footEl.textContent = marks.length
        ? 'Offline — comments saved in this browser only. Run: npm install && npm start for shared storage.'
        : 'Open via the server (npm start) for saved comments and SVG revisions.';
    });`
);

fs.writeFileSync(HTML, html, "utf8");
console.log("Patched HSKEPP_IW_Control_Logic.html with SVG revision UI and version-scoped annotations.");