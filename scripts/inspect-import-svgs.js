const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const files = fs.readdirSync(ROOT).filter((f) => /\(1\)\.svg$/i.test(f));
for (const f of files.sort()) {
  const t = fs.readFileSync(path.join(ROOT, f), "utf8");
  const m = t.match(/font-weight="700" fill="#0F172A">([^<]+)/);
  console.log(f, "=>", m ? m[1].replace(/\s+/g, " ").trim().slice(0, 55) : "?");
}