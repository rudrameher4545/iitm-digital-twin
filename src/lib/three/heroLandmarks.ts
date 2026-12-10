/**
 * Photographically Grounded Hero Landmarks Builder
 *
 * Constructs recognizable architectural details for verified IIT Madras landmarks
 * anchored STRICTLY onto their real OSM geographic coordinates & footprints.
 *
 * Every visual feature is derived from verified references:
 * - Gajendra Circle: CC BY-SA photo (File:Gajedra Circle IITM.jpg)
 * - Main Gate: CC BY-SA photo (File:Facade of IIT Madras.jpg)
 * - Himalaya Mess: CC BY-SA photo (File:Himalaya Students Mess.jpg)
 * - Mandakini & Eastern Hostels: CC BY-SA May 2024 photo (File:Mandakini Mahanadi...)
 * - Biosciences / Biotech: CC BY-SA photo (File:Bhupat and Jyoti Mehta...)
 * - Open Air Theatre (OAT): OSM theatre:type=amphi polygon way/589416424
 * - Swimming Pool: OSM way/589416419
 * - Overhead Water Towers (Tank of 1974 + OHTs): OSM man_made=water_tower
 */

import * as THREE from "three";
import { wgs84ToLocal } from "../geo/projection";
import { buildFlatPolygonGeometry, geoPolygonToLocalRings } from "./geometryBuilders";
import {
  createBiosciencesMosaicTexture,
  createFeatheredPalmFrondTexture,
  createMainGatePlaqueTexture,
  createSolarPanelTexture,
} from "./pbrTextures";
import type { BuildingFeature, LandmarkFeature } from "../geo/types";

/** Compute oriented bounding box & principal angle of a local 2D polygon ring. */
export function computeFootprintOBB(ring: [number, number][]): {
  cx: number;
  cz: number;
  length: number;
  width: number;
  angle: number;
} {
  const pts = ring.slice(0, ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] ? -1 : undefined);
  let cx = 0, cz = 0;
  for (const p of pts) {
    cx += p[0];
    cz += p[1];
  }
  cx /= pts.length;
  cz /= pts.length;

  // Find longest edge to align OBB naturally with building's true architectural axis
  let bestAngle = 0;
  let longest = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > longest) {
      longest = len;
      bestAngle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    }
  }

  const cosA = Math.cos(-bestAngle);
  const sinA = Math.sin(-bestAngle);
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const [x, z] of pts) {
    const dx = x - cx;
    const dz = z - cz;
    const u = dx * cosA - dz * sinA;
    const v = dx * sinA + dz * cosA;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }

  return {
    cx,
    cz,
    length: Math.max(2, maxU - minU),
    width: Math.max(2, maxV - minV),
    angle: bestAngle,
  };
}

/** Build a smooth anatomical sculpted elephant silhouette (capsule torso, curved TubeGeometry trunk & ivory tusks, emerald/gold caparison). */
function createElephantSculpture(facingSign: number): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: "#43474d", roughness: 0.72, metalness: 0.08 });
  const clothMat = new THREE.MeshStandardMaterial({ color: "#19985a", roughness: 0.62 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: "#e6b333", roughness: 0.3, metalness: 0.55 });
  const tuskMat = new THREE.MeshStandardMaterial({ color: "#f6f1e4", roughness: 0.28 });

  // Smooth rounded anatomical torso (horizontal capsule)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.76, 1.25, 8, 16), stoneMat);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(0.95, 1.0, 1.05);
  torso.position.set(0, 1.72, 0);
  torso.castShadow = true;
  g.add(torso);

  // Draped emerald ceremonial caparison cloth + golden border trim (verified in Gajedra_Circle_IITM.jpg)
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.81, 0.84, 1.15, 16, 1, false, 0, Math.PI), clothMat);
  cloth.rotation.z = Math.PI / 2;
  cloth.rotation.y = Math.PI / 2;
  cloth.position.set(0, 1.78, 0.04);
  g.add(cloth);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.12, 1.16), goldTrimMat);
  trim.position.set(0, 1.38, 0.04);
  g.add(trim);

  // 4 rounded columnar legs with feet
  const legGeom = new THREE.CylinderGeometry(0.24, 0.28, 1.35, 10);
  for (const lx of [-0.44, 0.44]) {
    for (const lz of [-0.66, 0.68]) {
      const leg = new THREE.Mesh(legGeom, stoneMat);
      leg.position.set(lx, 0.68, lz);
      leg.castShadow = true;
      g.add(leg);
    }
  }

  // Smooth domed head & forehead
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.68, 14, 12), stoneMat);
  head.scale.set(0.92, 1.06, 0.96);
  head.position.set(0, 2.08, 1.24);
  head.castShadow = true;
  g.add(head);

  // Sculpted broad African/Indian elephant ears
  const earGeom = new THREE.SphereGeometry(0.55, 10, 8);
  earGeom.scale(0.16, 1.15, 0.85);
  for (const ex of [-0.66, 0.66]) {
    const ear = new THREE.Mesh(earGeom, stoneMat);
    ear.position.set(ex, 2.04, 1.08);
    ear.rotation.y = ex > 0 ? -0.35 : 0.35;
    ear.castShadow = true;
    g.add(ear);
  }

  // Smooth gracefully curving trunk (CatmullRom TubeGeometry)
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.92, 1.72),
    new THREE.Vector3(0, 1.48, 1.96),
    new THREE.Vector3(0, 0.92, 1.88),
    new THREE.Vector3(0, 0.56, 2.05),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.16, 8, false), stoneMat);
  trunk.castShadow = true;
  g.add(trunk);

  // Gracefully curving ivory tusks
  for (const side of [-1, 1]) {
    const tuskCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.26, 1.74, 1.66),
      new THREE.Vector3(side * 0.34, 1.54, 2.04),
      new THREE.Vector3(side * 0.38, 1.68, 2.38),
    ]);
    const tusk = new THREE.Mesh(new THREE.TubeGeometry(tuskCurve, 10, 0.055, 6, false), tuskMat);
    g.add(tusk);
  }

  g.scale.setScalar(1.06);
  if (facingSign < 0) g.rotation.y = Math.PI;
  return g;
}

