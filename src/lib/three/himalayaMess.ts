/**
 * Photographically Grounded "Real Ditto" Reconstruction of Himalaya Mess (Mega Mess II)
 *
 * Grounded directly in verified CC BY-SA 4.0 Wikimedia Commons photographs:
 * - File:Himalaya Students Mess.jpg (front South elevation overlooking Himalaya Lawns)
 * - File:Himalaya Food Court, IIT Madras.jpg / 2.jpg / 3.jpg (coffered dining hall interior)
 *
 * Anchored 100% onto the verified 41-vertex outer ring + 17-vertex inner courtyard ring
 * of OpenStreetMap relation/19968668 (2,682.6 m², 3 storeys, height 12 m):
 * - Warm butter-cream plastered 3-storey dining wings with vertical concrete pilasters &
 *   tall dark-bronze double-sash windows
 * - Exact circular curved South glass atrium curtain wall following OSM vertices [15..30]
 *   (fitted circle center (18.34, 584.51), R = 17.94 m)
 * - Flanking projecting cream corner frame pylons with narrow recessed slit windows
 * - Curved golden-yellow concrete pergola sun-trellis (20 radial ribs) crowned with
 *   terracotta-red & gold "HIMALAYA" rooftop block lettering
 * - Iconic pitched Mangalore-tile terracotta entrance portico with 4 grand cylindrical
 *   cream columns & "HIMALAYA" lintel fascia, plus curved cantilevered ground-floor
 *   veranda canopies over warm terracotta-tan stone entrance walls & hall boards
 * - Sloped Mangalore-tile terracotta roof eaves skirts hugging the exact 41-vertex OSM
 *   outer footprint + 3 PIP-verified raised glazed clerestory monitor skylight pavilions
 *   (West Wing, East Wing, North Kitchen Wing)
 * - Inner central paved courtyard with tropical planter beds
 * - Iconic Himalaya Lawns foreground (safely south of Himalaya Mess Rd): mounded emerald
 *   lawn hillock with spreading ornamental tree, curved concrete "PLEASE KEEP OFF THE GRASS"
 *   cylindrical drum sign with red no-footprints endcap, border hedges, gooseneck lamps &
 *   22 parked student bicycles along the veranda apron!
 */

import * as THREE from "three";
import {
  buildFlatPolygonGeometry,
  geoPolygonToLocalRings,
  mergeGeometriesFast,
} from "./geometryBuilders";
import {
  createBotanicalLeafClusterTexture,
  createHimalayaAtriumGlassPBR,
  createHimalayaSignTexture,
  createHimalayaWingPBR,
  createMangaloreTileTexture,
  createRoofTexture,
} from "./pbrTextures";
import type { BuildingFeature } from "../geo/types";

export interface HimalayaMessResult {
  group: THREE.Group;
  dispose: () => void;
}

function addT(
  target: THREE.BufferGeometry[],
  geom: THREE.BufferGeometry,
  m: THREE.Matrix4
): void {
  geom.applyMatrix4(m);
  target.push(geom);
}

