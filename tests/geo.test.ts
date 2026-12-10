import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CAMPUS_ORIGIN_UTM,
  localToGeo,
  vincentyDistanceM,
  wgs84ToLocal,
  wgs84ToUtm44n,
} from "../src/lib/geo/projection";
import { computeCampusRoute } from "../src/lib/geo/routing";
import type { CatalogDataset, RoutingGraphData } from "../src/lib/geo/types";

const DATA_DIR = path.resolve(process.cwd(), "data");

test("WGS84 <-> EPSG:32644 <-> Three.js local round-trip error is < 1 mm", () => {
  const samplePoints: [number, number][] = [
    [80.233715, 12.991536], // Gajendra Circle
    [80.242595, 13.0064], // Main Gate
    [80.223365, 12.988378], // Velachery Gate
    [80.238788, 12.984345], // Taramani Gate
  ];

  for (const [lon, lat] of samplePoints) {
    const local = wgs84ToLocal(lon, lat);
    const back = localToGeo(local.x, local.z);
    const errM = vincentyDistanceM(lon, lat, back.lon, back.lat);
    assert.ok(
      errM < 0.001,
      `Expected round-trip error < 1 mm at (${lat}, ${lon}), got ${errM} m`
    );
  }
});

test("TypeScript proj4 EPSG:32644 matches Python GIS dataset coordinates within 0.05 m", () => {
  const catalog: CatalogDataset = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "building-catalog.json"), "utf8")
  );
  assert.equal(catalog.local_origin_utm.easting, CAMPUS_ORIGIN_UTM.easting);
  assert.equal(catalog.local_origin_utm.northing, CAMPUS_ORIGIN_UTM.northing);

  for (const item of catalog.items.slice(0, 40)) {
    const utm = wgs84ToUtm44n(item.lon, item.lat);
    const d = Math.hypot(utm.easting - item.utm_easting, utm.northing - item.utm_northing);
    assert.ok(d < 0.05, `UTM mismatch for ${item.name}: ${d} m`);
  }
});

test("North/East orientation & real-world distances match WGS84 ellipsoidal geodesics (< 0.05%)", () => {
  const catalog: CatalogDataset = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "building-catalog.json"), "utf8")
  );
  const byName = new Map(catalog.items.map((i) => [i.name, i]));

  const mainGate = byName.get("Main Gate (IIT Madras)")!;
  const gc = byName.get("Gajendra Circle")!;
  const velachery = byName.get("Velachery Gate")!;
  const taramani = byName.get("Taramani Gate")!;
  const admin = byName.get("Administrative Block")!;
  const library = byName.get("Central Library")!;
  const ganga = byName.get("Ganga Hostel")!;
  const himalaya = byName.get("Himalaya Mess (Mega Mess II)")!;

  assert.ok(mainGate && gc && velachery && taramani && admin && library && ganga && himalaya);

  // Cardinal orientation checks (+X = East, -Z = North)
  assert.ok(mainGate.local_z < gc.local_z, "Main Gate must be NORTH (-Z) of Gajendra Circle");
  assert.ok(mainGate.local_x > gc.local_x, "Main Gate must be EAST (+X) of Gajendra Circle");
  assert.ok(velachery.local_x < gc.local_x, "Velachery Gate must be WEST (-X) of Gajendra Circle");
  assert.ok(taramani.local_z > gc.local_z, "Taramani Gate must be SOUTH (+Z) of Gajendra Circle");
  assert.ok(library.local_x > admin.local_x, "Central Library must be EAST (+X) of Admin Block");

  const pairs = [
    [mainGate, gc],
    [gc, admin],
    [gc, library],
    [gc, velachery],
    [gc, taramani],
    [admin, ganga],
    [library, himalaya],
    [mainGate, taramani],
  ];

  for (const [a, b] of pairs) {
    const dGeo = vincentyDistanceM(a.lon, a.lat, b.lon, b.lat);
    const d3D = Math.hypot(a.local_x - b.local_x, a.local_z - b.local_z);
    const errPct = (Math.abs(dGeo - d3D) / dGeo) * 100;
    assert.ok(
      errPct < 0.05,
      `Distance scale error between ${a.name} and ${b.name} too high: ${errPct.toFixed(4)}%`
    );
  }
});

test("A* campus router finds valid mapped-path routes across key IITM landmarks", () => {
  const catalog: CatalogDataset = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "building-catalog.json"), "utf8")
  );
  const graph: RoutingGraphData = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, "routing-graph.json"), "utf8")
  );
  const byName = new Map(catalog.items.map((i) => [i.name, i]));

  const routePairs: [string, string][] = [
    ["Main Gate (IIT Madras)", "Gajendra Circle"],
    ["Central Library", "Himalaya Mess (Mega Mess II)"],
    ["Administrative Block", "Ganga Hostel"],
    ["Velachery Gate", "Taramani Gate"],
    ["Department of Computer Science and Engineering", "Open Air Theatre (OAT)"],
  ];

  for (const [aName, bName] of routePairs) {
    const a = byName.get(aName)!;
    const b = byName.get(bName)!;
    assert.ok(a && b, `Missing catalog entry for ${aName} or ${bName}`);
    const route = computeCampusRoute(graph, a, b);
    assert.ok(route, `Failed to route between ${aName} and ${bName}`);
    assert.ok(route.pathPoints.length >= 2);
    const straight = Math.hypot(a.local_x - b.local_x, a.local_z - b.local_z);
    // Network route distance should be realistic relative to straight-line distance (allowing snap offsets)
    assert.ok(
      route.totalDistanceM >= straight * 0.85,
      `Mapped route (${route.totalDistanceM}m) unexpectedly shorter than straight line (${straight.toFixed(0)}m)`
    );
    assert.ok(route.disclaimer.toLowerCase().includes("not accessibility-certified"));
  }
});

test("All required deliverable GeoJSON and JSON files exist and contain verified features", () => {
  const requiredFiles = [
    "campus-boundary.geojson",
    "buildings.geojson",
    "roads.geojson",
    "landmarks.geojson",
    "vegetation.geojson",
    "water.geojson",
    "building-catalog.json",
  ];

  for (const fname of requiredFiles) {
    const fp = path.join(DATA_DIR, fname);
    assert.ok(fs.existsSync(fp), `Missing required dataset file: ${fname}`);
    const parsed = JSON.parse(fs.readFileSync(fp, "utf8"));
    if (fname.endsWith(".geojson")) {
      assert.equal(parsed.type, "FeatureCollection");
      assert.ok(Array.isArray(parsed.features) && parsed.features.length > 0);
    } else {
      assert.ok(Array.isArray(parsed.items) && parsed.items.length > 100);
    }
  }
});
