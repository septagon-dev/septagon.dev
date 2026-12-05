// Runs every suite in turn (about 15 minutes) and exits 1 if any test failed. Only --ref and --url pass through (a group
// or size name belongs to one suite; run that suite for it).
// Run: node tests/run.js [--ref <git ref>] [--url <base>]
"use strict";
const { spawnSync } = require("child_process"), path = require("path");

const pass = [], argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if ((argv[i] === "--ref" || argv[i] === "--url") && argv[i + 1] && !argv[i + 1].startsWith("--")) pass.push(argv[i], argv[++i]);
  else if (argv[i] === "--ref" || argv[i] === "--url") { console.error(`${argv[i]} needs a value`); process.exit(2); }
  else { console.error(`run.js takes only --ref <git ref> and --url <base>; for "${argv[i]}", run its suite (tests/<suite>.js)`); process.exit(2); }
}
const failed = [];
for (const name of ["fit", "touch", "page", "visual"]) {
  if (name === "visual" && pass.includes("--url")) continue;                  // the baseline is served locally only
  const r = spawnSync(process.execPath, [path.join(__dirname, `${name}.js`), ...pass], { stdio: "inherit" });
  if (r.status !== 0) failed.push(name);
}
console.log(failed.length ? `failed: ${failed.join(", ")}` : "all suites passed");
process.exitCode = failed.length ? 1 : 0;