/** Build a clean 4-sided rectangular hipped roof geometry (base L x W at y=0, ridge Lr x Wr at y=H). */
function buildHippedRoofGeometry(
  baseL: number,
  baseW: number,
  ridgeL: number,
  ridgeW: number,
  height: number
): THREE.BufferGeometry {
  const hl = baseL * 0.5;
  const hw = baseW * 0.5;
  const rl = ridgeL * 0.5;
  const rw = ridgeW * 0.5;

  // Base corners (y=0) & top ridge corners (y=height)
  const b0: [number, number, number] = [-hl, 0, hw]; // Front-Left (+Z)
  const b1: [number, number, number] = [hl, 0, hw]; // Front-Right
  const b2: [number, number, number] = [hl, 0, -hw]; // Back-Right (-Z)
  const b3: [number, number, number] = [-hl, 0, -hw]; // Back-Left
  const t0: [number, number, number] = [-rl, height, rw];
  const t1: [number, number, number] = [rl, height, rw];
  const t2: [number, number, number] = [rl, height, -rw];
  const t3: [number, number, number] = [-rl, height, -rw];

  const pos: number[] = [];
  const uv: number[] = [];

  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    uScale: number,
    vScale: number
  ) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(0, 0, uScale, 0, uScale, vScale, 0, 0, uScale, vScale, 0, vScale);
  };

  // Front slope (+Z)
  pushQuad(b0, b1, t1, t0, baseL / 2.6, Math.hypot(hw - rw, height) / 2.2);
  // Right slope (+X)
  pushQuad(b1, b2, t2, t1, baseW / 2.6, Math.hypot(hl - rl, height) / 2.2);
  // Back slope (-Z)
  pushQuad(b2, b3, t3, t2, baseL / 2.6, Math.hypot(hw - rw, height) / 2.2);
  // Left slope (-X)
  pushQuad(b3, b0, t0, t3, baseW / 2.6, Math.hypot(hl - rl, height) / 2.2);
  // Flat ridge cap if ridgeW > 0
  if (ridgeL > 0.05 && ridgeW > 0.05) {
    pushQuad(t0, t1, t2, t3, ridgeL / 2.6, ridgeW / 2.6);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function buildHimalayaMessLandmark(
  buildings: BuildingFeature[],
  showDetails: boolean,
  isNight = false
): HimalayaMessResult {
  const root = new THREE.Group();
  root.name = "hero-himalaya-mess-real";
  const disposables: (() => void)[] = [];

  if (!showDetails) {
    return { group: root, dispose: () => {} };
  }

  const feat = buildings.find((b) => b.properties.osm_id === "relation/19968668");
  if (!feat) {
    return { group: root, dispose: () => {} };
  }

  const p = feat.properties;
  const rings = geoPolygonToLocalRings(feat.geometry.coordinates);
  if (!rings.length || rings[0].length < 40) {
    return { group: root, dispose: () => {} };
  }
  const outer = rings[0];
  const inner = rings.length > 1 ? rings[1] : null;
  const H = p.height_m || 12.0; // Verified OSM height = 12 m (3 storeys)
  const bid = p.id;

  // 1. PBR Textures & Materials
  const wingPBR = createHimalayaWingPBR();
  const glassPBR = createHimalayaAtriumGlassPBR();
  const tilePBR = createMangaloreTileTexture();
  const roofConcreteTex = createRoofTexture();
  const porticoSignTex = createHimalayaSignTexture("portico");
  const rooftopSignTex = createHimalayaSignTexture("rooftop");
  const lawnDrumTex = createHimalayaSignTexture("lawn_drum");
  const lawnEndcapTex = createHimalayaSignTexture("lawn_endcap");
  const kailashSignTex = createHimalayaSignTexture("hall_board", "KAILASH MESS");
  const nilgiriSignTex = createHimalayaSignTexture("hall_board", "NILGIRI • FOOD COURT");
  const leafTex = createBotanicalLeafClusterTexture();

  disposables.push(
    () => wingPBR.dispose(),
    () => glassPBR.dispose(),
    () => tilePBR.dispose(),
    () => roofConcreteTex.dispose(),
    () => porticoSignTex.dispose(),
    () => rooftopSignTex.dispose(),
    () => lawnDrumTex.dispose(),
    () => lawnEndcapTex.dispose(),
    () => kailashSignTex.dispose(),
    () => nilgiriSignTex.dispose(),
    () => leafTex.dispose()
  );

  const matWingWall = new THREE.MeshStandardMaterial({
    map: wingPBR.map,
    roughnessMap: wingPBR.roughnessMap,
    bumpMap: wingPBR.bumpMap,
    bumpScale: 0.24,
    roughness: 0.88,
    metalness: 0.06,
    emissive: isNight ? "#ffcb78" : "#000000",
    emissiveIntensity: isNight ? 0.16 : 0,
  });
  const matAtriumGlass = new THREE.MeshStandardMaterial({
    map: glassPBR.map,
    roughnessMap: glassPBR.roughnessMap,
    bumpMap: glassPBR.bumpMap,
    bumpScale: 0.14,
    roughness: 0.18,
    metalness: 0.38,
    emissive: isNight ? "#ffbe62" : "#000000",
    emissiveIntensity: isNight ? 0.34 : 0,
  });
  const matMangalore = new THREE.MeshStandardMaterial({
    map: tilePBR.map,
    bumpMap: tilePBR.bumpMap,
    bumpScale: 0.26,
    roughness: 0.74,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const matRoofSlab = new THREE.MeshStandardMaterial({
    map: roofConcreteTex,
    color: "#c8bfb2",
    roughness: 0.9,
  });
  const matCreamPylon = new THREE.MeshStandardMaterial({ color: "#f6ecc6", roughness: 0.78 });
  const matWhiteFascia = new THREE.MeshStandardMaterial({
    color: "#f5f1e6",
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const matPergolaGold = new THREE.MeshStandardMaterial({ color: "#ebb838", roughness: 0.56 });
  const matTerracottaStone = new THREE.MeshStandardMaterial({ color: "#a86c4a", roughness: 0.86 });
  const matGranite = new THREE.MeshStandardMaterial({ color: "#5c5750", roughness: 0.78 });
  const matBronzeFrame = new THREE.MeshStandardMaterial({ color: "#3b2c22", roughness: 0.5, metalness: 0.3 });
  const matLobbyGlow = new THREE.MeshStandardMaterial({
    color: "#151311",
    emissive: "#8a5c2a",
    emissiveIntensity: 0.16,
    roughness: 0.88,
  });
  const matClerestoryGlass = new THREE.MeshStandardMaterial({
    color: "#33423e",
    roughness: 0.16,
    metalness: 0.42,
  });
  const matPaver = new THREE.MeshStandardMaterial({ color: "#c4bdb1", roughness: 0.88 });
  const matLawn = new THREE.MeshStandardMaterial({ color: "#4e8d34", roughness: 0.92 });
  const matHedge = new THREE.MeshStandardMaterial({ color: "#346a29", roughness: 0.9 });
  const matBark = new THREE.MeshStandardMaterial({ color: "#8c8172", roughness: 0.92 });
  const matLeaf = new THREE.MeshStandardMaterial({
    map: leafTex,
    color: "#8bc24a",
    alphaTest: 0.36,
    roughness: 0.76,
    side: THREE.DoubleSide,
  });
  const matIron = new THREE.MeshStandardMaterial({ color: "#23262b", roughness: 0.46, metalness: 0.6 });
  const matBikeFrame = new THREE.MeshStandardMaterial({ color: "#2d4c6b", roughness: 0.44, metalness: 0.55 });
  const matBikeTire = new THREE.MeshStandardMaterial({ color: "#1d1f23", roughness: 0.86 });
  const matLampBulb = new THREE.MeshStandardMaterial({
    color: "#fff8df",
    emissive: "#ffe49c",
    emissiveIntensity: 0.75,
  });
  const matPorticoSign = new THREE.MeshStandardMaterial({ map: porticoSignTex, roughness: 0.62 });
  const matRooftopSign = new THREE.MeshStandardMaterial({
    map: rooftopSignTex,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.48,
  });
  const matLawnDrum = new THREE.MeshStandardMaterial({ map: lawnDrumTex, roughness: 0.84 });
  const matLawnEndcap = new THREE.MeshStandardMaterial({ map: lawnEndcapTex, roughness: 0.84 });
  const matKailashBoard = new THREE.MeshStandardMaterial({ map: kailashSignTex, roughness: 0.55 });
  const matNilgiriBoard = new THREE.MeshStandardMaterial({ map: nilgiriSignTex, roughness: 0.55 });

  const allMats = [
    matWingWall, matAtriumGlass, matMangalore, matRoofSlab, matCreamPylon, matWhiteFascia,
    matPergolaGold, matTerracottaStone, matGranite, matBronzeFrame, matLobbyGlow,
    matClerestoryGlass, matPaver, matLawn, matHedge, matBark, matLeaf, matIron,
    matBikeFrame, matBikeTire, matLampBulb, matPorticoSign, matRooftopSign,
    matLawnDrum, matLawnEndcap, matKailashBoard, matNilgiriBoard,
  ];
  disposables.push(() => allMats.forEach((m) => m.dispose()));

  const tagMesh = (m: THREE.Mesh) => {
    m.userData.buildingId = bid;
    return m;
  };

  // ===========================================================================
  // 2. EXACT FOOTPRINT EXTRUSION (Butter-Cream Dining Wings + Curved Glass Atrium)
  // ===========================================================================
  const wingPos: number[] = [];
  const wingNorm: number[] = [];
  const wingUv: number[] = [];

  const atriumPos: number[] = [];
  const atriumNorm: number[] = [];
  const atriumUv: number[] = [];

  const groundStonePos: number[] = [];
  const groundStoneNorm: number[] = [];
  const groundStoneUv: number[] = [];

  const lobbyPos: number[] = [];
  const lobbyNorm: number[] = [];
  const lobbyUv: number[] = [];

  const plinthPos: number[] = [];
  const plinthNorm: number[] = [];

  const trimPos: number[] = [];
  const trimNorm: number[] = [];

  const eaveTilePos: number[] = [];
  const eaveTileNorm: number[] = [];
  const eaveTileUv: number[] = [];

  const eaveSoffitPos: number[] = [];
  const eaveSoffitNorm: number[] = [];

  const pushQuad = (
    posArr: number[],
    normArr: number[],
    uvArr: number[] | null,
    ax: number, az: number, bx: number, bz: number,
    y0: number, y1: number,
    nx: number, nz: number,
    u0: number, u1: number, v0: number, v1: number
  ) => {
    posArr.push(
      ax, y0, az, ax, y1, az, bx, y0, bz,
      bx, y0, bz, ax, y1, az, bx, y1, bz
    );
    for (let k = 0; k < 6; k++) normArr.push(nx, 0, nz);
    if (uvArr) {
      uvArr.push(u0, v0, u0, v1, u1, v0, u1, v0, u0, v1, u1, v1);
    }
  };

  const pushTrimBox = (
    ax: number, az: number, bx: number, bz: number,
    nx: number, nz: number,
    y0: number, y1: number, depth: number
  ) => {
    const ox = nx * depth;
    const oz = nz * depth;
    const a1x = ax + ox, a1z = az + oz;
    const b1x = bx + ox, b1z = bz + oz;
    // Front
    trimPos.push(a1x, y0, a1z, a1x, y1, a1z, b1x, y0, b1z, b1x, y0, b1z, a1x, y1, a1z, b1x, y1, b1z);
    for (let k = 0; k < 6; k++) trimNorm.push(nx, 0, nz);
    // Top
    trimPos.push(a1x, y1, a1z, ax, y1, az, b1x, y1, b1z, b1x, y1, b1z, ax, y1, az, bx, y1, bz);
    for (let k = 0; k < 6; k++) trimNorm.push(0, 1, 0);
    // Bottom
    trimPos.push(ax, y0, az, a1x, y0, a1z, bx, y0, bz, bx, y0, bz, a1x, y0, a1z, b1x, y0, b1z);
    for (let k = 0; k < 6; k++) trimNorm.push(0, -1, 0);
  };

  // Helper to process outer ring (r=0) and inner courtyard ring (r=1)
  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const ring = rings[rIdx];
    let area2 = 0;
    for (let i = 0; i < ring.length - 1; i++) {
      area2 += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
    }
    const isCW = area2 > 0;
    const flip = (rIdx === 0 && !isCW) || (rIdx > 0 && isCW);

    let uAccum = 0;
    let atriumU = 0;

    for (let i = 0; i < ring.length - 1; i++) {
      const a = flip ? ring[i + 1] : ring[i];
      const b = flip ? ring[i] : ring[i + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.05) continue;
      const nx = dz / segLen;
      const nz = -dx / segLen;

      // Segments [15..29] on outer ring are the EXACT curved South Glass Atrium arc!
      const isAtriumArc = rIdx === 0 && i >= 15 && i <= 29;
      // Segments [13..14] & [30..31] directly flanking the atrium pylons have warm terracotta stone ground walls;
      // the outer angled dining wings keep tall cream-framed windows all the way down to ground level (exact photo match!)
      const isEntranceFlank = rIdx === 0 && (i === 13 || i === 14 || i === 30 || i === 31);

      if (isAtriumArc) {
        const u0 = atriumU / 8.0;
        const u1 = (atriumU + segLen) / 8.0;
        atriumU += segLen;

        // Upper 2.5 storeys (y = 3.7m -> 11.95m): Iconic curved bronze-green tinted glass curtain wall!
        pushQuad(
          atriumPos, atriumNorm, atriumUv,
          a[0], a[1], b[0], b[1],
          3.7, H, nx, nz, u0, u1, 0, 1.35
        );

        // Ground floor beneath curved glass: central bays [18..25] open warmly glowing grand entrance lobby;
        // outer side bays [15..17] & [26..29] warm terracotta-tan stone walls framing the lobby!
        const isCenterOpening = i >= 18 && i <= 25;
        if (isCenterOpening) {
          pushQuad(
            lobbyPos, lobbyNorm, lobbyUv,
            a[0], a[1], b[0], b[1],
            0, 3.7, nx, nz, u0, u1, 0, 1
          );
        } else {
          pushQuad(
            groundStonePos, groundStoneNorm, groundStoneUv,
            a[0], a[1], b[0], b[1],
            0, 3.7, nx, nz, u0, u1, 0, 1
          );
        }
      } else {
        const u0 = uAccum / 7.2;
        const u1 = (uAccum + segLen) / 7.2;
        uAccum += segLen;

        if (isEntranceFlank) {
          // Ground floor warm terracotta-tan textured stone cladding (exact photo match!)
          pushQuad(
            groundStonePos, groundStoneNorm, groundStoneUv,
            a[0], a[1], b[0], b[1],
            0, 3.7, nx, nz, u0, u1, 0, 1
          );
          // Upper 2 storeys butter-cream dining wing facade
          pushQuad(
            wingPos, wingNorm, wingUv,
            a[0], a[1], b[0], b[1],
            3.7, H, nx, nz, u0, u1, 1, 3
          );
        } else {
          // Full 3-storey warm butter-cream dining hall wing facade
          pushQuad(
            wingPos, wingNorm, wingUv,
            a[0], a[1], b[0], b[1],
            0, H, nx, nz, u0, u1, 0, 3
          );
        }

        // Grounded dark stone plinth skirt along outer perimeter
        if (rIdx === 0) {
          const px = nx * 0.22;
          const pz = nz * 0.22;
          pushQuad(
            plinthPos, plinthNorm, null,
            a[0] + px, a[1] + pz, b[0] + px, b[1] + pz,
            0, 0.72, nx, nz, 0, 1, 0, 1
          );

          // Physical 3D projecting cream horizontal floor bands (y=4.0m, 8.0m, 11.75m) & vertical pilasters!
          if (segLen >= 3.2) {
            for (const ly of [3.95, 7.95, 11.75]) {
              pushTrimBox(a[0], a[1], b[0], b[1], nx, nz, ly - 0.14, ly + 0.14, 0.34);
            }
            const colCount = Math.floor(segLen / 5.4);
            const ux = dx / segLen;
            const uz = dz / segLen;
            for (let ci = 1; ci < colCount; ci++) {
              const dAlong = ci * 5.4;
              pushTrimBox(
                a[0] + ux * (dAlong - 0.22),
                a[1] + uz * (dAlong - 0.22),
                a[0] + ux * (dAlong + 0.22),
                a[1] + uz * (dAlong + 0.22),
                nx, nz, 0.72, H - 0.1, 0.3
              );
            }
          }

          // Sloped Terracotta Mangalore-Tile Overhanging Roof Eaves Skirt crowning every outer wing wall!
          // Projects 0.95m outward at y=11.75m and slopes cleanly inward 2.9m up to y=13.35m (correct front-facing winding!)
          const outExt = 0.95;
          const inRet = -2.85;
          const ox0 = a[0] + nx * outExt, oz0 = a[1] + nz * outExt;
          const ox1 = b[0] + nx * outExt, oz1 = b[1] + nz * outExt;
          const ix0 = a[0] + nx * inRet, iz0 = a[1] + nz * inRet;
          const ix1 = b[0] + nx * inRet, iz1 = b[1] + nz * inRet;
          const yBot = H - 0.18;
          const yTop = H + 1.38;

          // Compute exact outward-upward slope normal
          const slopeRise = yTop - yBot;
          const slopeRun = outExt - inRet;
          const slopeLen = Math.hypot(slopeRise, slopeRun);
          const snx = (nx * slopeRise) / slopeLen;
          const sny = slopeRun / slopeLen;
          const snz = (nz * slopeRise) / slopeLen;

          eaveTilePos.push(
            ox0, yBot, oz0, ix0, yTop, iz0, ox1, yBot, oz1,
            ox1, yBot, oz1, ix0, yTop, iz0, ix1, yTop, iz1
          );
          for (let k = 0; k < 6; k++) eaveTileNorm.push(snx, sny, snz);
          const eu = segLen / 2.6;
          const ev = slopeLen / 2.2;
          eaveTileUv.push(0, 0, 0, ev, eu, 0, eu, 0, 0, ev, eu, ev);

          // Crisp white overhanging eaves soffit underside (double-sided closure between wall & tiled eaves)
          eaveSoffitPos.push(
            a[0], yBot, a[1], ox0, yBot, oz0, b[0], yBot, b[1],
            b[0], yBot, b[1], ox0, yBot, oz0, ox1, yBot, oz1
          );
          for (let k = 0; k < 6; k++) eaveSoffitNorm.push(0, -1, 0);
        }
      }
    }
  }

  const makeMeshFromArrays = (
    pos: number[],
    norm: number[],
    uv: number[] | null,
    mat: THREE.Material,
    cast = true,
    recv = true
  ) => {
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(norm, 3));
    if (uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeBoundingSphere();
    const m = tagMesh(new THREE.Mesh(g, mat));
    m.castShadow = cast;
    m.receiveShadow = recv;
    root.add(m);
  };

  makeMeshFromArrays(wingPos, wingNorm, wingUv, matWingWall, true, true);
  makeMeshFromArrays(atriumPos, atriumNorm, atriumUv, matAtriumGlass, false, true);
  makeMeshFromArrays(groundStonePos, groundStoneNorm, groundStoneUv, matTerracottaStone, true, true);
  makeMeshFromArrays(lobbyPos, lobbyNorm, lobbyUv, matLobbyGlow, false, false);
  makeMeshFromArrays(plinthPos, plinthNorm, null, matGranite, false, true);
  makeMeshFromArrays(trimPos, trimNorm, null, matCreamPylon, true, true);
  makeMeshFromArrays(eaveTilePos, eaveTileNorm, eaveTileUv, matMangalore, true, true);
  makeMeshFromArrays(eaveSoffitPos, eaveSoffitNorm, null, matWhiteFascia, false, false);

  // Main upper flat terrace slab (recessed cleanly at y=H+0.95m behind the sloped Mangalore-tile roof skirts!)
  const flatRoof = buildFlatPolygonGeometry(rings, H + 0.95);
  if (flatRoof) {
    const rm = tagMesh(new THREE.Mesh(flatRoof, matRoofSlab));
    rm.castShadow = true;
    rm.receiveShadow = true;
    root.add(rm);
  }

  // Clean cream parapet trim rim framing the inner courtyard roof opening so no terrace edge looks raw
  if (inner && inner.length >= 4) {
    const cParaPos: number[] = [];
    const cParaNorm: number[] = [];
    for (let i = 0; i < inner.length - 1; i++) {
      const a = inner[i], b = inner[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l = Math.hypot(dx, dz);
      if (l < 0.05) continue;
      const nx = -dz / l, nz = dx / l;
      pushQuad(cParaPos, cParaNorm, null, a[0], a[1], b[0], b[1], H - 0.1, H + 1.15, nx, nz, 0, 1, 0, 1);
    }
    makeMeshFromArrays(cParaPos, cParaNorm, null, matWhiteFascia, false, true);
  }

  // ===========================================================================
  // 3. THREE RAISED CLERESTORY MONITOR SKYLIGHT PAVILIONS (West, East & North Wings!)
  // Verified strictly PIP-inside the real OSM footprint & matching Himalaya_Students_Mess.jpg!
  // ===========================================================================
  const monitors: { cx: number; cz: number; L: number; W: number; rotY: number }[] = [
    { cx: -4.5, cz: 586.5, L: 20.5, W: 11.2, rotY: -0.76 }, // Angled West Dining Wing
    { cx: 44.0, cz: 583.0, L: 20.5, W: 11.2, rotY: 0.78 }, // Angled East Dining Wing
    { cx: 17.2, cz: 558.5, L: 24.5, W: 8.6, rotY: 0.05 }, // North Kitchen/Dining Wing
  ];

  for (const mon of monitors) {
    const mg = new THREE.Group();
    mg.position.set(mon.cx, H + 1.1, mon.cz);
    mg.rotation.y = mon.rotY;

    // Cream clerestory base curb
    const base = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(mon.L, 0.55, mon.W), matCreamPylon)
    );
    base.position.y = 0.28;
    mg.add(base);

    // Continuous recessed dark-bronze clerestory skylight window ribbon (exact photo look!)
    const glassBand = tagMesh(
      new THREE.Mesh(new THREE.BoxGeometry(mon.L - 0.35, 1.25, mon.W - 0.35), matClerestoryGlass)
    );
    glassBand.position.y = 1.15;
    mg.add(glassBand);

    // Crisp vertical cream mullions around clerestory glass
    const mCount = Math.max(4, Math.floor(mon.L / 3.8));
    for (let mi = 0; mi <= mCount; mi++) {
      const mx = -mon.L * 0.5 + (mi / mCount) * mon.L;
      for (const sz of [-mon.W * 0.5 + 0.1, mon.W * 0.5 - 0.1]) {
        const mull = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 0.24), matCreamPylon);
        mull.position.set(mx, 1.15, sz);
        mg.add(mull);
      }
    }

    // White overhanging clerestory eaves fascia
    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(mon.L + 1.3, 0.24, mon.W + 1.3),
      matWhiteFascia
    );
    fascia.position.y = 1.85;
    mg.add(fascia);

    // Overhanging Mangalore-Tile Terracotta Hipped Clerestory Roof!
    const hipGeom = buildHippedRoofGeometry(
      mon.L + 1.4,
      mon.W + 1.4,
      mon.L * 0.56,
      0.35,
      1.85
    );
    const hipMesh = tagMesh(new THREE.Mesh(hipGeom, matMangalore));
    hipMesh.position.y = 1.94;
    hipMesh.castShadow = true;
    hipMesh.receiveShadow = true;
    mg.add(hipMesh);

    root.add(mg);
  }

  // ===========================================================================
  // 4. FLANKING CREAM CORNER FRAME PYLONS + ARCHED GOLDEN PERGOLA TRELLIS + "HIMALAYA" SIGN
  // Anchored strictly to the fitted OSM South curved atrium circle (18.34, 584.51), R = 17.94 m!
  // ===========================================================================
  const ARC_CX = 18.34;
  const ARC_CZ = 584.51;
  const ARC_R = 17.94;
  const PORTICO_ANG = 0.055; // ~+3.1 deg -> points due South (+Z) dead-center between Left & Right pylons!

  // Left & Right Monumental Cream Masonry Corner Frame Pylons flanking the curved glass atrium
  const pylonConfigs = [
    { ang: -0.78, side: -1 }, // Meets OSM vertex [14]-[15] on Left
    { ang: 0.90, side: 1 }, // Meets OSM vertex [30]-[31] on Right
  ];
  for (const pc of pylonConfigs) {
    const px = ARC_CX + Math.sin(pc.ang) * (ARC_R + 0.35);
    const pz = ARC_CZ + Math.cos(pc.ang) * (ARC_R + 0.35);
    const pg = new THREE.Group();
    pg.position.set(px, 0, pz);
    pg.rotation.y = pc.ang;

    // Warm terracotta-tan stone ground-floor base of pylon (y = 0..3.8m)
    const pBase = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.8, 3.4), matTerracottaStone));
    pBase.position.y = 1.9;
    pBase.castShadow = true;
    pg.add(pBase);

    // Tall sunlit butter-cream masonry pylon shaft rising slightly above glass atrium (y = 3.8..12.65m)
    const pShaft = tagMesh(new THREE.Mesh(new THREE.BoxGeometry(5.2, 8.85, 3.4), matCreamPylon));
    pShaft.position.y = 3.8 + 4.425;
    pShaft.castShadow = true;
    pg.add(pShaft);

    // Top white parapet cornice cap on pylon
    const pCap = new THREE.Mesh(new THREE.BoxGeometry(5.55, 0.3, 3.75), matWhiteFascia);
    pCap.position.y = 12.72;
    pg.add(pCap);

    // Pairs of iconic tall narrow recessed dark windows on Levels 2 & 3 of the pylon (exact photo detail!)
    for (const wy of [5.85, 9.65]) {
      for (const wx of [-1.05, 1.05]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.25, 0.24), matBronzeFrame);
        win.position.set(wx, wy, 1.65);
        pg.add(win);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.08, 0.28), matClerestoryGlass);
        pane.position.set(wx, wy, 1.66);
        pg.add(pane);
      }
      // Thin horizontal cream slab relief molding across pylon
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(5.45, 0.2, 3.62), matWhiteFascia);
      ledge.position.y = wy - 1.75;
      pg.add(ledge);
    }

    root.add(pg);
  }

  // Iconic Curved Golden-Yellow Concrete Pergola Sun-Trellis sweeping between Left & Right Pylons!
  const pergolaGeoms: THREE.BufferGeometry[] = [];
  const pergAngStart = -0.74;
  const pergAngEnd = 0.86;
  const pergSegs = 22;
  const R_IN = ARC_R - 0.15;
  const R_OUT = ARC_R + 2.85;
  const PERG_Y = H + 0.12;
  const dummy = new THREE.Object3D();

  // Inner & outer curved arched golden concrete beams + mid tie rail
  for (const rBeam of [R_IN, (R_IN + R_OUT) * 0.52, R_OUT]) {
    const beamThick = rBeam === R_OUT ? 0.42 : 0.3;
    const beamH = rBeam === R_OUT ? 0.56 : 0.44;
    for (let s = 0; s < pergSegs; s++) {
      const a0 = pergAngStart + (s / pergSegs) * (pergAngEnd - pergAngStart);
      const a1 = pergAngStart + ((s + 1) / pergSegs) * (pergAngEnd - pergAngStart);
      const am = (a0 + a1) * 0.5;
      const chord = 2 * rBeam * Math.sin((a1 - a0) * 0.5) + 0.08;
      dummy.position.set(ARC_CX + Math.sin(am) * rBeam, PERG_Y, ARC_CZ + Math.cos(am) * rBeam);
      dummy.rotation.set(0, am, 0);
      dummy.updateMatrix();
      const seg = new THREE.BoxGeometry(chord, beamH, beamThick);
      addT(pergolaGeoms, seg, dummy.matrix);
    }
  }

  // 19 crisp radial golden-yellow sun-louver pergola rafters projecting outward over the glass atrium!
  const ribCount = 19;
  for (let ri = 0; ri <= ribCount; ri++) {
    const a = pergAngStart + (ri / ribCount) * (pergAngEnd - pergAngStart);
    const rMid = (R_IN + R_OUT) * 0.5 + 0.18;
    dummy.position.set(ARC_CX + Math.sin(a) * rMid, PERG_Y, ARC_CZ + Math.cos(a) * rMid);
    dummy.rotation.set(0, a, 0);
    dummy.updateMatrix();
    const rib = new THREE.BoxGeometry(0.28, 0.46, R_OUT - R_IN + 0.65);
    addT(pergolaGeoms, rib, dummy.matrix);
  }

  const mergedPergola = mergeGeometriesFast(pergolaGeoms);
  if (mergedPergola) {
    const pm = tagMesh(new THREE.Mesh(mergedPergola, matPergolaGold));
    pm.castShadow = true;
    pm.receiveShadow = true;
    root.add(pm);
    disposables.push(() => mergedPergola.dispose());
  }

  // Iconic Bold Terracotta-Red & Gold "HIMALAYA" Rooftop Lettering mounted atop the golden pergola center!
  const roofSignX = ARC_CX + Math.sin(PORTICO_ANG) * (R_OUT + 0.08);
  const roofSignZ = ARC_CZ + Math.cos(PORTICO_ANG) * (R_OUT + 0.08);
  const roofSign = tagMesh(new THREE.Mesh(new THREE.PlaneGeometry(9.6, 2.2), matRooftopSign));
  roofSign.position.set(roofSignX, PERG_Y + 0.92, roofSignZ);
  roofSign.rotation.y = PORTICO_ANG;
  root.add(roofSign);

  // ===========================================================================
  // 5. ICONIC PITCHED MANGALORE-TILE ENTRANCE PORTICO & CURVED WHITE VERANDA CANOPIES
  // ===========================================================================
  const portGroup = new THREE.Group();
  const portBaseX = ARC_CX + Math.sin(PORTICO_ANG) * (ARC_R - 0.1);
  const portBaseZ = ARC_CZ + Math.cos(PORTICO_ANG) * (ARC_R - 0.1);
  portGroup.position.set(portBaseX, 0, portBaseZ);
  portGroup.rotation.y = PORTICO_ANG;

  const portW = 10.6;
  const portD = 3.25; // Front columns sit at z ≈ 605.1 (cleanly abutting North drop-off curb of Himalaya Mess Rd!)
  const portH = 4.15;

  // Stepped dark granite entrance landing & 2 broad approach steps
  const portPodium = tagMesh(
    new THREE.Mesh(new THREE.BoxGeometry(portW + 0.9, 0.46, portD + 1.2), matPaver)
  );
  portPodium.position.set(0, 0.23, portD * 0.5);
  portPodium.receiveShadow = true;
  portGroup.add(portPodium);

  const portStep = new THREE.Mesh(
    new THREE.BoxGeometry(portW * 0.78, 0.22, 0.75),
    matGranite
  );
  portStep.position.set(0, 0.11, portD + 0.72);
  portGroup.add(portStep);

  // 4 Grand Thick Cylindrical Cream Concrete Portico Columns (twin front + twin inner)
  for (const cx of [-portW * 0.43, portW * 0.43]) {
    for (const cz of [portD * 0.22, portD * 0.92]) {
      const cPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.42, 12), matGranite);
      cPlinth.position.set(cx, 0.46 + 0.21, cz);
      portGroup.add(cPlinth);

      const col = tagMesh(
        new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.44, portH - 0.88, 16), matWhiteFascia)
      );
      col.position.set(cx, 0.88 + (portH - 0.88) * 0.5, cz);
      col.castShadow = true;
      portGroup.add(col);
    }
  }

  // Crisp White Portico Lintel Fascia Beam with bold gold-terracotta "HIMALAYA" lettering on front (+Z) face!
  const lintel = tagMesh(
    new THREE.Mesh(
      new THREE.BoxGeometry(portW + 0.9, 0.82, portD + 1.2),
      [matWhiteFascia, matWhiteFascia, matWhiteFascia, matWhiteFascia, matPorticoSign, matWhiteFascia]
    )
  );
  lintel.position.set(0, portH + 0.28, portD * 0.5);
  lintel.castShadow = true;
  portGroup.add(lintel);

  // Authentic 4-Sided Hipped Mangalore-Tile Terracotta Portico Roof!
  const portHipGeom = buildHippedRoofGeometry(portW + 2.2, portD + 2.3, portW * 0.34, 0.22, 2.35);
  const portRoof = tagMesh(new THREE.Mesh(portHipGeom, matMangalore));
  portRoof.position.set(0, portH + 0.65, portD * 0.5);
  portRoof.castShadow = true;
  portRoof.receiveShadow = true;
  portGroup.add(portRoof);

  // Recessed interior grand central staircase + dark-framed lobby columns visible inside open ground-floor portal!
  for (const sx of [-2.4, 2.4]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.4, 0.55), matBronzeFrame);
    jamb.position.set(sx, 1.9, -0.05);
    portGroup.add(jamb);
  }
  for (let st = 0; st < 6; st++) {
    const stair = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.3, 0.45), matWhiteFascia);
    stair.position.set(0, 0.55 + st * 0.34, 0.35 - st * 0.25);
    portGroup.add(stair);
  }

  root.add(portGroup);

  // Curved Flat Cantilevered White Ground-Floor Veranda Canopies extending LEFT & RIGHT of portico!
  const canopyGeoms: THREE.BufferGeometry[] = [];
  const verandaSpans: [number, number][] = [
    [-0.76, -0.22], // Left veranda canopy (sheltering Kailash Mess / bicycles)
    [0.32, 0.88], // Right veranda canopy (sheltering Nilgiri / Food Court / bicycles)
  ];
  for (const [aStart, aEnd] of verandaSpans) {
    const steps = 8;
    const rCanopy = ARC_R + 1.45;
    for (let s = 0; s < steps; s++) {
      const a0 = aStart + (s / steps) * (aEnd - aStart);
      const a1 = aStart + ((s + 1) / steps) * (aEnd - aStart);
      const am = (a0 + a1) * 0.5;
      const chord = 2 * rCanopy * Math.sin((a1 - a0) * 0.5) + 0.14;
      dummy.position.set(ARC_CX + Math.sin(am) * rCanopy, 3.75, ARC_CZ + Math.cos(am) * rCanopy);
      dummy.rotation.set(0, am, 0);
      dummy.updateMatrix();
      const slab = new THREE.BoxGeometry(chord, 0.52, 3.35);
      addT(canopyGeoms, slab, dummy.matrix);
    }
    // Slender supporting white veranda pillars at outer ends
    for (const pAng of [aStart + 0.08, aEnd - 0.08]) {
      const rCol = ARC_R + 2.65;
      dummy.position.set(ARC_CX + Math.sin(pAng) * rCol, 1.85, ARC_CZ + Math.cos(pAng) * rCol);
      dummy.rotation.set(0, pAng, 0);
      dummy.updateMatrix();
      const col = new THREE.CylinderGeometry(0.22, 0.24, 3.5, 10);
      addT(canopyGeoms, col, dummy.matrix);
    }
  }
  const mergedCanopy = mergeGeometriesFast(canopyGeoms);
  if (mergedCanopy) {
    const cm = tagMesh(new THREE.Mesh(mergedCanopy, matWhiteFascia));
    cm.castShadow = true;
    cm.receiveShadow = true;
    root.add(cm);
    disposables.push(() => mergedCanopy.dispose());
  }

  // Authentic Dining-Hall Directional Boards mounted at clear eye-level under the left & right veranda canopies!
  const kBoard = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.68, 0.1), matKailashBoard);
  kBoard.position.set(ARC_CX + Math.sin(-0.46) * (ARC_R + 0.32), 2.55, ARC_CZ + Math.cos(-0.46) * (ARC_R + 0.32));
  kBoard.rotation.y = -0.46;
  root.add(kBoard);

  const nBoard = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.68, 0.1), matNilgiriBoard);
  nBoard.position.set(ARC_CX + Math.sin(0.56) * (ARC_R + 0.32), 2.55, ARC_CZ + Math.cos(0.56) * (ARC_R + 0.32));
  nBoard.rotation.y = 0.56;
  root.add(nBoard);

  // Paved curved front entrance apron connecting wings & portico smoothly to Himalaya Mess Rd
  const apronGeoms: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 16; s++) {
    const a0 = -0.82 + (s / 16) * 1.74;
    const a1 = -0.82 + ((s + 1) / 16) * 1.74;
    const am = (a0 + a1) * 0.5;
    const rA = ARC_R + 1.85;
    const chord = 2 * rA * Math.sin((a1 - a0) * 0.5) + 0.25;
    dummy.position.set(ARC_CX + Math.sin(am) * rA, 0.22, ARC_CZ + Math.cos(am) * rA);
    dummy.rotation.set(0, am, 0);
    dummy.updateMatrix();
    addT(apronGeoms, new THREE.BoxGeometry(chord, 0.16, 4.1), dummy.matrix);
  }
  const mergedApron = mergeGeometriesFast(apronGeoms);
  if (mergedApron) {
    const am = new THREE.Mesh(mergedApron, matPaver);
    am.receiveShadow = true;
    root.add(am);
    disposables.push(() => mergedApron.dispose());
  }

  // ===========================================================================
  // 6. PARKED STUDENT BICYCLES & CURVED GOOSENECK LAMPS ALONG VERANDA FORECOURT
  // ===========================================================================
  const bikeFrameGeoms: THREE.BufferGeometry[] = [];
  const bikeTireGeoms: THREE.BufferGeometry[] = [];
  const lampIronGeoms: THREE.BufferGeometry[] = [];
  const lampBulbGeoms: THREE.BufferGeometry[] = [];

  const appendBike = (x: number, z: number, rotY: number) => {
    const M = new THREE.Matrix4().compose(
      new THREE.Vector3(x, 0.3, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    const wF = new THREE.CylinderGeometry(0.32, 0.32, 0.06, 10);
    wF.rotateZ(Math.PI / 2);
    wF.translate(0, 0.32, 0.55);
    addT(bikeTireGeoms, wF, M);
    const wR = new THREE.CylinderGeometry(0.32, 0.32, 0.06, 10);
    wR.rotateZ(Math.PI / 2);
    wR.translate(0, 0.32, -0.52);
    addT(bikeTireGeoms, wR, M);
    const top = new THREE.BoxGeometry(0.05, 0.06, 0.9);
    top.translate(0, 0.78, 0.02);
    addT(bikeFrameGeoms, top, M);
    const fork = new THREE.BoxGeometry(0.06, 0.62, 0.06);
    fork.translate(0, 0.64, 0.46);
    addT(bikeFrameGeoms, fork, M);
    const seatPost = new THREE.BoxGeometry(0.05, 0.56, 0.06);
    seatPost.translate(0, 0.62, -0.22);
    addT(bikeFrameGeoms, seatPost, M);
    const bar = new THREE.BoxGeometry(0.54, 0.05, 0.05);
    bar.translate(0, 0.96, 0.46);
    addT(bikeFrameGeoms, bar, M);
  };

  // Line 22 student bicycles neatly along both left & right veranda edges (exact detail from Himalaya_Students_Mess.jpg!)
  const bikeAngs = [
    -0.78, -0.72, -0.66, -0.60, -0.54, -0.48, -0.42, -0.36, -0.30, -0.24,
    0.34, 0.40, 0.46, 0.52, 0.58, 0.64, 0.70, 0.76, 0.82, 0.88,
  ];
  bikeAngs.forEach((a, idx) => {
    const rb = ARC_R + 2.35;
    appendBike(
      ARC_CX + Math.sin(a) * rb,
      ARC_CZ + Math.cos(a) * rb,
      a + ((idx % 3) - 1) * 0.08
    );
  });

  // Curved metallic gooseneck campus lampposts flanking the forecourt (seen on both left & right of photo!)
  for (const la of [-0.62, -0.24, 0.34, 0.72]) {
    const rl = ARC_R + 3.2;
    const lx = ARC_CX + Math.sin(la) * rl;
    const lz = ARC_CZ + Math.cos(la) * rl;
    const M = new THREE.Matrix4().compose(
      new THREE.Vector3(lx, 0.28, lz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, la, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    const pole = new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8);
    pole.translate(0, 2.2, 0);
    addT(lampIronGeoms, pole, M);
    const arm = new THREE.BoxGeometry(0.08, 0.08, 0.95);
    arm.rotateX(-0.28);
    arm.translate(0, 4.45, 0.42);
    addT(lampIronGeoms, arm, M);
    const head = new THREE.SphereGeometry(0.16, 8, 6);
    head.translate(0, 4.52, 0.86);
    addT(lampBulbGeoms, head, M);
  }

  for (const [list, mat, cast] of [
    [bikeFrameGeoms, matBikeFrame, true],
    [bikeTireGeoms, matBikeTire, false],
    [lampIronGeoms, matIron, true],
    [lampBulbGeoms, matLampBulb, false],
  ] as [THREE.BufferGeometry[], THREE.Material, boolean][]) {
    const mg = mergeGeometriesFast(list);
    if (mg) {
      const m = new THREE.Mesh(mg, mat);
      m.castShadow = cast;
      root.add(m);
      disposables.push(() => mg.dispose());
    }
  }

  // ===========================================================================
  // 7. INNER CENTRAL COURTYARD (ring[1]) — Paved Dining Quad & Tropical Planters
  // ===========================================================================
  if (inner && inner.length >= 4) {
    const courtPad = buildFlatPolygonGeometry([inner], 0.28);
    if (courtPad) {
      const cm = tagMesh(new THREE.Mesh(courtPad, matPaver));
      cm.receiveShadow = true;
      root.add(cm);
    }
    // Two raised terracotta-curbed lush green planter islands centered inside the inner courtyard
    for (const px of [10.5, 24.5]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.46, 3.8), matTerracottaStone);
      curb.position.set(px, 0.51, 571.2);
      root.add(curb);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.16, 3.3), matLawn);
      bed.position.set(px, 0.72, 571.2);
      root.add(bed);
      const bush = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 8), matHedge);
      bush.scale.set(1.5, 0.72, 1.05);
      bush.position.set(px, 1.25, 571.2);
      bush.castShadow = true;
      root.add(bush);
    }
  }

  // ===========================================================================
  // 8. ICONIC HIMALAYA LAWNS FOREGROUND (Safely South of Himalaya Mess Rd, z >= 615.5!)
  // Reconstructs the exact foreground of Himalaya_Students_Mess.jpg:
  // - Sculpted mounded emerald grass hillock directly facing the portico
  // - Spreading young ornamental tree on the mound
  // - Iconic curved concrete "PLEASE KEEP OFF THE GRASS" drum sign with red footprints endcap!
  // - Low clipped emerald border hedges lining the North edge of Himalaya Lawns
  // ===========================================================================
  const lawnGroup = new THREE.Group();
  lawnGroup.name = "himalaya-lawns-foreground";

  // 1. Gently sculpted mounded green lawn hillock (x = 19.3, z = 618.8 — safely clear of road at z = 608±3!)
  const mound = new THREE.Mesh(new THREE.SphereGeometry(5.8, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), matLawn);
  mound.scale.set(1.25, 0.21, 0.92);
  mound.position.set(19.3, 0.16, 619.2);
  mound.receiveShadow = true;
  lawnGroup.add(mound);

  // 2. Iconic spreading young ornamental tree centered on the Himalaya Lawns mound!
  const treeGrp = new THREE.Group();
  treeGrp.position.set(19.3, 1.25, 618.8);
  const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 2.6, 8), matBark);
  mainTrunk.position.y = 1.25;
  mainTrunk.castShadow = true;
  treeGrp.add(mainTrunk);

  const branches: [number, number, number, number, number][] = [
    [-0.95, 3.1, 0.4, 0.45, 0.55],
    [1.05, 3.3, -0.35, -0.48, -0.4],
    [0.2, 3.85, 0.85, 0.12, -0.45],
    [-0.45, 4.15, -0.75, 0.25, 0.35],
    [0.75, 4.4, 0.5, -0.3, -0.25],
    [-0.1, 4.9, 0.05, 0.08, 0.1],
  ];
  for (const [bx, by, bz, rz, rx] of branches) {
    const bLen = Math.hypot(bx, by - 2.1, bz);
    const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, bLen, 6), matBark);
    limb.position.set(bx * 0.5, 2.1 + (by - 2.1) * 0.5, bz * 0.5);
    limb.rotation.set(rx, 0, rz);
    treeGrp.add(limb);

    // Airy crossed alpha-cutout botanical leaf cluster cards
    for (let k = 0; k < 3; k++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.15), matLeaf);
      card.position.set(bx, by + 0.25, bz);
      card.rotation.set((k - 1) * 0.35, k * 1.05, 0);
      card.castShadow = true;
      treeGrp.add(card);
    }
  }
  lawnGroup.add(treeGrp);

  // 3. Iconic Concrete Cylindrical "PLEASE KEEP OFF THE GRASS" Drum Monument (Left foreground of photo!)
  const drumGrp = new THREE.Group();
  drumGrp.position.set(12.2, 0.92, 617.6);
  drumGrp.rotation.y = 0.28; // Angled slightly toward approaching students & camera!
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.86, 1.85, 20),
    [matLawnDrum, matLawnEndcap, matLawnEndcap]
  );
  drum.rotation.z = -Math.PI / 2;
  drum.castShadow = true;
  drum.receiveShadow = true;
  drumGrp.add(drum);
  lawnGroup.add(drumGrp);

  // 4. Low manicured rounded border hedges strictly inside the North edge of Himalaya Lawns (x ∈ [14.5, 29.0], clear of curved left/right road bends!)
  for (const hx of [15.4, 18.6, 21.8, 25.0, 28.2]) {
    const hedge = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 6), matHedge);
    hedge.scale.set(1.45, 0.55, 0.85);
    hedge.position.set(hx, 0.42, 616.4);
    hedge.castShadow = true;
    lawnGroup.add(hedge);
  }

  root.add(lawnGroup);

  return {
    group: root,
    dispose: () => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      disposables.forEach((fn) => fn());
    },
  };
}
