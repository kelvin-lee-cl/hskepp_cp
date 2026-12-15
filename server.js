const path = require("path");
const { spawnSync } = require("child_process");
const express = require("express");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");
const {
  IW_SECTION_IDS,
  PST_SECTION_IDS,
  CANONICAL_IW,
  CANONICAL_PST,
  detectIwSection,
  detectPstSection,
  saveSvgForSection,
} = require("./scripts/svg-lib");
const {
  initSchema,
  ensureSeeded,
  createVersion,
  createVersionFromUpload,
  setActiveVersion,
  getActiveVersionId,
  getVersion,
  listVersions,
  readVersionSvg,
  bootstrapPayload,
  familyForSection,
} = require("./scripts/diagram-versions");

const PORT = process.env.PORT || 3847;
const ROOT = __dirname;
const DB_PATH = process.env.DB_PATH || path.join(ROOT, "annotations.db");

const db = new DatabaseSync(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS annotations (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('highlight', 'box')),
    x REAL NOT NULL,
    y REAL NOT NULL,
    w REAL NOT NULL,
    h REAL NOT NULL,
    color TEXT NOT NULL DEFAULT '#fbbf24',
    note TEXT NOT NULL DEFAULT '',
    section_id TEXT NOT NULL DEFAULT '',
    author TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);
try {
  db.exec(`ALTER TABLE annotations ADD COLUMN author TEXT NOT NULL DEFAULT ''`);
} catch (_) {}
initSchema(db);
ensureSeeded(db, ROOT);

const UPLOAD_TOKEN = process.env.DIAGRAM_UPLOAD_TOKEN || "";

const app = express();
app.use(express.json({ limit: "512kb" }));
app.use(
  express.text({
    limit: "8mb",
    type: ["image/svg+xml", "text/xml", "application/xml", "text/plain"],
  })
);

function requireUploadAuth(req, res, next) {
  if (!UPLOAD_TOKEN) return next();
  const t = req.get("X-Diagram-Token") || "";
  if (t !== UPLOAD_TOKEN) {
    return res.status(401).json({ error: "Invalid or missing X-Diagram-Token" });
  }
  next();
}

function runDiagramSync() {
  const r = spawnSync(process.execPath, [path.join(ROOT, "scripts", "sync-diagrams.js")], {
    cwd: ROOT,
    encoding: "utf8",
  });
  if (r.status !== 0) {
    throw new Error((r.stderr || r.stdout || "sync failed").slice(0, 500));
  }
}

function annotationRow(row) {
  return {
    id: row.id,
    type: row.type,
    x: row.x,
    y: row.y,
    w: row.w,
    h: row.h,
    color: row.color,
    note: row.note,
    sectionId: row.section_id,
    author: row.author,
    createdAt: row.created_at,
    diagramVersionId: row.diagram_version_id || "",
  };
}

const listAnnotations = db.prepare(
  `SELECT id, type, x, y, w, h, color, note, section_id, author, created_at, diagram_version_id
   FROM annotations ORDER BY created_at ASC`
);
const insertAnnotation = db.prepare(
  `INSERT INTO annotations
   (id, type, x, y, w, h, color, note, section_id, author, diagram_version_id)
   VALUES (@id, @type, @x, @y, @w, @h, @color, @note, @section_id, @author, @diagram_version_id)`
);
const getAnnotation = db.prepare(
  `SELECT id, type, x, y, w, h, color, note, section_id, author, created_at, diagram_version_id
   FROM annotations WHERE id = ?`
);
const deleteAnnotation = db.prepare("DELETE FROM annotations WHERE id = ?");
const existsAnnotation = db.prepare("SELECT id FROM annotations WHERE id = ?");

app.get("/api/annotations", (_req, res) => {
  res.json(listAnnotations.all().map(annotationRow));
});

app.post("/api/annotations", (req, res) => {
  const { type, x, y, w, h, color, note, sectionId, author, diagramVersionId } = req.body || {};
  if (type !== "highlight" && type !== "box") {
    return res.status(400).json({ error: "Invalid type" });
  }
  const authorTrim = typeof author === "string" ? author.trim().slice(0, 120) : "";
  if (!authorTrim) {
    return res.status(400).json({ error: "Author name is required" });
  }
  for (const n of [x, y, w, h]) {
    if (typeof n !== "number" || !Number.isFinite(n)) {
      return res.status(400).json({ error: "Invalid geometry" });
    }
  }
  if (w < 4 || h < 4) {
    return res.status(400).json({ error: "Marking too small" });
  }
  const sec = typeof sectionId === "string" ? sectionId.slice(0, 120) : "";
  let versionId =
    typeof diagramVersionId === "string" ? diagramVersionId.slice(0, 80) : "";
  if (!versionId && sec) {
    versionId = getActiveVersionId(db, sec) || "";
  }
  if (versionId) {
    const v = getVersion(db, versionId);
    if (!v || v.sectionId !== sec) {
      return res.status(400).json({ error: "diagramVersionId does not match section" });
    }
  }
  const id = crypto.randomUUID();
  insertAnnotation.run({
    id,
    type,
    x,
    y,
    w,
    h,
    color:
      typeof color === "string" && color.length
        ? color
        : type === "highlight"
          ? "#fde047"
          : "#4f46e5",
    note: typeof note === "string" ? note.slice(0, 4000) : "",
    section_id: sec,
    author: authorTrim,
    diagram_version_id: versionId,
  });
  res.status(201).json(annotationRow(getAnnotation.get(id)));
});

