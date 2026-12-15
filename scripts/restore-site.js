/**
 * Re-bake SVGs from svg/iw + svg/pst and restore annotated-page UI after HTML revert.
 */
const { spawnSync } = require("child_process");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const node = process.execPath;

function run(script) {
  const r = spawnSync(node, [path.join(__dirname, script)], { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status || 1);
}

run("sync-diagrams.js");

const fs = require("fs");
const main = fs.readFileSync(path.join(ROOT, "HSKEPP_IW_Control_Logic.html"), "utf8");
if (main.includes("Show logic source (Mermaid)")) {
  run("replace-mermaid-panels.js");
}
run("patch-main-annotated-ui.js");
run("enhance-parameter-tables.js");
run("sync-param-fullnames-from-svg.js");
console.log("Site restored. Restart npm start and hard-refresh the browser.");