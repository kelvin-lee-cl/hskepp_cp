const path = require("path");
const express = require("express");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const PORT = process.env.PORT || 3847;
const ROOT = __dirname;
const DB_PATH =
  process.env.DB_PATH || path.join(ROOT, "annotations.db");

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
} catch (_) {
  /* column already exists */
}

const app = express();
app.use(express.json({ limit: "256kb" }));

const listStmt = db.prepare(
  "SELECT id, type, x, y, w, h, color, note, section_id AS sectionId, author, created_at AS createdAt FROM annotations ORDER BY created_at ASC"
);
const insertStmt = db.prepare(
  `INSERT INTO annotations (id, type, x, y, w, h, color, note, section_id, author)
   VALUES (@id, @type, @x, @y, @w, @h, @color, @note, @section_id, @author)`
);
const getStmt = db.prepare(
  "SELECT id, type, x, y, w, h, color, note, section_id AS sectionId, author, created_at AS createdAt FROM annotations WHERE id = ?"
);
const deleteStmt = db.prepare("DELETE FROM annotations WHERE id = ?");
const existsStmt = db.prepare("SELECT id FROM annotations WHERE id = ?");

app.get("/api/annotations", (_req, res) => {
  res.json(listStmt.all());
});

app.post("/api/annotations", (req, res) => {
  const { type, x, y, w, h, color, note, sectionId, author } = req.body || {};
  if (type !== "highlight" && type !== "box") {
    return res.status(400).json({ error: "Invalid type" });
  }
  const authorTrim =
    typeof author === "string" ? author.trim().slice(0, 120) : "";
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
  const id = crypto.randomUUID();
  const row = {
    id,
    type,
    x,
    y,
    w,
    h,
    color: typeof color === "string" && color.length ? color : type === "highlight" ? "#fde047" : "#4f46e5",
    note: typeof note === "string" ? note.slice(0, 4000) : "",
    section_id: typeof sectionId === "string" ? sectionId.slice(0, 120) : "",
    author: authorTrim,
  };
  insertStmt.run(row);
  res.status(201).json(getStmt.get(id));
});

app.patch("/api/annotations/:id", (req, res) => {
  const { id } = req.params;
  const { note, color, author } = req.body || {};
  if (!existsStmt.get(id)) return res.status(404).json({ error: "Not found" });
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
  if (!changed) return res.status(400).json({ error: "Nothing to update" });
  res.json(getStmt.get(id));
});

app.delete("/api/annotations/:id", (req, res) => {
  const r = deleteStmt.run(req.params.id);
  if (r.changes === 0) return res.status(404).json({ error: "Not found" });
  res.status(204).end();
});

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/", (_req, res) => {
  res.redirect("/HSKEPP_IW_Control_Logic.html");
});

app.use(express.static(ROOT));

const HOST = process.env.HOST || "0.0.0.0";
app.listen(PORT, HOST, () => {
  const base = HOST === "0.0.0.0" ? "localhost" : HOST;
  console.log(`HSKEPP annotations server: http://${base}:${PORT}/HSKEPP_IW_Control_Logic.html`);
  console.log(`SQLite database: ${DB_PATH}`);
  console.log("API: author required on new marks; PATCH saves comment + author");
});