/** Build Gajendra Circle iconic fountain & twin-elephant roundabout monument at exact OSM coordinates. */
export function buildGajendraCircleMonument(landmarks: LandmarkFeature[]): THREE.Group | null {
  const islandFeat = landmarks.find((l) => l.properties.id === "landmark-gajendra-circle-island");
  if (!islandFeat || islandFeat.geometry.type !== "Polygon") return null;

  const rings = geoPolygonToLocalRings(islandFeat.geometry.coordinates);
  const { cx, cz, length, width } = computeFootprintOBB(rings[0]);
  const radius = Math.max(5.5, (length + width) * 0.25);

  const group = new THREE.Group();
  group.position.set(cx, 0.48, cz);
  group.name = "hero-gajendra-circle";

  // Black-and-white striped roundabout curb ring (verified from Gajedra_Circle_IITM.jpg)
  const segs = 32;
  const whiteMat = new THREE.MeshStandardMaterial({ color: "#f0ede6", roughness: 0.7 });
  const blackMat = new THREE.MeshStandardMaterial({ color: "#282b30", roughness: 0.8 });
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const am = (a0 + a1) * 0.5;
    const segLen = radius * (a1 - a0);
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(segLen * 1.02, 0.42, 0.55),
      i % 2 === 0 ? whiteMat : blackMat
    );
    curb.position.set(Math.cos(am) * radius, 0.21, Math.sin(am) * radius);
    curb.rotation.y = -am + Math.PI / 2;
    group.add(curb);
  }

  // Lush circular lawn + manicured hedge ring
  const lawn = new THREE.Mesh(
    new THREE.CylinderGeometry(radius - 0.25, radius - 0.2, 0.34, 28),
    new THREE.MeshStandardMaterial({ color: "#4e7c3d", roughness: 0.92 })
  );
  lawn.position.y = 0.17;
  lawn.receiveShadow = true;
  group.add(lawn);

  const hedge = new THREE.Mesh(
    new THREE.TorusGeometry(radius - 1.35, 0.75, 8, 28),
    new THREE.MeshStandardMaterial({ color: "#3b6b2f", roughness: 0.9 })
  );
  hedge.rotation.x = Math.PI / 2;
  hedge.position.y = 0.72;
  hedge.castShadow = true;
  group.add(hedge);

  // Central fluted white pedestal & double-tier scalloped lotus fountain (white + blush-pink rim)
  const fountainWhite = new THREE.MeshStandardMaterial({ color: "#f2f0ec", roughness: 0.45 });
  const fountainPink = new THREE.MeshStandardMaterial({ color: "#f0b8cb", roughness: 0.45 });
  const waterMat = new THREE.MeshStandardMaterial({ color: "#4aa6c8", roughness: 0.18, metalness: 0.2 });

  const basePed = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 1.85, 18), fountainWhite);
  basePed.position.y = 1.1;
  basePed.castShadow = true;
  group.add(basePed);

  const bowl1 = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 1.35, 1.15, 20), fountainWhite);
  bowl1.position.y = 2.55;
  bowl1.castShadow = true;
  group.add(bowl1);

  const rim1 = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.22, 8, 24), fountainPink);
  rim1.rotation.x = Math.PI / 2;
  rim1.position.y = 3.12;
  group.add(rim1);

  const pool1 = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 0.08, 20), waterMat);
  pool1.position.y = 3.06;
  group.add(pool1);

  const bowl2 = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.45, 0.85, 16), fountainWhite);
  bowl2.position.y = 3.65;
  group.add(bowl2);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), fountainPink);
  finial.position.y = 4.25;
  group.add(finial);

  // Twin iconic sculpted elephants facing opposite directions (North-South axis along Bonn/Hostel Ave)
  const e1 = createElephantSculpture(1);
  e1.position.set(0, 0.34, 3.15);
  group.add(e1);

  const e2 = createElephantSculpture(-1);
  e2.position.set(0, 0.34, -3.15);
  group.add(e2);

  // Three iconic tall Royal Palms with realistic feathered alpha-cutout fronds (verified from Gajedra_Circle_IITM.jpg)
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: "#7f6f5d", roughness: 0.92 });
  const palmFrondTex = createFeatheredPalmFrondTexture();
  const palmFrondMat = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    color: "#7fb05b",
    alphaTest: 0.36,
    roughness: 0.76,
    side: THREE.DoubleSide,
  });
  for (const [px, pz, ph] of [
    [-3.8, -1.8, 11.8],
    [3.9, 1.4, 10.5],
    [-2.4, 3.6, 9.8],
  ]) {
    const pGrp = new THREE.Group();
    pGrp.position.set(px, 0.3, pz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, ph, 8), palmTrunkMat);
    trunk.position.y = ph * 0.5;
    trunk.castShadow = true;
    pGrp.add(trunk);

    // 10 curved arched feathered palm frond blades per royal palm
    for (let f = 0; f < 10; f++) {
      const a = (f / 10) * Math.PI * 2;
      const upper = f % 2 === 0;
      const fg = new THREE.PlaneGeometry(2.1, 3.9, 1, 4);
      const fp = fg.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < fp.count; k++) {
        const vx = fp.getX(k);
        const t = (fp.getY(k) + 1.95) / 3.9;
        const fwd = t * 3.8;
        const ay = upper
          ? Math.sin(t * Math.PI * 0.85) * 1.25 - t * t * 0.85
          : Math.sin(t * Math.PI * 0.72) * 0.7 - t * t * 1.4;
        fp.setXYZ(k, vx, ay - Math.abs(vx) * 0.14, fwd);
      }
      fg.computeVertexNormals();
      const frondMesh = new THREE.Mesh(fg, palmFrondMat);
      frondMesh.position.y = ph - 0.15;
      frondMesh.rotation.y = a;
      frondMesh.castShadow = true;
      pGrp.add(frondMesh);
    }
    group.add(pGrp);
  }

  return group;
}

