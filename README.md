# Live Satellite Tracker

A 3D globe showing every active satellite CelesTrak tracks (about 16,700 as of December 2026), with positions computed live in your browser.

- Drag to rotate, scroll to zoom, click any dot for its altitude, speed, position, period, inclination, perigee and apogee.
- The selected satellite's orbit and ground track are drawn on the globe, with day and night shading.
- Time can run at real time, 60× or 600×.
- Search the catalog and filter by orbit: low (LEO), medium (MEO), geostationary (GEO) and highly elliptical (HEO).

## How it stays up to date

Positions come from orbital elements run through the SGP4 model ([satellite.js](https://github.com/shashwatak/satellite-js)) in the viewer's browser, so every dot moves in real time.

Orbital elements go stale: low-orbit predictions drift by a few kilometres a day. A GitHub Actions workflow (`.github/workflows/update.yml`) therefore runs every six hours:

1. `scripts/update.mjs` downloads CelesTrak's active-satellite list in JSON form. JSON includes the newest objects, whose 6-digit catalog numbers the old TLE format can't hold.
2. It writes a compact copy to `data/catalog.txt`, plus `data/meta.json`, and commits them if anything changed.
3. The site is republished to GitHub Pages.

An open page checks for new data every 30 minutes.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The whole tracker (HTML, CSS, JavaScript) |
| `data/catalog.txt` | Full catalog, written by the workflow |
| `data/meta.json` | When the catalog was last updated, and how many satellites |
| `data/sample.txt` | 296-satellite sample, used until the first catalog is published |
| `data/land.json` | Simplified world coastlines ([Natural Earth](https://www.naturalearthdata.com/) via world-atlas) |
| `scripts/update.mjs` | Downloads and converts the CelesTrak data (Node 20+, no dependencies) |
| `.github/workflows/update.yml` | Scheduled update and Pages deployment |

## Setting it up on your own GitHub account

1. Create a public repository and push these files to the `main` branch.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Open the **Actions** tab, choose **Update satellite data and publish**, and click **Run workflow**.
4. The site appears at `https://<your-username>.github.io/<repository-name>/`.

GitHub pauses scheduled workflows in repositories with no activity for 60 days. If updates stop, re-enable the workflow from the Actions tab.

## Data and credits

- Orbital data: [CelesTrak](https://celestrak.org/) GP element sets, which derive from US Space Force tracking data. The workflow downloads one list every six hours, within [CelesTrak's usage policy](https://celestrak.org/NORAD/documentation/gp-data-formats.php).
- Orbit propagation: satellite.js. Map projection: [d3](https://d3js.org/).
- The `data/sample.txt` sample comes from the [SatNOGS DB](https://db.satnogs.org/) TLE feed.
