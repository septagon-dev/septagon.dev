// Runs every suite in turn (about 15 minutes) and exits 1 if any test failed. Arguments (--ref, --url) pass through.
// Run: node tests/run.js [--ref <git ref>] [--url <base>]
"use strict";
const { spawnSync } = require("child_process"), path = require("path");

const failed = [];
for (const name of ["fit", "touch", "page", "visual"]) {
  if (name === "visual" && process.argv.includes("--url")) continue;          // the baseline is served locally only
  const r = spawnSync(process.execPath, [path.join(__dirname, `${name}.js`), ...process.argv.slice(2)], { stdio: "inherit" });
  if (r.status !== 0) failed.push(name);
}
console.log(failed.length ? `failed: ${failed.join(", ")}` : "all suites passed");
process.exitCode = failed.length ? 1 : 0;