/**
 * Build the iconic IIT Madras Main Gate complex positioned accurately on the
 * central median island (731.0, -1538.0) BETWEEN the In-Gate (x=739.6) and
 * Out-Gate (x=722.5) lanes facing Sardar Patel Road (verified from Facade_of_IIT_Madras.jpg).
 */
export function buildMainGateMonument(landmarks: LandmarkFeature[]): THREE.Group | null {
  const gate = landmarks.find((l) => l.properties.osm_id === "node/268789828");
  if (!gate || gate.geometry.type !== "Point") return null;

  const group = new THREE.Group();
  // Exact median center between OSM In-Gate (way/24730643, x=739.6) & Out-Gate (way/1190297004, x=722.5)
  group.position.set(731.0, 0.42, -1538.0);
  group.rotation.y = 0.0; // Faces straight North toward Sardar Patel Road (z = -1559)
  group.name = "hero-main-gate";

  const maroonGranite = new THREE.MeshStandardMaterial({ color: "#582421", roughness: 0.34, metalness: 0.16 });
  const plaqueTex = createMainGatePlaqueTexture();
  const plaqueMat = new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.32, metalness: 0.25 });
  const creamStone = new THREE.MeshStandardMaterial({ color: "#f0eadc", roughness: 0.62 });
  const redFrieze = new THREE.MeshStandardMaterial({ color: "#9c2f24", roughness: 0.52 });
  const darkRoof = new THREE.MeshStandardMaterial({ color: "#5e666e", roughness: 0.55, metalness: 0.22 });
  const ironMat = new THREE.MeshStandardMaterial({ color: "#23262a", roughness: 0.45, metalness: 0.65 });
  const goldMat = new THREE.MeshStandardMaterial({ color: "#dfa834", roughness: 0.28, metalness: 0.72 });
  const whiteCurb = new THREE.MeshStandardMaterial({ color: "#f0ece3", roughness: 0.72 });
  const blackCurb = new THREE.MeshStandardMaterial({ color: "#25282c", roughness: 0.78 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: "#34632b", roughness: 0.9 });
  const bushLightMat = new THREE.MeshStandardMaterial({ color: "#4c7f3b", roughness: 0.88 });
  const glassBoothMat = new THREE.MeshStandardMaterial({ color: "#2a3e4d", roughness: 0.14, metalness: 0.42 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: "#c92b24", roughness: 0.45 });

  // 1. Landscaped Central Median Island with Black-and-White Striped Kerbs (between the two lanes!)
  const medW = 9.4;
  const medD = 11.0;
  const medLawn = new THREE.Mesh(new THREE.BoxGeometry(medW - 0.5, 0.42, medD - 0.5), bushLightMat);
  medLawn.position.set(0, 0.21, 0.5);
  medLawn.receiveShadow = true;
  group.add(medLawn);

  // Black-and-white striped kerb blocks along front (North) & sides of median
  for (let i = 0; i < 10; i++) {
    const cx = -medW * 0.5 + 0.47 + i * (medW / 10);
    const kerb = new THREE.Mesh(
      new THREE.BoxGeometry(medW / 10 - 0.02, 0.46, 0.42),
      i % 2 === 0 ? whiteCurb : blackCurb
    );
    kerb.position.set(cx, 0.23, -medD * 0.5 + 0.5);
    group.add(kerb);
  }

  // Ornamental black wrought-iron fence & golden lamp finials fronting the median (from Facade_of_IIT_Madras.jpg)
  const fenceRail = new THREE.Mesh(new THREE.BoxGeometry(medW - 0.4, 0.1, 0.1), ironMat);
  fenceRail.position.set(0, 1.05, -medD * 0.5 + 0.55);
  group.add(fenceRail);
  for (let i = -4; i <= 4; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 6), ironMat);
    post.position.set(i * 1.05, 0.85, -medD * 0.5 + 0.55);
    group.add(post);
    const finial = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 12), goldMat);
    finial.position.set(i * 1.05, 1.38, -medD * 0.5 + 0.55);
    group.add(finial);
  }

  // Sculpted layered hedge mound directly in front of the granite nameplate
  const frontHedge = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.85, 2.2), hedgeMat);
  frontHedge.position.set(0, 0.72, -2.5);
  frontHedge.castShadow = true;
  group.add(frontHedge);

  // 2. Central Iconic Polished Maroon-Granite Emblem Pylon Wall
  const pylon = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.4, 1.35), [
    maroonGranite,
    maroonGranite,
    maroonGranite,
    maroonGranite,
    plaqueMat,
    plaqueMat,
  ]);
  pylon.position.set(0, 2.55, 0);
  pylon.castShadow = true;
  group.add(pylon);

  // Stepped cream classical side pilasters, red frieze, cream cornice & sloped grey pediment
  for (const sx of [-3.95, 3.95]) {
    const sidePil = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.5, 1.55), creamStone);
    sidePil.position.set(sx, 2.55, 0);
    sidePil.castShadow = true;
    group.add(sidePil);
  }
  const frieze = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.34, 1.55), redFrieze);
  frieze.position.set(0, 4.78, 0);
  group.add(frieze);
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.45, 1.78), creamStone);
  cornice.position.set(0, 5.12, 0);
  group.add(cornice);
  const pediment = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.55, 1.58), darkRoof);
  pediment.position.set(0, 5.58, 0);
  group.add(pediment);

  // Ornamental potted fan palms flanking the maroon pylon (verified from Facade_of_IIT_Madras.jpg)
  const palmFrondTex = createFeatheredPalmFrondTexture();
  const palmMat = new THREE.MeshStandardMaterial({
    map: palmFrondTex,
    color: "#6ca14c",
    alphaTest: 0.35,
    side: THREE.DoubleSide,
  });
  for (const fx of [-4.2, 4.2]) {
    const fGrp = new THREE.Group();
    fGrp.position.set(fx, 0.45, -1.35);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), palmMat);
      blade.position.set(Math.sin(a) * 0.65, 1.4, Math.cos(a) * 0.65);
      blade.rotation.y = a;
      blade.rotation.x = 0.45;
      fGrp.add(blade);
    }
    group.add(fGrp);
  }

  // 3. Four Monumental Gate Pillars framing Out-Gate (left, x=-8.5) and In-Gate (right, x=+8.6)
  // Plus open black wrought-iron swing gates & striped red/white boom barrier arms!
  const pillarXs = [-12.6, -4.9, 4.9, 12.6];
  for (const px of pillarXs) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.6, 1.65), creamStone);
    base.position.set(px, 0.3, 0);
    group.add(base);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.35, 3.8, 1.35), maroonGranite);
    shaft.position.set(px, 2.3, 0);
    shaft.castShadow = true;
    group.add(shaft);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.36, 1.78), creamStone);
    cap.position.set(px, 4.32, 0);
    group.add(cap);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 10),
      new THREE.MeshStandardMaterial({ color: "#fff8df", emissive: "#ffe49a", emissiveIntensity: 0.65 })
    );
    lamp.position.set(px, 4.78, 0);
    group.add(lamp);
  }

  // Open Wrought-Iron Swing Gate Leaves folded gracefully inward beside each lane
  const buildGateLeaf = (xPos: number, dirZ: number) => {
    const leaf = new THREE.Group();
    leaf.position.set(xPos, 0, dirZ * 0.4);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 3.4), ironMat);
    topBar.position.set(0, 2.35, dirZ * 1.7);
    leaf.add(topBar);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 3.4), ironMat);
    botBar.position.set(0, 0.45, dirZ * 1.7);
    leaf.add(botBar);
    for (let b = 0; b < 8; b++) {
      const picket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 0.08), ironMat);
      picket.position.set(0, 1.4, dirZ * (0.25 + b * 0.43));
      leaf.add(picket);
    }
    return leaf;
  };
  group.add(buildGateLeaf(-11.8, 1));
  group.add(buildGateLeaf(-5.7, 1));
  group.add(buildGateLeaf(5.7, 1));
  group.add(buildGateLeaf(11.8, 1));

  // 4. Twin Security Guard Cabins & Striped Boom Barriers flanking In-Gate & Out-Gate
  for (const side of [-1, 1]) {
    const cabin = new THREE.Group();
    cabin.position.set(side * 15.2, 0, 2.6);
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.9, 4.2), creamStone);
    body.position.y = 1.45;
    body.castShadow = true;
    cabin.add(body);
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(3.72, 1.15, 2.8), glassBoothMat);
    winBand.position.y = 1.85;
    cabin.add(winBand);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 5.0), redFrieze);
    roof.position.y = 3.05;
    roof.castShadow = true;
    cabin.add(roof);
    group.add(cabin);

    // Striped Red/White Automated Boom Barrier Arm (angled slightly open for traffic)
    const barrierPost = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.25, 0.42), redStripeMat);
    barrierPost.position.set(side * 12.1, 0.62, 3.4);
    group.add(barrierPost);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.12), whiteCurb);
    arm.position.set(side * 9.5, 1.45, 3.4);
    arm.rotation.z = side > 0 ? -0.18 : 0.18;
    group.add(arm);
    for (let st = -2; st <= 2; st++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.14), redStripeMat);
      band.position.set(side * (9.5 + st * 1.05), 1.45 - st * 0.18, 3.4);
      band.rotation.z = side > 0 ? -0.18 : 0.18;
      group.add(band);
    }
  }

  return group;
}

