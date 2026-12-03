const { spawnSync } = require("node:child_process");
const result = spawnSync("npm", ["audit", "--json"], { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
let report;
try { report = JSON.parse(result.stdout || "{}"); }
catch { console.error("NPM_AUDIT_REPORT_UNAVAILABLE", (result.stderr || result.stdout || "").slice(0, 1500)); process.exit(1); }
const counts = report.metadata?.vulnerabilities || {};
console.log("NPM_AUDIT_SUMMARY " + JSON.stringify(counts));
if ((counts.high || 0) > 0 || (counts.critical || 0) > 0) {
  console.error("NPM_AUDIT_BLOCKED: high or critical vulnerabilities must be resolved before startup.");
  process.exit(1);
}
