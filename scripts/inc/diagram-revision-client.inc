
  /* ---------- SVG revision history (per diagram section) ---------- */
  var diagramBootstrap = null;
  var viewVersionBySection = {};
  var VIEW_VER_KEY = 'hskepp-view-version';
  try {
    viewVersionBySection = JSON.parse(localStorage.getItem(VIEW_VER_KEY) || '{}') || {};
  } catch (_) { viewVersionBySection = {}; }

  function ensureRevisionPanels(){
    document.querySelectorAll('section.card[id]').forEach(function(sec){
      if(!/^cl-/.test(sec.id)) return;
      if(!sec.querySelector('.diagram-svg')) return;
      if(sec.querySelector('.svg-revision-panel')) return;
      var figcap = sec.querySelector('.figcap');
      var panel = document.createElement('details');
      panel.className = 'svg-revision-panel';
      panel.innerHTML = '<summary>SVG revisions</summary><div class="svg-rev-body"></div>';
      if(figcap) figcap.insertAdjacentElement('afterend', panel);
      else {
        var fig = sec.querySelector('.figure');
        if(fig) fig.insertAdjacentElement('afterend', panel);
      }
    });
  }
  ensureRevisionPanels();

  function versionForSection(sectionId){
    if(!sectionId) return '';
    if(viewVersionBySection[sectionId]) return viewVersionBySection[sectionId];
    if(diagramBootstrap && diagramBootstrap.sections && diagramBootstrap.sections[sectionId]){
      return diagramBootstrap.sections[sectionId].activeVersionId || '';
    }
    return '';
  }

  function persistViewVersions(){
    try { localStorage.setItem(VIEW_VER_KEY, JSON.stringify(viewVersionBySection)); } catch (_) {}
  }

  function formatVersionLabel(v, idx){
    var when = v.createdAt ? v.createdAt.replace('T',' ').slice(0,16) : '';
    var base = v.label || ('Revision ' + (idx + 1));
    return base + (when ? ' · ' + when : '') + (v.author ? ' · ' + v.author : '');
  }

  function setDiagramSvg(sectionId, svgText){
    var sec = document.getElementById(sectionId);
    if(!sec) return;
    var host = sec.querySelector('.diagram-svg');
    if(!host) return;
    host.innerHTML = svgText;
    if(typeof syncLayerSize === 'function') syncLayerSize();
  }

  function loadVersionSvg(sectionId, versionId){
    if(!versionId) return Promise.resolve();
    return fetch('/api/diagrams/versions/' + encodeURIComponent(versionId) + '/svg')
      .then(function(r){
        if(!r.ok) throw new Error('SVG load failed');
        return r.text();
      })
      .then(function(svg){ setDiagramSvg(sectionId, svg); });
  }

  function refreshRevisionPanel(sectionId){
    var sec = document.getElementById(sectionId);
    if(!sec) return;
    var body = sec.querySelector('.svg-rev-body');
    var summary = sec.querySelector('.svg-revision-panel summary');
    if(!body || !diagramBootstrap || !diagramBootstrap.sections) return;
    var pack = diagramBootstrap.sections[sectionId];
    if(!pack || !pack.versions.length){
      body.innerHTML = '<p class="svg-rev-meta">No revisions yet. Upload while the server is running.</p>';
      return;
    }
    var viewing = versionForSection(sectionId);
    if(summary) summary.textContent = 'SVG revisions (' + pack.versions.length + ')';
    body.innerHTML = '';
    var lab = document.createElement('label');
    lab.textContent = 'Revision for review';
    body.appendChild(lab);
    var row = document.createElement('div');
    row.className = 'svg-rev-row';
    var sel = document.createElement('select');
    sel.setAttribute('aria-label', 'SVG revision for ' + sectionId);
    pack.versions.forEach(function(v, i){
      var opt = document.createElement('option');
      opt.value = v.id;
      opt.textContent = formatVersionLabel(v, i) + (v.isActive ? ' · team default' : '');
      if(v.id === viewing) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', function(){
      viewVersionBySection[sectionId] = sel.value;
      persistViewVersions();
      loadVersionSvg(sectionId, sel.value).then(function(){
        if(typeof renderMarks === 'function') renderMarks();
      }).catch(function(){});
    });
    row.appendChild(sel);
    var pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'btn-rev';
    pin.textContent = 'Set team default';
    pin.addEventListener('click', function(){
      fetch('/api/diagrams/sections/' + encodeURIComponent(sectionId) + '/active', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ versionId: sel.value })
      }).then(function(r){ return r.json(); }).then(function(){
        return fetch('/api/diagrams/bootstrap').then(function(r){ return r.json(); });
      }).then(function(b){
        diagramBootstrap = b;
        refreshAllRevisionPanels();
      }).catch(function(){});
    });
    row.appendChild(pin);
    var up = document.createElement('button');
    up.type = 'button';
    up.className = 'btn-rev primary';
    up.textContent = 'Upload new SVG';
    var file = document.createElement('input');
    file.type = 'file';
    file.accept = '.svg,image/svg+xml';
    file.hidden = true;
    up.addEventListener('click', function(){ file.click(); });
    file.addEventListener('change', function(){
      if(!file.files || !file.files[0]) return;
      var name = file.files[0].name;
      file.files[0].text().then(function(svg){
        var author = (typeof authorName === 'function' ? authorName() : '') || '';
        return fetch('/api/diagrams/sections/' + encodeURIComponent(sectionId) + '/versions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ svg: svg, author: author, label: 'Upload ' + name })
        });
      }).then(function(r){
        return r.json().then(function(j){ if(!r.ok) throw new Error(j.error || 'Upload failed'); return j; });
      }).then(function(){
        return fetch('/api/diagrams/bootstrap').then(function(r){ return r.json(); });
      }).then(function(b){
        diagramBootstrap = b;
        var active = b.sections[sectionId] && b.sections[sectionId].activeVersionId;
        if(active) viewVersionBySection[sectionId] = active;
        persistViewVersions();
        refreshAllRevisionPanels();
        return loadVersionSvg(sectionId, active);
      }).then(function(){
        if(typeof renderMarks === 'function') renderMarks();
      }).catch(function(err){
        alert(err && err.message ? err.message : 'Upload failed');
      }).finally(function(){ file.value = ''; });
    });
    row.appendChild(up);
    row.appendChild(file);
    body.appendChild(row);
    var meta = document.createElement('p');
    meta.className = 'svg-rev-meta';
    meta.textContent = 'Annotations are stored per revision. Switch revision to see that round of review comments.';
    body.appendChild(meta);
  }

  function refreshAllRevisionPanels(){
    if(!diagramBootstrap || !diagramBootstrap.sections) return;
    Object.keys(diagramBootstrap.sections).forEach(refreshRevisionPanel);
  }

  function initDiagramVersionsFromServer(){
    return fetch('/api/diagrams/bootstrap').then(function(r){
      if(!r.ok) throw new Error();
      return r.json();
    }).then(function(b){
      diagramBootstrap = b;
      Object.keys(b.sections || {}).forEach(function(sectionId){
        if(!viewVersionBySection[sectionId]){
          viewVersionBySection[sectionId] = b.sections[sectionId].activeVersionId;
        }
      });
      refreshAllRevisionPanels();
      var loads = Object.keys(b.sections || {}).map(function(sectionId){
        return loadVersionSvg(sectionId, versionForSection(sectionId));
      });
      return Promise.all(loads);
    });
  }

  var revOpen = false;
  document.getElementById('btn-src').addEventListener('click',function(){
    revOpen = !revOpen;
    document.querySelectorAll('details.svg-revision-panel').forEach(function(d){ d.open = revOpen; });
    this.textContent = revOpen ? 'Hide SVG revisions' : 'Show SVG revisions';
  });