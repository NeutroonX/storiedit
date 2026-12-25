/**
 * Makes src/lib/geo/atlas.ts: the land of the Earth as rows of dots, each with its country.
 * Usage: node scripts/atlas.mjs <ne_50m_admin_0_countries.geojson>
 * The outlines are Natural Earth's, which are in the public domain: https://www.naturalearthdata.com
 */
import { readFileSync, writeFileSync } from "node:fs";

/** Degrees between two dots, and the rows between which there is land worth drawing. */
const STEP = 1.05;
const [NORTH, SOUTH] = [83.5, -56];

const { features } = JSON.parse(readFileSync(process.argv[2], "utf8"));
// Land without a code of its own is drawn as part of the country that surrounds or claims it.
const PART_OF = { Somaliland: "SO", "N. Cyprus": "CY", "Siachen Glacier": "IN" };

const lands = features
  .map(({ properties: p, geometry }) => ({
    code: /^[A-Z]{2}$/.test(p.ISO_A2_EH) ? p.ISO_A2_EH : PART_OF[p.NAME],
    own: /^[A-Z]{2}$/.test(p.ISO_A2_EH),
    middle: [p.LABEL_Y, p.LABEL_X],
    shapes: (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates).map((rings) => {
      const [lons, lats] = [0, 1].map((axis) => rings[0].map((point) => point[axis]));
      return { rings, west: Math.min(...lons), east: Math.max(...lons), south: Math.min(...lats), north: Math.max(...lats) };
    }),
  }))
  .filter(({ code }) => code && code !== "AQ");

function within(rings, lon, lat) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [[xi, yi], [xj, yj]] = [ring[i], ring[j]];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}
const codeAt = (lon, lat) =>
  lands.find(({ shapes }) => shapes.some((s) => lon >= s.west && lon <= s.east && lat >= s.south && lat <= s.north && within(s.rings, lon, lat)))?.code ?? ".";

let dots = 0;
const rows = [];
for (let row = 0, lat = NORTH; lat > SOUTH; row++, lat = NORTH - row * STEP) {
  const n = Math.round((360 * Math.cos((lat * Math.PI) / 180)) / STEP);
  let runs = "";
  let [last, length] = ["", 0];
  for (let i = 0; i <= n; i++) {
    const code = i < n ? codeAt(-180 + ((i + (row % 2) / 2) * 360) / n, lat) : "";
    if (code !== "." && code) dots++;
    if (code === last) length++;
    else {
      if (last) runs += last + length;
      [last, length] = [code, 1];
    }
  }
  rows.push(runs);
}

const middles = lands.filter(({ own }) => own).map(({ code, middle: [lat, lon] }) => `${code}${Math.round(lat * 10)},${Math.round(lon * 10)}`).sort();

writeFileSync("src/lib/geo/atlas.ts", `// Made by scripts/atlas.mjs from Natural Earth's public-domain outlines. Do not edit by hand.

/** Degrees between two dots, and the latitude of the first row. */
export const STEP = ${STEP};
export const NORTH = ${NORTH};

/** Rows of dots from north to south. Each run is a country's code, or a point for the sea, and how many dots it goes on for. */
export const ROWS = "${rows.join(" ")}";

/** Where each country's name goes, in tenths of a degree north and east. */
export const MIDDLES = "${middles.join(" ")}";
`);
console.log(`${dots} dots in ${rows.length} rows, ${middles.length} countries`);
