import * as THREE from "three";
import earcut from "earcut";
import { wgs84ToLocal } from "../geo/projection";
import type {
  BuildingFeature,
  RenderMode,
  RoadFeature,
  SurroundingsFeature,
  VerificationCategory,
} from "../geo/types";

/** Convert a GeoJSON polygon (rings of [lon, lat]) to local [x, z] metric rings. */
export function geoPolygonToLocalRings(coords: number[][][]): [number, number][][] {
  return coords.map((ring) =>
    ring.map(([lon, lat]) => {
      const p = wgs84ToLocal(lon, lat);
      return [p.x, p.z] as [number, number];
    })
  );
}

/** Triangulate a 2D polygon with optional holes into a horizontal THREE.BufferGeometry at elevation y. */
export function buildFlatPolygonGeometry(
  localRings: [number, number][][],
  y: number
): THREE.BufferGeometry | null {
  if (!localRings.length || localRings[0].length < 3) return null;

  const flat: number[] = [];
  const holeIndices: number[] = [];

  for (let r = 0; r < localRings.length; r++) {
    const ring = localRings[r];
    const len =
      ring.length > 1 &&
      ring[0][0] === ring[ring.length - 1][0] &&
      ring[0][1] === ring[ring.length - 1][1]
        ? ring.length - 1
        : ring.length;
    if (len < 3) continue;
    if (r > 0) holeIndices.push(flat.length / 2);
    for (let i = 0; i < len; i++) {
      flat.push(ring[i][0], ring[i][1]);
    }
  }

  if (flat.length < 6) return null;
  const indices = earcut(flat, holeIndices.length ? holeIndices : undefined, 2);
  if (!indices.length) return null;

  const vertCount = flat.length / 2;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let i = 0; i < vertCount; i++) {
    const x = flat[i * 2];
    const z = flat[i * 2 + 1];
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    normals[i * 3] = 0;
    normals[i * 3 + 1] = 1;
    normals[i * 3 + 2] = 0;
    uvs[i * 2] = x * 0.025;
    uvs[i * 2 + 1] = z * 0.025;
  }

  const fixedIndices = new Uint32Array(indices.length);
  for (let i = 0; i < indices.length; i += 3) {
    const ia = indices[i];
    const ib = indices[i + 1];
    const ic = indices[i + 2];
    const ax = flat[ia * 2], az = flat[ia * 2 + 1];
    const bx = flat[ib * 2], bz = flat[ib * 2 + 1];
    const cx = flat[ic * 2], cz = flat[ic * 2 + 1];
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if (ny >= 0) {
      fixedIndices[i] = ia;
      fixedIndices[i + 1] = ib;
      fixedIndices[i + 2] = ic;
    } else {
      fixedIndices[i] = ia;
      fixedIndices[i + 1] = ic;
      fixedIndices[i + 2] = ib;
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geom.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geom.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(new THREE.BufferAttribute(fixedIndices, 1));
  return geom;
}

/** Merge multiple BufferGeometries (positions, normals, optional uvs, optional colors). */
export function mergeGeometriesFast(geoms: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  const valid = geoms.filter((g) => g && g.attributes.position && g.attributes.position.count > 0);
  if (!valid.length) return null;

  const hasColor = valid.every((g) => Boolean(g.attributes.color));
  const hasUv = valid.every((g) => Boolean(g.attributes.uv));

  let totalVerts = 0;
  const nonIndexedList = valid.map((g) => {
    const ni = g.index ? g.toNonIndexed() : g;
    totalVerts += ni.attributes.position.count;
    return ni;
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = hasUv ? new Float32Array(totalVerts * 2) : null;
  const colors = hasColor ? new Float32Array(totalVerts * 3) : null;

  let offset = 0;
  for (const g of nonIndexedList) {
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    const count = pos.count;
    positions.set(pos.array as Float32Array, offset * 3);
    if (norm) normals.set(norm.array as Float32Array, offset * 3);
    if (uvs && g.attributes.uv) {
      uvs.set((g.attributes.uv as THREE.BufferAttribute).array as Float32Array, offset * 2);
    }
    if (colors && g.attributes.color) {
      colors.set((g.attributes.color as THREE.BufferAttribute).array as Float32Array, offset * 3);
    }
    offset += count;
    if (g !== valid[0]) g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  if (uvs) merged.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  if (colors) merged.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

export const CONFIDENCE_COLORS: Record<VerificationCategory, { wall: string; roof: string }> = {
  verified_architectural: { wall: "#24875e", roof: "#1c6b4a" },
  verified_geographic: { wall: "#3474b8", roof: "#265991" },
  estimated_geometry: { wall: "#cc862e", roof: "#a86b20" },
  unmapped: { wall: "#b83b3b", roof: "#942b2b" },
};

export type FacadeFamily = "academic" | "hostel" | "mandakini" | "contemporary";

interface WallBucket {
  pos: number[];
  norm: number[];
  uv: number[];
  col: number[];
  faceToBuildingId: string[];
}

export interface BatchedBuildingsResult {
  academicWalls: THREE.BufferGeometry;
  hostelWalls: THREE.BufferGeometry;
  mandakiniWalls: THREE.BufferGeometry;
  contemporaryWalls: THREE.BufferGeometry;
  roofsGeometry: THREE.BufferGeometry;
  parapetGeometry: THREE.BufferGeometry;
  plinthGeometry: THREE.BufferGeometry;
  architecturalTrimGeometry: THREE.BufferGeometry;
  academicFaceMap: string[];
  hostelFaceMap: string[];
  mandakiniFaceMap: string[];
  contemporaryFaceMap: string[];
  roofFaceToBuildingId: string[];
}

function classifyFacadeFamily(p: BuildingFeature["properties"]): FacadeFamily {
  if (p.osm_id === "relation/19968587") {
    return "mandakini";
  }
  if (
    p.architectural_style === "iitm_contemporary_academic" ||
    p.category === "library" ||
    p.osm_id === "relation/19970186" ||
    p.osm_id === "way/30038509" ||
    p.osm_id === "way/27768531"
  ) {
    return "contemporary";
  }
  if (
    p.category === "hostel" ||
    p.category === "residential" ||
    p.architectural_style === "iitm_courtyard_hostel" ||
    p.architectural_style === "iitm_tower_hostel"
  ) {
    return "hostel";
  }
  return "academic";
}

function makeBucketGeometry(b: WallBucket): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(b.norm, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(b.col, 3));
  g.computeBoundingSphere();
  return g;
}

/**
 * Extrude all campus buildings (including multi-courtyard holes!) into 3 architectural
 * PBR facade families + weathered concrete terrace roofs + raised parapet ledges +
 * grounded stone contact plinths, with O(1) raycast faceIndex -> buildingId picking.
 */
export function buildBatchedCampusBuildings(
  features: BuildingFeature[],
  renderMode: RenderMode,
  skipIds?: Set<string>
): BatchedBuildingsResult {
  const buckets: Record<FacadeFamily, WallBucket> = {
    academic: { pos: [], norm: [], uv: [], col: [], faceToBuildingId: [] },
    hostel: { pos: [], norm: [], uv: [], col: [], faceToBuildingId: [] },
    mandakini: { pos: [], norm: [], uv: [], col: [], faceToBuildingId: [] },
    contemporary: { pos: [], norm: [], uv: [], col: [], faceToBuildingId: [] },
  };

  const roofPos: number[] = [];
  const roofNorm: number[] = [];
  const roofUv: number[] = [];
  const roofCol: number[] = [];
  const roofFaceToBuildingId: string[] = [];

  const paraPos: number[] = [];
  const paraNorm: number[] = [];
  const paraCol: number[] = [];

  const plinthPos: number[] = [];
  const plinthNorm: number[] = [];
  const plinthCol: number[] = [];

  // Physical 3D architectural floor slab sunshades (chajjas) & vertical structural pilasters!
  const trimPos: number[] = [];
  const trimNorm: number[] = [];
  const trimCol: number[] = [];

  const pushBoxFaces = (
    ax: number, az: number, bx: number, bz: number,
    nx: number, nz: number,
    y0: number, y1: number, depth: number,
    rCol: number, gCol: number, bCol: number
  ) => {
    const ox = nx * depth;
    const oz = nz * depth;
    const a0x = ax, a0z = az, a1x = ax + ox, a1z = az + oz;
    const b0x = bx, b0z = bz, b1x = bx + ox, b1z = bz + oz;
    // Front face
    trimPos.push(
      a1x, y0, a1z, a1x, y1, a1z, b1x, y0, b1z,
      b1x, y0, b1z, a1x, y1, a1z, b1x, y1, b1z
    );
    for (let k = 0; k < 6; k++) {
      trimNorm.push(nx, 0, nz);
      trimCol.push(rCol, gCol, bCol);
    }
    // Top face (sunlit overhang top)
    trimPos.push(
      a1x, y1, a1z, a0x, y1, a0z, b1x, y1, b1z,
      b1x, y1, b1z, a0x, y1, a0z, b0x, y1, b0z
    );
    for (let k = 0; k < 6; k++) {
      trimNorm.push(0, 1, 0);
      trimCol.push(Math.min(1, rCol * 1.08), Math.min(1, gCol * 1.08), Math.min(1, bCol * 1.08));
    }
    // Underside soffit (shaded bottom of chajja)
    trimPos.push(
      a0x, y0, a0z, a1x, y0, a1z, b0x, y0, b0z,
      b0x, y0, b0z, a1x, y0, a1z, b1x, y0, b1z
    );
    for (let k = 0; k < 6; k++) {
      trimNorm.push(0, -1, 0);
      trimCol.push(rCol * 0.72, gCol * 0.72, bCol * 0.72);
    }
  };

  const cWall = new THREE.Color();
  const cRoof = new THREE.Color();
  const cAccent = new THREE.Color();
  const cPlinth = new THREE.Color("#6e685f");
  const cLedge = new THREE.Color();

  for (const feat of features) {
    const p = feat.properties;
    if (skipIds && skipIds.has(p.id)) continue;
    if (
      p.architectural_style === "iitm_amphitheatre" ||
      p.architectural_style === "iitm_swimming_pool" ||
      (p.category === "utility" && p.height_m >= 15)
    ) {
      continue;
    }

    const localRings = geoPolygonToLocalRings(feat.geometry.coordinates);
    if (!localRings.length || localRings[0].length < 4) continue;

    const h =
      renderMode === "footprints"
        ? Math.max(2.4, p.height_m * 0.35)
        : Math.max(3.2, p.height_m);
    const levels = Math.max(1, p.levels || Math.round(h / 3.6));
    const family = renderMode === "realistic" ? classifyFacadeFamily(p) : "academic";
    const bucket = buckets[family];

    if (renderMode === "confidence") {
      const cc = CONFIDENCE_COLORS[p.verification_category] || CONFIDENCE_COLORS.estimated_geometry;
      cWall.set(cc.wall);
      cRoof.set(cc.roof);
      cAccent.set(cc.roof);
    } else if (renderMode === "footprints") {
      cWall.set("#ebe6dc");
      cRoof.set("#dfd9cd");
      cAccent.set("#781f19");
    } else {
      if (family === "mandakini") {
        // Let Mandakini's cool pale ice-blue PBR texture shine at true photographic tone
        cWall.set("#f2f6f8");
        cRoof.set("#b9c0c4");
        cAccent.set("#e2a73b"); // Iconic Mandakini ochre-yellow roof fascia trim
      } else if (p.category === "hostel") {
        // Real IITM courtyard hostels are bright sunlit off-white / crisp warm ivory (Jamuna/Brahmaputra/East photos)
        cWall.set(p.roof_shape === "pavilion_towers" ? "#f4f3ef" : "#f0ece4");
        cRoof.set(p.roof_color || "#aba49a");
        // Subtle authentic rooftop parapet trim per hostel family
        cAccent.set(
          p.osm_id === "relation/19968652" || p.osm_id === "relation/19968589"
            ? "#2d6448" // Godavari & Brahmaputra forest-green trim
            : p.osm_id === "relation/19969863"
            ? "#9a4230" // Sabarmati terracotta-brick trim
            : p.roof_shape === "pavilion_towers"
            ? "#d9d6cf" // Mahanadi/Pampa/Tamiraparani/Sindhu crisp light concrete coping
            : "#d6cfc3" // Classic cream-white parapet cornice
        );
      } else {
        cWall.set(p.facade_color || "#dfd5c5");
        cRoof.set(p.roof_color || "#a8a096");
        cAccent.set(p.accent_color || "#8e3a2e");
      }
    }

    // 1. Extrude walls for outer ring AND all inner courtyard rings
    const plinthH = renderMode === "realistic" ? Math.min(0.9, h * 0.14) : 0;
    for (let r = 0; r < localRings.length; r++) {
      const ring = localRings[r];
      let area2 = 0;
      for (let i = 0; i < ring.length - 1; i++) {
        area2 += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
      }
      const isCW = area2 > 0;
      const flip = (r === 0 && !isCW) || (r > 0 && isCW);

      let uAccum = 0;
      const tileW = family === "hostel" ? 7.2 : family === "mandakini" ? 8.2 : 6.0;
      for (let i = 0; i < ring.length - 1; i++) {
        const a = flip ? ring[i + 1] : ring[i];
        const b = flip ? ring[i] : ring[i + 1];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const segLen = Math.hypot(dx, dz);
        if (segLen < 0.05) continue;

        const nx = dz / segLen;
        const nz = -dx / segLen;

        // Subtle directional ambient shading + ground-contact AO darkening at bottom vertices
        const orientShade = 0.93 + 0.07 * (nx * 0.55 - nz * 0.45);
        const topR = Math.min(1, cWall.r * orientShade);
        const topG = Math.min(1, cWall.g * orientShade);
        const topB = Math.min(1, cWall.b * orientShade);
        const botFactor = renderMode === "realistic" ? 0.84 : 0.95;
        const botR = topR * botFactor;
        const botG = topG * botFactor;
        const botB = topB * botFactor;

        const u0 = uAccum / tileW;
        const u1 = (uAccum + segLen) / tileW;
        uAccum += segLen;
        const vTop = levels;

        bucket.pos.push(
          a[0], 0, a[1],
          a[0], h, a[1],
          b[0], 0, b[1],
          b[0], 0, b[1],
          a[0], h, a[1],
          b[0], h, b[1]
        );
        for (let k = 0; k < 6; k++) bucket.norm.push(nx, 0, nz);
        bucket.col.push(
          botR, botG, botB,
          topR, topG, topB,
          botR, botG, botB,
          botR, botG, botB,
          topR, topG, topB,
          topR, topG, topB
        );
        bucket.uv.push(u0, 0, u0, vTop, u1, 0, u1, 0, u0, vTop, u1, vTop);
        bucket.faceToBuildingId.push(p.id, p.id);

        // Ground-contact concrete plinth & foundation base (eliminates floating-box look)
        if (plinthH > 0.2 && r === 0) {
          const px = nx * 0.24;
          const pz = nz * 0.24;
          plinthPos.push(
            a[0] + px, 0, a[1] + pz,
            a[0] + px, plinthH, a[1] + pz,
            b[0] + px, 0, b[1] + pz,
            b[0] + px, 0, b[1] + pz,
            a[0] + px, plinthH, a[1] + pz,
            b[0] + px, plinthH, b[1] + pz
          );
          for (let k = 0; k < 6; k++) {
            plinthNorm.push(nx, 0, nz);
            plinthCol.push(cPlinth.r, cPlinth.g, cPlinth.b);
          }
        }

        // Physical 3D Projecting Concrete Floor Slab Ledges (Chajjas) & Vertical Structural Pilasters
        // Added to all major multi-storey IITM buildings (area >= 220 m² and levels >= 2)
        if (renderMode === "realistic" && levels >= 2 && p.footprint_area_m2 >= 220 && segLen >= 3.0) {
          cLedge.set(p.facade_color || "#e5dfd3").offsetHSL(0, -0.02, 0.05);
          const floorH = h / levels;
          const ledgeDepth = family === "hostel" || family === "mandakini" ? 0.44 : 0.36;
          // Projecting horizontal slab sunshade at every intermediate storey
          for (let lv = 1; lv < levels; lv++) {
            const ly = lv * floorH;
            pushBoxFaces(
              a[0], a[1], b[0], b[1],
              nx, nz,
              ly - 0.14, ly + 0.16,
              ledgeDepth,
              cLedge.r, cLedge.g, cLedge.b
            );
          }

          // Vertical structural concrete pilasters / brise-soleil columns along outer walls of major blocks
          if (r === 0 && p.footprint_area_m2 >= 450 && segLen >= 8.0) {
            const baySpacing = family === "hostel" || family === "mandakini" ? 6.8 : 6.0;
            const colCount = Math.floor(segLen / baySpacing);
            const ux = dx / segLen;
            const uz = dz / segLen;
            const colHalfW = 0.22;
            const colDepth = 0.28;
            for (let ci = 1; ci < colCount; ci++) {
              const distAlong = ci * baySpacing;
              const cx0 = a[0] + ux * (distAlong - colHalfW);
              const cz0 = a[1] + uz * (distAlong - colHalfW);
              const cx1 = a[0] + ux * (distAlong + colHalfW);
              const cz1 = a[1] + uz * (distAlong + colHalfW);
              pushBoxFaces(
                cx0, cz0, cx1, cz1,
                nx, nz,
                plinthH, h - 0.05,
                colDepth,
                cLedge.r * 0.96, cLedge.g * 0.96, cLedge.b * 0.96
              );
            }
          }
        }

        // Raised architectural roofline parapet wall + terracotta cornice band
        if (renderMode === "realistic" && h >= 5.5) {
          const bh0 = h - 0.12;
          const bh1 = h + 0.72;
          const ox = nx * 0.16;
          const oz = nz * 0.16;
          // Outer parapet face
          paraPos.push(
            a[0] + ox, bh0, a[1] + oz,
            a[0] + ox, bh1, a[1] + oz,
            b[0] + ox, bh0, b[1] + oz,
            b[0] + ox, bh0, b[1] + oz,
            a[0] + ox, bh1, a[1] + oz,
            b[0] + ox, bh1, b[1] + oz
          );
          for (let k = 0; k < 6; k++) {
            paraNorm.push(nx, 0, nz);
            paraCol.push(cAccent.r, cAccent.g, cAccent.b);
          }
          // Crisp parapet top coping cap (gives realistic recessed terrace silhouette!)
          const ix = -nx * 0.28;
          const iz = -nz * 0.28;
          paraPos.push(
            a[0] + ox, bh1, a[1] + oz,
            a[0] + ix, bh1, a[1] + iz,
            b[0] + ox, bh1, b[1] + oz,
            b[0] + ox, bh1, b[1] + oz,
            a[0] + ix, bh1, a[1] + iz,
            b[0] + ix, bh1, b[1] + iz
          );
          for (let k = 0; k < 6; k++) {
            paraNorm.push(0, 1, 0);
            paraCol.push(
              Math.min(1, cAccent.r * 1.15),
              Math.min(1, cAccent.g * 1.15),
              Math.min(1, cAccent.b * 1.15)
            );
          }
        }
      }
    }

    // 2. Triangulate Roof Slab (recessed cleanly below parapet wall!)
    const flatGeom = buildFlatPolygonGeometry(localRings, h);
    if (flatGeom) {
      const ni = flatGeom.toNonIndexed();
      const posAttr = ni.attributes.position as THREE.BufferAttribute;
      const normAttr = ni.attributes.normal as THREE.BufferAttribute;
      const uvAttr = ni.attributes.uv as THREE.BufferAttribute;
      const triCount = posAttr.count / 3;
      for (let i = 0; i < posAttr.count; i++) {
        roofPos.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
        roofNorm.push(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i));
        roofUv.push(uvAttr.getX(i), uvAttr.getY(i));
        roofCol.push(cRoof.r, cRoof.g, cRoof.b);
      }
      for (let t = 0; t < triCount; t++) roofFaceToBuildingId.push(p.id);
      flatGeom.dispose();
      ni.dispose();
    }
  }

  const roofsGeometry = new THREE.BufferGeometry();
  roofsGeometry.setAttribute("position", new THREE.Float32BufferAttribute(roofPos, 3));
  roofsGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(roofNorm, 3));
  roofsGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(roofUv, 2));
  roofsGeometry.setAttribute("color", new THREE.Float32BufferAttribute(roofCol, 3));
  roofsGeometry.computeBoundingSphere();

  const parapetGeometry = new THREE.BufferGeometry();
  parapetGeometry.setAttribute("position", new THREE.Float32BufferAttribute(paraPos, 3));
  parapetGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(paraNorm, 3));
  parapetGeometry.setAttribute("color", new THREE.Float32BufferAttribute(paraCol, 3));
  parapetGeometry.computeBoundingSphere();

  const plinthGeometry = new THREE.BufferGeometry();
  plinthGeometry.setAttribute("position", new THREE.Float32BufferAttribute(plinthPos, 3));
  plinthGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(plinthNorm, 3));
  plinthGeometry.setAttribute("color", new THREE.Float32BufferAttribute(plinthCol, 3));
  plinthGeometry.computeBoundingSphere();

  const architecturalTrimGeometry = new THREE.BufferGeometry();
  architecturalTrimGeometry.setAttribute("position", new THREE.Float32BufferAttribute(trimPos, 3));
  architecturalTrimGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(trimNorm, 3));
  architecturalTrimGeometry.setAttribute("color", new THREE.Float32BufferAttribute(trimCol, 3));
  architecturalTrimGeometry.computeBoundingSphere();

  return {
    academicWalls: makeBucketGeometry(buckets.academic),
    hostelWalls: makeBucketGeometry(buckets.hostel),
    mandakiniWalls: makeBucketGeometry(buckets.mandakini),
    contemporaryWalls: makeBucketGeometry(buckets.contemporary),
    roofsGeometry,
    parapetGeometry,
    plinthGeometry,
    architecturalTrimGeometry,
    academicFaceMap: buckets.academic.faceToBuildingId,
    hostelFaceMap: buckets.hostel.faceToBuildingId,
    mandakiniFaceMap: buckets.mandakini.faceToBuildingId,
    contemporaryFaceMap: buckets.contemporary.faceToBuildingId,
    roofFaceToBuildingId,
  };
}

