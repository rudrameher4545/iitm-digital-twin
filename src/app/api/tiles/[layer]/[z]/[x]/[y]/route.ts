import { NextRequest, NextResponse } from "next/server";

/**
 * Strictly allowlisted same-origin proxy for freely licensed open basemap tiles:
 * - carto_map: OpenStreetMap Standard Map Tiles (© OpenStreetMap contributors, ODbL 1.0)
 * - sentinel2: EOX Sentinel-2 Cloudless 2021 (CC BY 4.0, Copernicus Sentinel data)
 *
 * Strictly restricted to zoom 13–16 around Chennai / IIT Madras with 24h edge caching.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ layer: string; z: string; x: string; y: string }> }
) {
  const { layer, z: zStr, x: xStr, y: yStr } = await context.params;
  const z = Number.parseInt(zStr, 10);
  const x = Number.parseInt(xStr, 10);
  const y = Number.parseInt(yStr, 10);

  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y) || z < 13 || z > 16) {
    return NextResponse.json({ error: "Invalid tile coordinates" }, { status: 400 });
  }

  let upstreamUrl: string;
  let contentType: string;

  if (layer === "carto_map") {
    upstreamUrl = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
    contentType = "image/png";
  } else if (layer === "sentinel2") {
    upstreamUrl = `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2021_3857/default/g/${z}/${y}/${x}.jpg`;
    contentType = "image/jpeg";
  } else {
    return NextResponse.json({ error: "Unsupported tile layer" }, { status: 400 });
  }

  try {
    const res = await fetch(upstreamUrl, {
      headers: {
        "User-Agent": "IITM-DigitalTwin-Research/1.0 (+https://www.openstreetmap.org)",
      },
      next: { revalidate: 86400 },
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Upstream HTTP ${res.status}` }, { status: 502 });
    }
    const buf = await res.arrayBuffer();
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "Tile upstream unavailable" }, { status: 502 });
  }
}
