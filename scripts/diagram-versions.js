/**
 * SQLite + filesystem storage for per-section SVG revisions.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const {
  IW_SECTION_IDS,
  PST_SECTION_IDS,
  CANONICAL_IW,
  CANONICAL_PST,
  normalizeSvg,
  renumberIwMarkers,
  renumberPstMarkers,
  uniquifyMarkers,
} = require("./svg-lib");

const VERSIONS_ROOT = "svg-versions";

function familyForSection(sectionId) {
  return PST_SECTION_IDS.includes(sectionId) ? "pst" : "iw";
}

function canonicalName(sectionId) {
  const family = familyForSection(sectionId);
  return family === "pst" ? CANONICAL_PST[sectionId] : CANONICAL_IW[sectionId];
}

function markerSuffixForSection(sectionId) {
  const iw = IW_SECTION_IDS.indexOf(sectionId);
  if (iw >= 0) return `-iw${iw}`;
  const pst = PST_SECTION_IDS.indexOf(sectionId);
  if (pst >= 0) return `-pst${pst}`;
  return "";
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS diagram_versions (
      id TEXT PRIMARY KEY,
      section_id TEXT NOT NULL,
      family TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL DEFAULT '',
      storage_path TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_diagram_versions_section
      ON diagram_versions(section_id, created_at);
    CREATE TABLE IF NOT EXISTS diagram_section_active (
      section_id TEXT PRIMARY KEY,
      version_id TEXT NOT NULL
    );
  `);
  try {
    db.exec(`ALTER TABLE annotations ADD COLUMN diagram_version_id TEXT NOT NULL DEFAULT ''`);
  } catch (_) {
    /* exists */
  }
}

function versionDir(root, sectionId) {
  return path.join(root, VERSIONS_ROOT, sectionId);
}

function writeVersionFile(root, sectionId, versionId, svgInner) {
  const dir = versionDir(root, sectionId);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${versionId}.svg`);
  fs.writeFileSync(file, svgInner, "utf8");
  return path.relative(root, file).replace(/\\/g, "/");
}

function readCanonicalSvg(root, sectionId) {
  const family = familyForSection(sectionId);
  const name = canonicalName(sectionId);
  const fp = path.join(root, "svg", family === "pst" ? "pst" : "iw", name);
  if (!fs.existsSync(fp)) return null;
  return fs.readFileSync(fp, "utf8");
}

function prepareSvgForSection(sectionId, rawSvg, { forAnnotatedHtml } = {}) {
  const family = familyForSection(sectionId);
  const renumber = family === "pst" ? renumberPstMarkers : renumberIwMarkers;
  let svg = normalizeSvg(rawSvg);
  svg = renumber(svg, sectionId);
  if (forAnnotatedHtml) {
    const suf = markerSuffixForSection(sectionId);
    if (suf) svg = uniquifyMarkers(svg, suf);
  }
  return svg;
}

/** If the section has no revision rows yet, store the current canonical SVG as the first revision. */
function ensureBaselineBeforeNewVersion(db, root, sectionId) {
  if (listVersions(db, sectionId).length > 0) return;
  const raw = readCanonicalSvg(root, sectionId);
  if (!raw) return;
  createVersion(db, root, sectionId, raw, {
    label: "Original (baseline)",
    author: "system",
    setActive: true,
  });
}

function createVersion(db, root, sectionId, rawSvg, { label = "", author = "", setActive = true } = {}) {
  const family = familyForSection(sectionId);
  const id = crypto.randomUUID();
  const svgStored = prepareSvgForSection(sectionId, rawSvg, { forAnnotatedHtml: false });
  const rel = writeVersionFile(root, sectionId, id, svgStored);
  db.prepare(
    `INSERT INTO diagram_versions (id, section_id, family, label, author, storage_path)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    sectionId,
    family,
    String(label).slice(0, 200),
    String(author).slice(0, 120),
    rel
  );
  if (setActive) setActiveVersion(db, sectionId, id);
  return getVersion(db, id);
}

function setActiveVersion(db, sectionId, versionId) {
  const row = db.prepare("SELECT id FROM diagram_versions WHERE id = ? AND section_id = ?").get(versionId, sectionId);
  if (!row) throw new Error("Version not found for section");
  db.prepare(
    `INSERT INTO diagram_section_active (section_id, version_id) VALUES (?, ?)
     ON CONFLICT(section_id) DO UPDATE SET version_id = excluded.version_id`
  ).run(sectionId, versionId);
}