/** Build a single lightweight merged BufferGeometry for surrounding Chennai context buildings. */
export function buildSurroundingsGeometry(features: SurroundingsFeature[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const norm: number[] = [];

  for (const feat of features) {
    const rings = geoPolygonToLocalRings(feat.geometry.coordinates);
    if (!rings.length || rings[0].length < 4) continue;
    const h = Math.max(4, Math.min(18, feat.properties.height_m || 9));
    const ring = rings[0];

    let area2 = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      area2 += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
    }
    const flip = area2 <= 0;

    for (let i = 0; i < ring.length - 1; i++) {
      const a = flip ? ring[i + 1] : ring[i];
      const b = flip ? ring[i] : ring[i + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.1) continue;
      const nx = dz / len;
      const nz = -dx / len;
      pos.push(a[0], 0, a[1], a[0], h, a[1], b[0], 0, b[1], b[0], 0, b[1], a[0], h, a[1], b[0], h, b[1]);
      for (let k = 0; k < 6; k++) norm.push(nx, 0, nz);
    }

    const cap = buildFlatPolygonGeometry([ring], h);
    if (cap) {
      const ni = cap.toNonIndexed();
      const pa = ni.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pa.count; i++) {
        pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
        norm.push(0, 1, 0);
      }
      cap.dispose();
      ni.dispose();
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
  g.computeBoundingSphere();
  return g;
}

function appendRibbon(
  pts: [number, number][],
  width: number,
  y: number,
  outPos: number[],
  outNorm: number[],
  outUv: number[],
  outCol: number[],
  color: THREE.Color
): void {
  const half = width * 0.5;
  let uAccum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.05) continue;
    const px = (-dz / len) * half;
    const pz = (dx / len) * half;

    const ex = (dx / len) * Math.min(half * 0.45, 1.4);
    const ez = (dz / len) * Math.min(half * 0.45, 1.4);

    const a0x = a[0] - ex + px, a0z = a[1] - ez + pz;
    const a1x = a[0] - ex - px, a1z = a[1] - ez - pz;
    const b0x = b[0] + ex + px, b0z = b[1] + ez + pz;
    const b1x = b[0] + ex - px, b1z = b[1] + ez - pz;

    const u0 = uAccum / 8;
    const u1 = (uAccum + len) / 8;
    uAccum += len;

    outPos.push(
      a0x, y, a0z,
      b0x, y, b0z,
      a1x, y, a1z,
      a1x, y, a1z,
      b0x, y, b0z,
      b1x, y, b1z
    );
    outUv.push(0, u0, 0, u1, 1, u0, 1, u0, 0, u1, 1, u1);
    for (let k = 0; k < 6; k++) {
      outNorm.push(0, 1, 0);
      outCol.push(color.r, color.g, color.b);
    }
  }
}