app.patch("/api/annotations/:id", (req, res) => {
  const { id } = req.params;
  const { note, color, author, x, y, w, h } = req.body || {};
  if (!existsAnnotation.get(id)) return res.status(404).json({ error: "Not found" });
  const row = getAnnotation.get(id);
  let changed = false;
  if (typeof note === "string") {
    db.prepare("UPDATE annotations SET note = ? WHERE id = ?").run(note.slice(0, 4000), id);
    changed = true;
  }
  if (typeof author === "string") {
    const authorTrim = author.trim().slice(0, 120);
    if (authorTrim) {
      db.prepare("UPDATE annotations SET author = ? WHERE id = ?").run(authorTrim, id);
      changed = true;
    }
  }
  if (typeof color === "string" && color.length) {
    db.prepare("UPDATE annotations SET color = ? WHERE id = ?").run(color, id);
    changed = true;
  }
  if (row.type === "box") {
    const geom = { x, y, w, h };
    const nums = {};
    for (const k of ["x", "y", "w", "h"]) {
      if (typeof geom[k] === "number" && Number.isFinite(geom[k])) nums[k] = geom[k];
    }
    if (nums.w !== undefined && nums.w < 4) return res.status(400).json({ error: "Width too small" });
    if (nums.h !== undefined && nums.h < 4) return res.status(400).json({ error: "Height too small" });
    if (nums.x !== undefined) {
      db.prepare("UPDATE annotations SET x = ? WHERE id = ?").run(nums.x, id);
      changed = true;
    }
    if (nums.y !== undefined) {
      db.prepare("UPDATE annotations SET y = ? WHERE id = ?").run(nums.y, id);
      changed = true;
    }
    if (nums.w !== undefined) {
      db.prepare("UPDATE annotations SET w = ? WHERE id = ?").run(nums.w, id);
      changed = true;
    }
    if (nums.h !== undefined) {
      db.prepare("UPDATE annotations SET h = ? WHERE id = ?").run(nums.h, id);
      changed = true;
    }
  } else if ([x, y, w, h].some((n) => typeof n === "number")) {
    return res.status(400).json({ error: "Geometry can only be changed on box marks" });
  }
  if (!changed) return res.status(400).json({ error: "Nothing to update" });
  res.json(annotationRow(getAnnotation.get(id)));
});

app.delete("/api/annotations/:id", (req, res) => {
  const r = deleteAnnotation.run(req.params.id);
  if (r.changes === 0) return res.status(404).json({ error: "Not found" });
  res.status(204).end();
});

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/diagrams/bootstrap", (_req, res) => {
  res.json(bootstrapPayload(db, ROOT));
});

app.get("/api/diagrams/catalog", (_req, res) => {
  res.json({
    uploadTokenRequired: Boolean(UPLOAD_TOKEN),
    iw: IW_SECTION_IDS.map((id) => ({ sectionId: id, file: CANONICAL_IW[id] })),
    pst: PST_SECTION_IDS.map((id) => ({ sectionId: id, file: CANONICAL_PST[id] })),
  });
});

app.get("/api/diagrams/sections/:sectionId/versions", (req, res) => {
  const sectionId = String(req.params.sectionId || "").toLowerCase();
  if (![...IW_SECTION_IDS, ...PST_SECTION_IDS].includes(sectionId)) {
    return res.status(404).json({ error: "Unknown section" });
  }
  const versions = listVersions(db, sectionId).map((v) => ({
    id: v.id,
    label: v.label,
    author: v.author,
    createdAt: v.createdAt,
    isActive: v.id === getActiveVersionId(db, sectionId),
  }));
  res.json({ sectionId, activeVersionId: getActiveVersionId(db, sectionId), versions });
});

app.get("/api/diagrams/versions/:versionId/svg", (req, res) => {
  const version = getVersion(db, req.params.versionId);
  if (!version) return res.status(404).json({ error: "Not found" });
  const annotated = req.query.context !== "raw";
  try {
    const svg = readVersionSvg(ROOT, version, { forAnnotatedHtml: annotated });
    res.type("image/svg+xml").send(svg);
  } catch (e) {
    res.status(500).json({ error: e.message || "Read failed" });
  }
});