function getActiveVersionId(db, sectionId) {
  const a = db.prepare("SELECT version_id FROM diagram_section_active WHERE section_id = ?").get(sectionId);
  return a ? a.version_id : null;
}

function getVersion(db, id) {
  return db
    .prepare(
      `SELECT id, section_id AS sectionId, family, label, author,
              storage_path AS storagePath, created_at AS createdAt
       FROM diagram_versions WHERE id = ?`
    )
    .get(id);
}

function listVersions(db, sectionId) {
  return db
    .prepare(
      `SELECT id, section_id AS sectionId, family, label, author,
              storage_path AS storagePath, created_at AS createdAt
       FROM diagram_versions WHERE section_id = ? ORDER BY created_at ASC`
    )
    .all(sectionId);
}

function readVersionSvg(root, version, { forAnnotatedHtml } = {}) {
  const fp = path.join(root, version.storagePath);
  if (!fs.existsSync(fp)) throw new Error("Version file missing");
  const raw = fs.readFileSync(fp, "utf8");
  return prepareSvgForSection(version.sectionId, raw, { forAnnotatedHtml });
}

function ensureSeeded(db, root) {
  const allSections = [...IW_SECTION_IDS, ...PST_SECTION_IDS];
  for (const sectionId of allSections) {
    const existing = listVersions(db, sectionId);
    if (existing.length) continue;
    const raw = readCanonicalSvg(root, sectionId);
    if (!raw) {
      console.warn(`diagram-versions: no canonical SVG for ${sectionId}, skip seed`);
      continue;
    }
    createVersion(db, root, sectionId, raw, {
      label: "Baseline (from svg folder)",
      author: "system",
      setActive: true,
    });
  }

  const orphan = db
    .prepare(
      `SELECT id, section_id FROM annotations
       WHERE diagram_version_id = '' AND section_id != ''`
    )
    .all();
  for (const row of orphan) {
    const active = getActiveVersionId(db, row.section_id);
    if (active) {
      db.prepare("UPDATE annotations SET diagram_version_id = ? WHERE id = ?").run(active, row.id);
    }
  }

  const blankSection = db
    .prepare(
      `SELECT id, section_id FROM annotations
       WHERE diagram_version_id = ''`
    )
    .all();
  for (const row of blankSection) {
    const sec = row.section_id;
    let active = sec ? getActiveVersionId(db, sec) : null;
    if (!active && sec) {
      const raw = readCanonicalSvg(root, sec);
      if (raw) {
        const v = createVersion(db, root, sec, raw, { label: "Baseline", author: "system" });
        active = v.id;
      }
    }
    if (active) {
      db.prepare("UPDATE annotations SET diagram_version_id = ? WHERE id = ?").run(active, row.id);
    }
  }
}

function bootstrapPayload(db, root) {
  const allSections = [...IW_SECTION_IDS, ...PST_SECTION_IDS];
  const sections = {};
  for (const sectionId of allSections) {
    const versions = listVersions(db, sectionId).map((v) => ({
      id: v.id,
      label: v.label,
      author: v.author,
      createdAt: v.createdAt,
      isActive: v.id === getActiveVersionId(db, sectionId),
    }));
    sections[sectionId] = {
      activeVersionId: getActiveVersionId(db, sectionId),
      versions,
    };
  }
  return { sections, markerSuffix: Object.fromEntries(
    allSections.map((id) => [id, markerSuffixForSection(id)])
  ) };
}

function createVersionFromUpload(db, root, sectionId, rawSvg, options = {}) {
  ensureBaselineBeforeNewVersion(db, root, sectionId);
  return createVersion(db, root, sectionId, rawSvg, options);
}

module.exports = {
  initSchema,
  ensureSeeded,
  ensureBaselineBeforeNewVersion,
  familyForSection,
  createVersion,
  createVersionFromUpload,
  setActiveVersion,
  getActiveVersionId,
  getVersion,
  listVersions,
  readVersionSvg,
  bootstrapPayload,
  markerSuffixForSection,
  prepareSvgForSection,
  IW_SECTION_IDS,
  PST_SECTION_IDS,
};