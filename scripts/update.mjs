// Downloads CelesTrak's active-satellite catalog and writes the compact
// files the tracker reads: data/catalog.txt and data/meta.json.
// Runs in GitHub Actions (Node 20+, no dependencies).
//
// CelesTrak serves each group at most once every two hours per client and
// answers with a short text message instead of data when nothing changed.
// In that case this script leaves the existing files alone and exits cleanly.

import { writeFile, mkdir } from "node:fs/promises";

const URL = "https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=json";

const pad = (v, d, w) => Number(v).toFixed(d).padStart(w);

// B* drag term in TLE "assumed decimal" form, e.g. " 12990-3"
function bstar(v) {
  v = Number(v) || 0;
  if (!v) return " 00000+0";
  const a = Math.abs(v);
  let e = Math.floor(Math.log10(a)) + 1;
  let m = Math.round((a / 10 ** e) * 1e5);
  if (m >= 100000) { m = 10000; e++; }
  if (Math.abs(e) > 9) return " 00000+0";
  return (v < 0 ? "-" : " ") + String(m).padStart(5, "0") + (e < 0 ? "-" : "+") + Math.abs(e);
}

// First derivative of mean motion, e.g. " .00006892"
function ndot(v) {
  v = Number(v) || 0;
  return (v < 0 ? "-" : " ") + Math.min(Math.abs(v), 0.99999999).toFixed(8).replace(/^0/, "");
}

// One OMM record -> "name|norad|epoch|ndot|bstar|line-2 elements"
function line(o) {
  const t = new Date(/Z|[+-]\d\d:?\d\d$/.test(o.EPOCH) ? o.EPOCH : o.EPOCH + "Z");
  const y = t.getUTCFullYear();
  const doy = (t - Date.UTC(y, 0, 1)) / 864e5 + 1;
  const epoch = String(y % 100).padStart(2, "0") + doy.toFixed(8).padStart(12, "0");
  const l2 =
    pad(o.INCLINATION, 4, 8) + " " +
    pad(o.RA_OF_ASC_NODE, 4, 8) + " " +
    Number(o.ECCENTRICITY).toFixed(7).slice(2) + " " +
    pad(o.ARG_OF_PERICENTER, 4, 8) + " " +
    pad(o.MEAN_ANOMALY, 4, 8) + " " +
    pad(o.MEAN_MOTION, 8, 11);
  const name = String(o.OBJECT_NAME || "").replace(/[|\r\n]/g, "/").trim();
  return [name, o.NORAD_CAT_ID, epoch, ndot(o.MEAN_MOTION_DOT), bstar(o.BSTAR), l2].join("|");
}

// CelesTrak is sometimes busy or drops connections. Try a few times, then
// keep the data already published rather than failing the whole run.
let res, text;
for (let attempt = 1; attempt <= 3; attempt++) {
  try {
    res = await fetch(URL, {
      headers: { "User-Agent": "satellite-tracker (GitHub Actions)" },
      signal: AbortSignal.timeout(90_000),
    });
    text = await res.text();
    if (res.status < 500) break;
  } catch (err) {
    console.log(`Attempt ${attempt} failed: ${err.cause?.code || err.message}`);
    res = null;
  }
  if (attempt < 3) await new Promise((r) => setTimeout(r, 30_000 * attempt));
}
if (!res) {
  console.log("CelesTrak could not be reached; keeping the current catalog.");
  process.exit(0);
}

if (!res.ok || !text.trimStart().startsWith("[")) {
  console.log(`No new data from CelesTrak (HTTP ${res.status}): ${text.slice(0, 200).trim()}`);
  process.exit(0);
}

const records = JSON.parse(text);
if (records.length < 5000) {
  console.error(`Only ${records.length} records — refusing to replace the catalog.`);
  process.exit(1);
}

const lines = records
  .filter((o) => o.NORAD_CAT_ID && o.MEAN_MOTION > 0)
  .sort((a, b) => a.NORAD_CAT_ID - b.NORAD_CAT_ID)
  .map(line);

await mkdir("data", { recursive: true });
await writeFile("data/catalog.txt", lines.join("\n") + "\n");
await writeFile(
  "data/meta.json",
  JSON.stringify(
    {
      updated: new Date().toISOString(),
      count: lines.length,
      source: "CelesTrak GP data, GROUP=active",
      url: URL,
    },
    null,
    2
  ) + "\n"
);
console.log(`Wrote ${lines.length} satellites.`);
