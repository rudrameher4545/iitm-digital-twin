/**
 * Deterministic Geographic Coordinate Transformation Pipeline
 *
 * WGS84 (EPSG:4326) <-> WGS84 / UTM Zone 44N (EPSG:32644) <-> Three.js Local Metric World
 *
 * Coordinate conventions:
 * - Projected CRS: EPSG:32644 (WGS 84 / UTM zone 44N, central meridian 81°E, metres)
 * - Local origin: Campus boundary centroid anchored at E0 = 417126.3 m, N0 = 1436428.0 m
 * - Scale: 1.000 Three.js world unit = 1.000 metre
 * - Axes (right-handed Y-up): +X = East, +Y = Up, -Z = North (+Z = South)
 */

import proj4 from "proj4";

export const EPSG_WGS84 = "EPSG:4326";
export const EPSG_UTM44N = "EPSG:32644";

// Official PROJ string for EPSG:32644 (WGS 84 / UTM zone 44N)
export const PROJ4_UTM44N = "+proj=utm +zone=44 +datum=WGS84 +units=m +no_defs +type=crs";

proj4.defs(EPSG_UTM44N, PROJ4_UTM44N);

// Exact campus centroid anchor emitted by scripts/build_gis_datasets.py
export const CAMPUS_ORIGIN_UTM = {
  easting: 417126.3,
  northing: 1436428.0,
} as const;

export const CAMPUS_ORIGIN_WGS84 = {
  lon: 80.2358183,
  lat: 12.9924774,
} as const;

const forwardProject = proj4(EPSG_WGS84, EPSG_UTM44N);

export interface UtmPoint {
  easting: number;
  northing: number;
}

export interface LocalPoint {
  x: number; // East (+) / West (-) in metres
  z: number; // South (+) / North (-) in metres
}

export interface GeoPoint {
  lon: number;
  lat: number;
}

/** Convert WGS84 (lon, lat) -> EPSG:32644 (easting, northing) in metres. */
export function wgs84ToUtm44n(lon: number, lat: number): UtmPoint {
  const [easting, northing] = forwardProject.forward([lon, lat]);
  return { easting, northing };
}

/** Convert EPSG:32644 (easting, northing) -> WGS84 (lon, lat). */
export function utm44nToWgs84(easting: number, northing: number): GeoPoint {
  const [lon, lat] = forwardProject.inverse([easting, northing]);
  return { lon, lat };
}

/** Convert WGS84 (lon, lat) -> Three.js local metric coordinates (x = East, z = -North). */
export function wgs84ToLocal(lon: number, lat: number): LocalPoint {
  const { easting, northing } = wgs84ToUtm44n(lon, lat);
  return {
    x: easting - CAMPUS_ORIGIN_UTM.easting,
    z: -(northing - CAMPUS_ORIGIN_UTM.northing),
  };
}

/** Reverse conversion: Three.js world (x, z) -> real WGS84 (lon, lat) and UTM44N coordinates. */
export function localToGeo(x: number, z: number): GeoPoint & UtmPoint {
  const easting = CAMPUS_ORIGIN_UTM.easting + x;
  const northing = CAMPUS_ORIGIN_UTM.northing - z;
  const { lon, lat } = utm44nToWgs84(easting, northing);
  return { lon, lat, easting, northing };
}

/** Exact WGS84 ellipsoidal geodesic distance (Vincenty inverse formula) in metres. */
export function vincentyDistanceM(
  lon1Deg: number,
  lat1Deg: number,
  lon2Deg: number,
  lat2Deg: number
): number {
  const a = 6378137.0;
  const f = 1 / 298.257223563;
  const b = (1 - f) * a;
  const toRad = Math.PI / 180;
  const phi1 = lat1Deg * toRad;
  const phi2 = lat2Deg * toRad;
  const L = (lon2Deg - lon1Deg) * toRad;
  const U1 = Math.atan((1 - f) * Math.tan(phi1));
  const U2 = Math.atan((1 - f) * Math.tan(phi2));
  const sinU1 = Math.sin(U1);
  const cosU1 = Math.cos(U1);
  const sinU2 = Math.sin(U2);
  const cosU2 = Math.cos(U2);

  let lam = L;
  let sinSigma = 0;
  let cosSigma = 0;
  let sigma = 0;
  let cos2Alpha = 0;
  let cos2SigmaM = 0;

  for (let i = 0; i < 100; i++) {
    const sinL = Math.sin(lam);
    const cosL = Math.cos(lam);
    sinSigma = Math.hypot(
      cosU2 * sinL,
      cosU1 * sinU2 - sinU1 * cosU2 * cosL
    );
    if (sinSigma === 0) return 0;
    cosSigma = sinU1 * sinU2 + cosU1 * cosU2 * cosL;
    sigma = Math.atan2(sinSigma, cosSigma);
    const sinAlpha = (cosU1 * cosU2 * sinL) / sinSigma;
    cos2Alpha = 1 - sinAlpha * sinAlpha;
    cos2SigmaM = cos2Alpha !== 0 ? cosSigma - (2 * sinU1 * sinU2) / cos2Alpha : 0;
    const C = (f / 16) * cos2Alpha * (4 + f * (4 - 3 * cos2Alpha));
    const prev = lam;
    lam =
      L +
      (1 - C) *
        f *
        sinAlpha *
        (sigma +
          C *
            sinSigma *
            (cos2SigmaM + C * cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM)));
    if (Math.abs(lam - prev) < 1e-12) break;
  }

  const u2 = (cos2Alpha * (a * a - b * b)) / (b * b);
  const A = 1 + (u2 / 16384) * (4096 + u2 * (-768 + u2 * (320 - 175 * u2)));
  const B = (u2 / 1024) * (256 + u2 * (-128 + u2 * (74 - 47 * u2)));
  const dSigma =
    B *
    sinSigma *
    (cos2SigmaM +
      (B / 4) *
        (cosSigma * (-1 + 2 * cos2SigmaM * cos2SigmaM) -
          (B / 6) *
            cos2SigmaM *
            (-3 + 4 * sinSigma * sinSigma) *
            (-3 + 4 * cos2SigmaM * cos2SigmaM)));

  return b * A * (sigma - dSigma);
}

/** Format decimal degrees into readable N/E coordinate string. */
export function formatLatLon(lat: number, lon: number, decimals = 5): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(decimals)}°${ns}, ${Math.abs(lon).toFixed(decimals)}°${ew}`;
}
