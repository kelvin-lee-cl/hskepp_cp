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

```bash
docker compose up -d --build
```

Open `http://<your-nas-ip>:3847/HSKEPP_IW_Control_Logic.html`. Annotations persist in the `hskepp-data` volume (`DB_PATH=/data/annotations.db`).

Change the published port in `docker-compose.yml` if `3847` is already in use.

## Annotations

1. Enter **Your name** (required for new marks).
2. Choose **Highlight** or **Box**, or **Browse** to use the page without adding marks.
3. After creating a mark, type in the **Comment** field in the right panel; changes save automatically when the server is connected.

Marks and comments are stored in `annotations.db` (gitignored).

## Grok Build hosting

- **Origin repo:** [kelvin-lee-code/hskepp-iw-control-logic](https://cursor.com/codebase/kelvin-lee-code/hskepp-iw-control-logic)
- **Live app:** deploy with a Cloud Agent — see [DEPLOY.md](DEPLOY.md)