export interface BatchedRoadsResult {
  campusRoads: THREE.BufferGeometry;
  roadCurbs: THREE.BufferGeometry;
  footpaths: THREE.BufferGeometry;
  surroundingRoads: THREE.BufferGeometry;
  centerlines: THREE.BufferGeometry;
  streetLights: { x: number; z: number; rotY: number }[];
}

export function buildBatchedRoads(features: RoadFeature[]): BatchedRoadsResult {
  const cPos: number[] = [], cNorm: number[] = [], cUv: number[] = [], cCol: number[] = [];
  const kPos: number[] = [], kNorm: number[] = [], kUv: number[] = [], kCol: number[] = [];
  const fPos: number[] = [], fNorm: number[] = [], fUv: number[] = [], fCol: number[] = [];
  const sPos: number[] = [], sNorm: number[] = [], sUv: number[] = [], sCol: number[] = [];
  const lPos: number[] = [], lNorm: number[] = [], lUv: number[] = [], lCol: number[] = [];
  const streetLights: { x: number; z: number; rotY: number }[] = [];

  const colAvenue = new THREE.Color("#45494f");
  const colService = new THREE.Color("#585d63");
  const colCurb = new THREE.Color("#cbc5b9");
  const colFootpath = new THREE.Color("#bfa990");
  const colSurround = new THREE.Color("#7c8085");
  const colDash = new THREE.Color("#f0e9d8");

  for (const f of features) {
    const p = f.properties;
    const pts: [number, number][] = f.geometry.coordinates.map(([lon, lat]) => {
      const loc = wgs84ToLocal(lon, lat);
      return [loc.x, loc.z];
    });
    if (pts.length < 2) continue;

    if (!p.is_campus) {
      appendRibbon(pts, Math.min(p.width_m, 11.0), 0.14, sPos, sNorm, sUv, sCol, colSurround);
    } else if (p.is_pedestrian) {
      appendRibbon(pts, Math.max(1.8, p.width_m), 0.36, fPos, fNorm, fUv, fCol, colFootpath);
    } else {
      const y = p.is_bridge ? 0.72 : p.is_major_avenue || p.is_roundabout ? 0.48 : 0.42;
      const col = p.is_major_avenue || p.is_roundabout ? colAvenue : colService;
      appendRibbon(pts, p.width_m, y, cPos, cNorm, cUv, cCol, col);

      // Concrete roadside curbs / shoulders on major campus avenues
      if (p.is_major_avenue && !p.is_roundabout) {
        appendRibbon(pts, p.width_m + 1.4, y - 0.05, kPos, kNorm, kUv, kCol, colCurb);

        // Dashed road centerlines + realistic avenue streetlight poles every ~52 m
        let lightAccum = 18;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          const dx = b[0] - a[0];
          const dz = b[1] - a[1];
          const len = Math.hypot(dx, dz);
          if (len < 6) continue;

          const steps = Math.floor(len / 9);
          for (let s = 0; s < steps; s++) {
            const t0 = (s * 9 + 1.5) / len;
            const t1 = Math.min(1, (s * 9 + 5.5) / len);
            if (t1 <= t0) continue;
            const p0: [number, number] = [a[0] + dx * t0, a[1] + dz * t0];
            const p1: [number, number] = [a[0] + dx * t1, a[1] + dz * t1];
            appendRibbon([p0, p1], 0.2, y + 0.04, lPos, lNorm, lUv, lCol, colDash);
          }

          // Place streetlight poles cleanly on alternating curbsides
          let posAlong = lightAccum;
          while (posAlong < len) {
            const t = posAlong / len;
            const side = streetLights.length % 2 === 0 ? 1 : -1;
            const offset = (p.width_m * 0.5 + 0.85) * side;
            const nx = (-dz / len) * offset;
            const nz = (dx / len) * offset;
            streetLights.push({
              x: a[0] + dx * t + nx,
              z: a[1] + dz * t + nz,
              rotY: Math.atan2(dx, dz) + (side > 0 ? -Math.PI / 2 : Math.PI / 2),
            });
            posAlong += 52;
          }
          lightAccum = posAlong - len;
        }
      }
    }
  }

  const make = (pos: number[], norm: number[], uv: number[], col: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere();
    return g;
  };

  return {
    campusRoads: make(cPos, cNorm, cUv, cCol),
    roadCurbs: make(kPos, kNorm, kUv, kCol),
    footpaths: make(fPos, fNorm, fUv, fCol),
    surroundingRoads: make(sPos, sNorm, sUv, sCol),
    centerlines: make(lPos, lNorm, lUv, lCol),
    streetLights,
  };
}