/**
 * Build realistic IIT Madras Secondary Campus Gatehouses (Velachery Gate & Taramani Gate)
 * strictly aligned onto their verified OSM road centerlines & bearings.
 */
export function buildSecondaryCampusGates(): THREE.Group {
  const root = new THREE.Group();
  root.name = "secondary-campus-gates";

  const maroonGranite = new THREE.MeshStandardMaterial({ color: "#582421", roughness: 0.38, metalness: 0.15 });
  const creamStone = new THREE.MeshStandardMaterial({ color: "#efe9dc", roughness: 0.65 });
  const redFrieze = new THREE.MeshStandardMaterial({ color: "#9c2f24", roughness: 0.52 });
  const ironMat = new THREE.MeshStandardMaterial({ color: "#23262a", roughness: 0.45, metalness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: "#2b3f4e", roughness: 0.15, metalness: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: "#dfa834", roughness: 0.3, metalness: 0.65 });
  const lampMat = new THREE.MeshStandardMaterial({ color: "#fff8df", emissive: "#ffe49a", emissiveIntensity: 0.6 });

  const gates: { name: string; x: number; z: number; rotY: number; span: number; id: string }[] = [
    // Velachery Gate: Alumni Avenue way/1579162468 runs ~N-S (ang 94.6° -> road axis along Z)
    { name: "Velachery Gate", x: -1358.0, z: 444.1, rotY: 0.08, span: 9.2, id: "landmark-node14107890266" },
    // Taramani Gate: way/1095084834 runs at -119.5°
    { name: "Taramani Gate", x: 319.5, z: 900.3, rotY: 0.52, span: 7.4, id: "landmark-node3405085748" },
  ];

  for (const cfg of gates) {
    const g = new THREE.Group();
    g.position.set(cfg.x, 0.42, cfg.z);
    g.rotation.y = cfg.rotY;
    g.userData.landmarkId = cfg.id;

    const half = cfg.span * 0.5 + 0.9;
    // Twin monumental IITM maroon-and-cream entrance pillars
    for (const sx of [-half, half]) {
      const pBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 1.6), creamStone);
      pBase.position.set(sx, 0.28, 0);
      g.add(pBase);
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.3, 4.6, 1.3), maroonGranite);
      shaft.position.set(sx, 2.6, 0);
      shaft.castShadow = true;
      g.add(shaft);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.38, 1.75), creamStone);
      cap.position.set(sx, 5.05, 0);
      g.add(cap);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), lampMat);
      lamp.position.set(sx, 5.5, 0);
      g.add(lamp);
    }

    // Overhead IITM Entrance Portal Arch Beam spanning the road
    const beam = new THREE.Mesh(new THREE.BoxGeometry(cfg.span + 2.6, 0.85, 0.95), maroonGranite);
    beam.position.set(0, 5.2, 0);
    beam.castShadow = true;
    g.add(beam);
    const beamTrim = new THREE.Mesh(new THREE.BoxGeometry(cfg.span + 2.8, 0.2, 1.1), creamStone);
    beamTrim.position.set(0, 5.68, 0);
    g.add(beamTrim);
    const goldStrip = new THREE.Mesh(new THREE.BoxGeometry(cfg.span * 0.62, 0.24, 1.02), goldMat);
    goldStrip.position.set(0, 5.2, 0);
    g.add(goldStrip);

    // Open black wrought-iron gate leaves folded neatly along inner curbs
    for (const side of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 3.2), ironMat);
      bar.position.set(side * (half - 0.85), 1.25, -1.8);
      g.add(bar);
    }

    // Security Guard Cabin beside the gate + boom barrier arm
    const cabin = new THREE.Group();
    cabin.position.set(half + 2.6, 0, -1.8);
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 3.6), creamStone);
    body.position.y = 1.4;
    body.castShadow = true;
    cabin.add(body);
    const win = new THREE.Mesh(new THREE.BoxGeometry(3.32, 1.1, 2.4), glassMat);
    win.position.y = 1.8;
    cabin.add(win);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.34, 4.4), redFrieze);
    roof.position.y = 2.95;
    roof.castShadow = true;
    cabin.add(roof);
    g.add(cabin);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(cfg.span * 0.55, 0.14, 0.12), creamStone);
    arm.position.set(half - cfg.span * 0.28, 1.25, -1.6);
    arm.rotation.z = -0.14;
    g.add(arm);

    root.add(g);
  }

  return root;
}

