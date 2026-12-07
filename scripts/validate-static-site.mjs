import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync("index.html", "utf8");
const ids = new Set([...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]));
const anchors = [...html.matchAll(/\bhref=["']#([^"']+)["']/g)].map(match => match[1]);
const missing = [...new Set(anchors.filter(anchor => !ids.has(anchor)))];

if (missing.length) {
  throw new Error("Broken in-page links: " + missing.join(", "));
}
for (const requiredId of ["live"]) {
  if (!ids.has(requiredId)) throw new Error("Required THOCI section is missing: #" + requiredId);
}
for (const requiredText of ["24/7 Live TV Channel", "Heirs Online Church"]) {
  if (!html.includes(requiredText)) throw new Error("Required THOCI content is missing: " + requiredText);
}

const onlineChurch = fs.readFileSync("online-church.html", "utf8");
if (!onlineChurch.includes("Heirs Online Church")) throw new Error("Required Heirs Online Church page is missing its title.");

const browserScripts = [
  "data-saver.js",
  "global-data-saver.js",
  "heirs-online-church.js",
  "international-platform.js",
  "media-library.js",
  "newsletter-slides.js",
  "radio-station.js",
  "service-worker.js",
  "tv-scheduler.js",
];
for (const file of browserScripts) {
  const source = fs.readFileSync(file, "utf8");
  new vm.Script(source, { filename: file });
}
for (const [index, match] of [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].entries()) {
  const openingTag = match[0].slice(0, match[0].indexOf(">"));
  if (!openingTag.toLowerCase().includes("src=") && match[1].trim()) new vm.Script(match[1], { filename: "index.html:inline-script-" + index });
}
console.log("THOCI static validation passed: navigation anchors, 24/7 TV/Online Church sections, and browser scripts.");
