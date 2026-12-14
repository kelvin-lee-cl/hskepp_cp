# Deploy on Grok Build (Origin + Live App)

## 1. Code repository (Origin)

Repo: **kelvin-lee-code/hskepp-iw-control-logic**  
https://cursor.com/codebase/kelvin-lee-code/hskepp-iw-control-logic

Push latest code (from WSL or macOS/Linux — recommended on Windows):

```bash
origin auth login
cd /path/to/261214_IW_Control_logic
git push -u origin main
```

## 2. Live website (Grok Build Apps)

Use a **Cloud Agent** (not the local IDE agent only):

1. Open **Cloud Agent** in Grok Build.
2. Connect or select repository **kelvin-lee-code/hskepp-iw-control-logic** (or paste this folder after push).
3. Prompt:

   > Deploy this repository as a Grok Build app. It is a Node.js Express server (`npm start` → `server.js`) that serves `HSKEPP_IW_Control_Logic.html` and a SQLite annotations API at `/api/annotations`. Use the platform `PORT`, bind `0.0.0.0`, health check at `/health`. Keep SQLite for annotations storage on the app volume, or migrate to Postgres if required. Default entry should redirect `/` to the main HTML document.

4. When the agent shows the **preview tray**, click **Publish**, choose a URL, and complete security checks.

## 3. Verify after publish

- `/health` returns `{"ok":true}`
- Main document loads at `/HSKEPP_IW_Control_Logic.html`
- Annotation panel footer shows **Connected** (same origin as the API)