/** Build all custom footprint-locked architectural hero enhancements (OAT, Swimming Pool, OHTs, Mandakini towers, Himalaya portico, Biosciences mosaic, Workshop sawtooth roof, Eastern Hostel pavilions). */
export function buildHeroArchitecturalAddons(
  buildings: BuildingFeature[],
  showDetails: boolean
): { group: THREE.Group; interactiveMeshes: { mesh: THREE.Object3D; buildingId: string }[] } {
  const root = new THREE.Group();
  root.name = "hero-architectural-addons";
  const interactiveMeshes: { mesh: THREE.Object3D; buildingId: string }[] = [];

  for (const feat of buildings) {
    const p = feat.properties;
    const rings = geoPolygonToLocalRings(feat.geometry.coordinates);
    if (!rings.length || rings[0].length < 4) continue;
    const obb = computeFootprintOBB(rings[0]);

    // 1. Open Air Theatre (OAT — stepped Roman-style amphitheatre inside verified OSM footprint!)
    if (p.architectural_style === "iitm_amphitheatre") {
      const oatGroup = new THREE.Group();
      const baseFloor = buildFlatPolygonGeometry(rings, 0.25);
      if (baseFloor) {
        const floorMesh = new THREE.Mesh(
          baseFloor,
          new THREE.MeshStandardMaterial({ color: "#c5bcad", roughness: 0.88 })
        );
        floorMesh.receiveShadow = true;
        floorMesh.userData.buildingId = p.id;
        oatGroup.add(floorMesh);
        interactiveMeshes.push({ mesh: floorMesh, buildingId: p.id });
      }

      // Stepped tiered amphitheatre seating & perimeter wall strictly scaled to OAT footprint OBB
      const tierGroup = new THREE.Group();
      tierGroup.position.set(obb.cx, 0.25, obb.cz);
      tierGroup.rotation.y = -obb.angle;

      const rOuter = Math.min(obb.length, obb.width) * 0.46;
      const tierMat = new THREE.MeshStandardMaterial({ color: "#d8cfc0", roughness: 0.85 });
      const seatMat = new THREE.MeshStandardMaterial({ color: "#b6aa98", roughness: 0.88 });
      const stageMat = new THREE.MeshStandardMaterial({ color: "#8c3d30", roughness: 0.72 });

      for (let t = 0; t < 6; t++) {
        const r = rOuter * (0.45 + (t / 6) * 0.55);
        const h = 1.0 + t * 1.15;
        const ringGeom = new THREE.CylinderGeometry(r, r + 0.6, h, 28, 1, true, -Math.PI * 0.72, Math.PI * 1.44);
        const tierMesh = new THREE.Mesh(ringGeom, t % 2 === 0 ? tierMat : seatMat);
        tierMesh.position.y = h * 0.5;
        tierMesh.material.side = THREE.DoubleSide;
        tierMesh.castShadow = true;
        tierMesh.receiveShadow = true;
        tierMesh.userData.buildingId = p.id;
        tierGroup.add(tierMesh);
      }

      // Proscenium stage & iconic OAT movie screen / backdrop wall
      const stage = new THREE.Mesh(new THREE.BoxGeometry(rOuter * 0.42, 1.3, rOuter * 0.95), stageMat);
      stage.position.set(-rOuter * 0.62, 0.65, 0);
      stage.castShadow = true;
      stage.userData.buildingId = p.id;
      tierGroup.add(stage);

      const screenWall = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 7.5, rOuter * 0.78),
        new THREE.MeshStandardMaterial({ color: "#ebe6dc", roughness: 0.7 })
      );
      screenWall.position.set(-rOuter * 0.78, 4.1, 0);
      screenWall.castShadow = true;
      screenWall.userData.buildingId = p.id;
      tierGroup.add(screenWall);

      oatGroup.add(tierGroup);
      root.add(oatGroup);
      continue;
    }

    // 2. IIT Madras Swimming Pool (verified OSM footprint -> concrete deck + turquoise 50m Olympic basin + lane lines)
    if (p.architectural_style === "iitm_swimming_pool") {
      const poolGroup = new THREE.Group();
      const deck = buildFlatPolygonGeometry(rings, 0.45);
      if (deck) {
        const deckMesh = new THREE.Mesh(
          deck,
          new THREE.MeshStandardMaterial({ color: "#dcd5c9", roughness: 0.82 })
        );
        deckMesh.receiveShadow = true;
        deckMesh.userData.buildingId = p.id;
        poolGroup.add(deckMesh);
        interactiveMeshes.push({ mesh: deckMesh, buildingId: p.id });
      }
      const waterBox = new THREE.Mesh(
        new THREE.BoxGeometry(obb.length * 0.76, 0.3, obb.width * 0.68),
        new THREE.MeshStandardMaterial({ color: "#2b9fd6", roughness: 0.16, metalness: 0.12 })
      );
      waterBox.position.set(obb.cx, 0.48, obb.cz);
      waterBox.rotation.y = -obb.angle;
      waterBox.userData.buildingId = p.id;
      poolGroup.add(waterBox);

      // White swimming lane markers
      const laneMat = new THREE.MeshBasicMaterial({ color: "#e5f6ff" });
      for (let l = -3; l <= 3; l++) {
        const lane = new THREE.Mesh(new THREE.BoxGeometry(obb.length * 0.74, 0.04, 0.16), laneMat);
        const offset = l * (obb.width * 0.085);
        lane.position.set(
          obb.cx - Math.sin(obb.angle) * offset,
          0.65,
          obb.cz + Math.cos(obb.angle) * offset
        );
        lane.rotation.y = -obb.angle;
        poolGroup.add(lane);
      }
      root.add(poolGroup);
      continue;
    }

    // 3. Elevated Overhead Water Towers (Tank of 1974 + Campus OHTs — verified from Hostels_East_IIT_Madras_Jun23_A7C_05191.jpg)
    // Authentic single fluted cylindrical central shaft flaring smoothly into wide concrete mushroom reservoir bowl + central cupola
    if (p.category === "utility" && p.height_m >= 15) {
      const ohtGroup = new THREE.Group();
      ohtGroup.position.set(obb.cx, 0, obb.cz);
      const r = Math.min(8.2, Math.max(4.8, Math.min(obb.length, obb.width) * 0.42));
      const concrete = new THREE.MeshStandardMaterial({ color: "#cfc9be", roughness: 0.86 });
      const concreteDark = new THREE.MeshStandardMaterial({ color: "#b6afa4", roughness: 0.84 });

      // Wide reinforced-concrete base collar + central fluted pedestal shaft
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.46, r * 0.56, 1.8, 16), concreteDark);
      plinth.position.y = 0.9;
      plinth.castShadow = true;
      ohtGroup.add(plinth);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.34, r * 0.42, 11.4, 16), concrete);
      shaft.position.y = 6.9;
      shaft.castShadow = true;
      shaft.userData.buildingId = p.id;
      ohtGroup.add(shaft);

      // Smooth conical underside flare transitioning from shaft into wide bowl
      const flare = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 0.34, 3.2, 24), concreteDark);
      flare.position.y = 13.8;
      flare.castShadow = true;
      flare.userData.buildingId = p.id;
      ohtGroup.add(flare);

      // Main cylindrical elevated concrete reservoir wall + recessed cornice band
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.98, 3.4, 24), concrete);
      tank.position.y = 17.0;
      tank.castShadow = true;
      tank.userData.buildingId = p.id;
      ohtGroup.add(tank);
      interactiveMeshes.push({ mesh: tank, buildingId: p.id });

      // Gently domed roof slab + central ventilation/access cupola
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.38, r * 1.03, 1.35, 24), concreteDark);
      dome.position.y = 19.35;
      ohtGroup.add(dome);

      const cupola = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.22, 1.25, 14), concrete);
      cupola.position.y = 20.5;
      ohtGroup.add(cupola);

      root.add(ohtGroup);
      continue;
    }

    if (!showDetails) continue;

    // (Note: Mandakini Hostel & Eastern Modular Hostels are now rendered with full photographic detail in hostelArchitecture.ts)

    // (Note: Himalaya Mess is now rendered as a full photographically grounded bespoke landmark in himalayaMess.ts!)

    // 6. Biosciences / Department of Biotechnology: stepped concrete monolith + authentic blue/white ceramic DNA mosaic panel
    if (p.osm_id === "way/220320701") {
      const bGroup = new THREE.Group();
      bGroup.position.set(obb.cx, 0, obb.cz);
      bGroup.rotation.y = -obb.angle;
      const spineMat = new THREE.MeshStandardMaterial({ color: "#8d8389", roughness: 0.72 });
      const mosaicTex = createBiosciencesMosaicTexture();
      const mosaicMat = new THREE.MeshStandardMaterial({
        map: mosaicTex,
        roughness: 0.28,
        metalness: 0.12,
      });
      const h = p.height_m;
      const spine = new THREE.Mesh(
        new THREE.BoxGeometry(obb.length * 0.28, h + 3.4, obb.width * 0.54),
        spineMat
      );
      spine.position.set(0, (h + 3.4) * 0.5, 0);
      spine.castShadow = true;
      bGroup.add(spine);

      const mosaic = new THREE.Mesh(
        new THREE.BoxGeometry(obb.length * 0.16, h * 0.48, obb.width * 0.57),
        mosaicMat
      );
      mosaic.position.set(0, h * 0.48, 0);
      bGroup.add(mosaic);
      root.add(bGroup);
    }

    // (Note: Eastern 5-storey modular hostel pyramidal stairwell roof pavilions & solar heaters are now built in hostelArchitecture.ts)

    // 8. Central Workshop: industrial sawtooth / ridged metallic north-light shed roof bays
    if (p.roof_shape === "industrial_shed") {
      const wGroup = new THREE.Group();
      wGroup.position.set(obb.cx, p.height_m, obb.cz);
      wGroup.rotation.y = -obb.angle;
      const metalMat = new THREE.MeshStandardMaterial({ color: "#8e969c", roughness: 0.52, metalness: 0.3 });
      const bayCount = Math.max(3, Math.floor(obb.length / 16));
      const bayL = (obb.length * 0.92) / bayCount;
      for (let i = 0; i < bayCount; i++) {
        const ridge = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, bayL * 0.48, obb.width * 0.88, 3),
          metalMat
        );
        ridge.rotation.x = Math.PI / 2;
        ridge.position.set(-obb.length * 0.46 + bayL * (i + 0.5), 1.4, 0);
        ridge.scale.set(1, 1, 0.35);
        wGroup.add(ridge);
      }
      root.add(wGroup);
    }

    // 9. Tall Academic / Admin Towers (>= 5 levels): crisp rooftop stairwell, mechanical penthouses & GRIHA solar PV arrays
    if (
      p.hero_landmark &&
      p.levels >= 5 &&
      p.osm_id !== "relation/19968587" &&
      p.osm_id !== "way/220320701"
    ) {
      const tGrp = new THREE.Group();
      tGrp.position.set(obb.cx, p.height_m, obb.cz);
      tGrp.rotation.y = -obb.angle;

      const pent = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(12, obb.length * 0.24), 2.8, Math.min(8, obb.width * 0.26)),
        new THREE.MeshStandardMaterial({ color: p.roof_color || "#a69e94", roughness: 0.78 })
      );
      pent.position.set(0, 1.4, 0);
      pent.castShadow = true;
      tGrp.add(pent);

      // Tilted rooftop solar photovoltaic panels strictly on rectangular roofs (fill ratio > 0.72) so panels never overhang irregular roof edges
      const fillRatio = p.footprint_area_m2 / Math.max(1, obb.length * obb.width);
      if (!p.has_courtyard && fillRatio > 0.72 && obb.length > 26 && obb.width > 12) {
        const solarTex = createSolarPanelTexture();
        const solarMat = new THREE.MeshStandardMaterial({
          map: solarTex,
          roughness: 0.22,
          metalness: 0.42,
        });
        for (const sx of [-obb.length * 0.24, obb.length * 0.24]) {
          const panel = new THREE.Mesh(
            new THREE.BoxGeometry(Math.min(8.5, obb.length * 0.2), 0.16, Math.min(5.2, obb.width * 0.36)),
            solarMat
          );
          panel.position.set(sx, 0.72, 0);
          panel.rotation.x = 0.22;
          tGrp.add(panel);
        }
      }
      root.add(tGrp);
    }
  }

  return { group: root, interactiveMeshes };
}
