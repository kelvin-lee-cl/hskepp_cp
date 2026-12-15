# HSKEPP Inlet Works control logic (annotated)

Interactive HTML document for IW + PST control logic with SQLite-backed team annotations.

## Run locally

```bash
npm install
npm start
```

Open **http://localhost:3847/HSKEPP_IW_Control_Logic.html** (do not open the HTML file directly — annotations need the server).

Default port: `3847` (override with `PORT`).

## Docker (NAS or server)

On the NAS, clone or copy this repo (or `git pull` for updates), then from the project folder:

```bash
docker compose up -d --build
```

(`docker-compose` with a hyphen also works on older installs.)

Open **`http://<your-nas-ip>:3847/HSKEPP_IW_Control_Logic.html`** — do **not** open the HTML file from File Station or a `file://` path; diagrams and annotations need the Node server.

Annotations persist in the `hskepp-data` volume (`DB_PATH=/data/annotations.db`).

Change the published port in `docker-compose.yml` if `3847` is already in use.

### NAS troubleshooting

| Symptom | What to check |
|--------|----------------|
| Page does not load / connection refused | Container not running, wrong IP, or port not published. In Container Manager (or `docker compose ps`), confirm the service is **Up**. Test from a PC: `curl http://<nas-ip>:3847/health` — expect `{"ok":true}`. |
| Container exits immediately | View logs: `docker compose logs hskepp`. A common cause after an old image build was missing `scripts/` or SVG files; run **`docker compose up -d --build`** again on the latest repo. |
| Blank diagrams or “offline” annotations | You are not using the server URL (see above), or the browser cache is stale — hard refresh (Ctrl+F5). |
| Port conflict | Another service uses 3847; change `ports` in `docker-compose.yml` (e.g. `"8080:3847"`) and use that host port in the URL. |
| Diagram uploads lost after recreate | Only `/data` is on a volume by default. For production NAS use, add bind mounts for `svg/` and `svg-versions/` if you rely on drag-and-drop updates. |

After `git pull`, always rebuild: `docker compose up -d --build`.

## Annotations

1. Enter **Your name** (required for new marks).
2. Choose **Highlight** or **Box**, or **Browse** to use the page without adding marks.
3. After creating a mark, type in the **Comment** field in the right panel; changes save automatically when the server is connected.

Marks and comments are stored in `annotations.db` (gitignored).

## Diagram SVG files

Canonical diagrams live in:

| Folder | Diagrams |
|--------|----------|
| `svg/iw/` | Inlet Works (CL-OV … CL-06/07) |
| `svg/pst/` | Primary sedimentation (CL-PV … CL-P6) |
| `svg/archived/` | Previous revisions when you replace a file |

After you change files under `svg/iw` or `svg/pst`, refresh the HTML:

```bash
npm run sync:diagrams
```

### Update without git (drag and drop)

1. Run `npm start`.
2. Open **http://localhost:3847/diagram-update.html**.
3. Drop one or more `.svg` files. The server detects the section from the diagram title, archives the old file, runs `sync:diagrams`, and updates the site.

Optional: set `DIAGRAM_UPLOAD_TOKEN` in the environment and enter the same value on the upload page (recommended on a shared NAS).

### SVG revisions and annotations

Each diagram section has an **SVG revisions** panel (top bar: **Show SVG revisions**). Uploading a new SVG creates a new revision; older files are kept under `svg-versions/<section-id>/`.

**Annotations are tied to the revision you are viewing**, not to the SVG file alone. When you select an older revision, you see that revision’s comments; a new upload starts with a blank comment set for that revision. Your browser remembers which revision you are reviewing per section; **Set team default** chooses what new visitors load first.

Parameter tables list **Full name** between **Parameter** and **Default** (no separate description column).

### If diagrams look like an old version

Diagram sources of truth are **`svg/iw/`** and **`svg/pst/`** (plus **`svg-versions/`** for revision history in the database). If the HTML was reverted, run:

```bash
npm run restore:site
```

Then restart `npm start` and hard-refresh the browser (Ctrl+F5).

## Grok Build hosting

- **Origin repo:** [kelvin-lee-code/hskepp-iw-control-logic](https://cursor.com/codebase/kelvin-lee-code/hskepp-iw-control-logic)
- **Live app:** deploy with a Cloud Agent — see [DEPLOY.md](DEPLOY.md)