app.put("/api/diagrams/sections/:sectionId/active", requireUploadAuth, (req, res) => {
  const sectionId = String(req.params.sectionId || "").toLowerCase();
  const { versionId } = req.body || {};
  if (!versionId) return res.status(400).json({ error: "versionId required" });
  try {
    setActiveVersion(db, sectionId, versionId);
    res.json({ ok: true, sectionId, activeVersionId: versionId });
  } catch (e) {
    res.status(400).json({ error: e.message || "Failed" });
  }
});

app.post("/api/diagrams/sections/:sectionId/versions", requireUploadAuth, (req, res) => {
  const sectionId = String(req.params.sectionId || "").toLowerCase();
  const body = req.body;
  let svgText = "";
  let label = "";
  let author = "";

  if (typeof body === "string") {
    svgText = body;
  } else if (body && typeof body === "object") {
    svgText = body.svg || "";
    label = body.label || "";
    author = body.author || "";
  }
  if (!svgText.includes("<svg")) {
    return res.status(400).json({ error: "Body must include SVG markup" });
  }
  const family = familyForSection(sectionId);
  const detect = family === "pst" ? detectPstSection : detectIwSection;
  const detected = detect(svgText);
  if (detected && detected !== sectionId) {
    return res.status(400).json({ error: `SVG title does not match ${sectionId}` });
  }
  try {
    const version = createVersionFromUpload(db, ROOT, sectionId, svgText, {
      label: label || `Revision ${new Date().toISOString().slice(0, 16).replace("T", " ")}`,
      author,
      setActive: true,
    });
    saveSvgForSection(ROOT, family, sectionId, svgText);
    runDiagramSync();
    res.status(201).json({ ok: true, sectionId, version });
  } catch (e) {
    res.status(400).json({ error: e.message || "Save failed" });
  }
});

function importSvg(svg, { label, author } = {}) {
  let sectionId = detectIwSection(svg) || detectPstSection(svg);
  if (!sectionId) throw new Error("Could not detect CL section from SVG title");
  const family = familyForSection(sectionId);
  const version = createVersionFromUpload(db, ROOT, sectionId, svg, {
    label: label || "Imported",
    author: author || "",
    setActive: true,
  });
  saveSvgForSection(ROOT, family, sectionId, svg);
  runDiagramSync();
  return { family, sectionId, version };
}

app.put("/api/diagrams/:family/:sectionId", requireUploadAuth, (req, res) => {
  const family = req.params.family === "pst" ? "pst" : req.params.family === "iw" ? "iw" : null;
  if (!family) return res.status(400).json({ error: "family must be iw or pst" });
  const sectionId = String(req.params.sectionId || "").toLowerCase();
  const body = typeof req.body === "string" ? req.body : "";
  if (!body.includes("<svg")) {
    return res.status(400).json({ error: "Body must be SVG markup" });
  }
  const detect = family === "pst" ? detectPstSection : detectIwSection;
  const detected = detect(body);
  if (detected && detected !== sectionId) {
    return res.status(400).json({
      error: `SVG title does not match section ${sectionId} (detected ${detected})`,
    });
  }
  try {
    const version = createVersionFromUpload(db, ROOT, sectionId, body, { setActive: true });
    const saved = saveSvgForSection(ROOT, family, sectionId, body);
    runDiagramSync();
    res.json({ ok: true, sectionId, file: saved.name, version });
  } catch (e) {
    res.status(400).json({ error: e.message || "Save failed" });
  }
});

app.post("/api/diagrams/import", requireUploadAuth, (req, res) => {
  const { svg, label, author } = req.body || {};
  if (typeof svg !== "string" || !svg.includes("<svg")) {
    return res.status(400).json({ error: "JSON body.svg must be SVG markup" });
  }
  try {
    const r = importSvg(svg, { label, author });
    res.json({ ok: true, family: r.family, sectionId: r.sectionId, versionId: r.version.id });
  } catch (e) {
    res.status(400).json({ error: e.message || "Save failed" });
  }
});

app.get("/", (_req, res) => {
  res.redirect("/HSKEPP_IW_Control_Logic.html");
});

app.use(express.static(ROOT));

const HOST = process.env.HOST || "0.0.0.0";
app.listen(PORT, HOST, () => {
  const base = HOST === "0.0.0.0" ? "localhost" : HOST;
  console.log(`HSKEPP annotations server: http://${base}:${PORT}/HSKEPP_IW_Control_Logic.html`);
  console.log(`Diagram upload UI: http://${base}:${PORT}/diagram-update.html`);
  console.log(`SQLite database: ${DB_PATH}`);
  console.log("Annotations are scoped by diagram_version_id per SVG revision");
  if (UPLOAD_TOKEN) console.log("Diagram uploads: token required (DIAGRAM_UPLOAD_TOKEN)");
});