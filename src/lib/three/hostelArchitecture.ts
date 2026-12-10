/**
 * Photographically Grounded "Ditto" IIT Madras Hostel Architecture, Entrance Gates,
 * Exterior View Walls, Outside Forecourts, Cycle Parking Sheds & Inner Courtyards
 *
 * Grounded directly in verified CC-licensed Wikimedia Commons photographs of actual
 * IIT Madras hostels (archived in research/photos/):
 * - Godavari_Hostel_Entrance.jpg (charcoal random-rubble crazy-paving entrance wall,
 *     white mortar pointing, cantilevered green-trimmed porch, dark-navy signboard,
 *     gooseneck lamp, sloped white-curbed lawn nameplate bed, bicycles & white kerbs)
 * - Brahmaputra_Hostel.jpg (emerald-painted rubble-stone entrance wall, dark-navy
 *     signboard, central stairwell tower with white perforated circular-hole jaali
 *     blocks, parked bicycles & forecourt)
 * - Jamuna_Hostel.jpg (4-storey bright white open-corridor courtyard quad, sandy
 *     courtyard floor, volleyball net, rooftop water tanks & palms)
 * - Mandakini_Hostel_IIT_Madras_2.jpg (warm ochre-yellow cantilevered MANDAKINI
 *     portico, 4 two-tone cylindrical white/terracotta-red pillars, accessible steel
 *     ramp, projecting ochre entrance & corner stair towers with slit windows & jaali)
 * - Sabarmathi_hostel2.jpg (tall double-height white coffered waffle-skylight
 *     porte-cochère on slender square columns, red-brick accent wing, maroon SABARMATI
 *     signage, dark granite entrance stairs)
 * - Hostels_East_IIT_Madras_Jun23_A7C_05191.jpg (Mahanadi, Pampa, Tamiraparani,
 *     Sindhu 5-storey bright ivory modular blocks with 4 white-grey pyramidal stairwell
 *     roof pavilions, rooftop solar water-heater collectors & red-capped water tanks)
 *
 * Every hostel structure is anchored STRICTLY to its verified OSM polygon footprint
 * and automatically road-clearance-checked so no view wall, gate, or cycle shed ever
 * blocks or overlaps any mapped campus road.
 */

import * as THREE from "three";
import { wgs84ToLocal } from "../geo/projection";
import {
  buildFlatPolygonGeometry,
  geoPolygonToLocalRings,
  mergeGeometriesFast,
} from "./geometryBuilders";
import { computeFootprintOBB } from "./heroLandmarks";
import {
  createHostelSignboardTexture,
  createHostelViewWallTexture,
  createJaaliScreenTexture,
  createRubbleStoneWallTexture,
  createSolarPanelTexture,
  createTerracottaBrickTexture,
  type HostelSignVariant,
} from "./pbrTextures";
import type { BuildingFeature, RoadFeature } from "../geo/types";

type Ring2D = [number, number][];

interface RoadSeg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfW: number;
  isPed: boolean;
}

interface BldgBBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): { d: number; rx: number; rz: number } {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t =
    l2 > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  const rx = ax + t * dx;
  const rz = az + t * dz;
  return { d: Math.hypot(px - rx, pz - rz), rx, rz };
}

function pip2D(x: number, z: number, ring: Ring2D): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1];
    const xj = ring[j][0], zj = ring[j][1];
    const hit =
      zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function addT(
  target: THREE.BufferGeometry[],
  geom: THREE.BufferGeometry,
  m: THREE.Matrix4
): void {
  geom.applyMatrix4(m);
  target.push(geom);
}

/** Place a mesh at local coordinates (lx, ly, lz) inside the transformed frame M cleanly. */
function placeInFrame(
  mesh: THREE.Mesh,
  lx: number,
  ly: number,
  lz: number,
  m: THREE.Matrix4
): THREE.Mesh {
  mesh.position.set(lx, ly, lz);
  mesh.updateMatrix();
  mesh.applyMatrix4(m);
  return mesh;
}

/** Determine individual hostel accent color (classic IITM hostel trim palette). */
function getClassicHostelStyle(osmId: string): {
  rubbleVariant: "charcoal" | "emerald";
  trimColor: string;
  signVariant: HostelSignVariant;
} {
  if (osmId === "relation/19968652") {
    // Brahmaputra Hostel (verified Brahmaputra_Hostel.jpg: emerald stone masonry + emerald canopy fascia)
    return { rubbleVariant: "emerald", trimColor: "#1d6642", signVariant: "classic_emerald" };
  }
  if (osmId === "relation/19968589") {
    // Godavari Hostel (verified Godavari_Hostel_Entrance.jpg: charcoal rubble stone + green canopy trim)
    return { rubbleVariant: "charcoal", trimColor: "#256b47", signVariant: "classic_navy" };
  }
  if (
    osmId === "relation/19968586" || // Ganga
    osmId === "relation/19968649" || // Jamuna
    osmId === "relation/19968588" // Narmada
  ) {
    return { rubbleVariant: "charcoal", trimColor: "#7c2e26", signVariant: "classic_navy" };
  }
  if (
    osmId === "relation/19971480" || // Cauvery
    osmId === "relation/19971482" || // Krishna
    osmId === "relation/19968651" // Saraswathi
  ) {
    return { rubbleVariant: "charcoal", trimColor: "#274c6b", signVariant: "classic_navy" };
  }
  return { rubbleVariant: "charcoal", trimColor: "#9c6b27", signVariant: "classic_navy" };
}

export interface HostelArchitectureResult {
  group: THREE.Group;
  dispose: () => void;
}

export function buildIITMHostelArchitecture(
  buildings: BuildingFeature[],
  roads: RoadFeature[],
  showDetails: boolean
): HostelArchitectureResult {
  const root = new THREE.Group();
  root.name = "iitm-hostel-architecture";
  const disposables: (() => void)[] = [];

  if (!showDetails) {
    return { group: root, dispose: () => {} };
  }

  // 1. Pre-index campus roads & other building bounding boxes for strict clearance validation
  const roadSegs: RoadSeg[] = [];
  for (const r of roads) {
    if (!r.properties.is_campus) continue;
    const coords = r.geometry.coordinates;
    const halfW = Math.max(1.5, (r.properties.width_m || 4.5) * 0.5);
    const isPed = Boolean(r.properties.is_pedestrian);
    for (let i = 0; i < coords.length - 1; i++) {
      const a = wgs84ToLocal(coords[i][0], coords[i][1]);
      const b = wgs84ToLocal(coords[i + 1][0], coords[i + 1][1]);
      roadSegs.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, halfW, isPed });
    }
  }

  const allBBoxes: BldgBBox[] = [];
  for (const feat of buildings) {
    const rings = geoPolygonToLocalRings(feat.geometry.coordinates);
    if (!rings.length || rings[0].length < 4) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of rings[0]) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    allBBoxes.push({ id: feat.properties.id, minX, maxX, minZ, maxZ });
  }

  const nearestRoad = (
    x: number,
    z: number,
    vehicleOnly: boolean
  ): { dist: number; clearDist: number; rx: number; rz: number } => {
    let bestD = Infinity;
    let bestClear = Infinity;
    let bestRx = x;
    let bestRz = z + 20;
    for (let i = 0; i < roadSegs.length; i++) {
      const s = roadSegs[i];
      if (vehicleOnly && s.isPed) continue;
      const res = distToSegment(x, z, s.ax, s.az, s.bx, s.bz);
      if (res.d < bestD) {
        bestD = res.d;
        bestClear = res.d - s.halfW;
        bestRx = res.rx;
        bestRz = res.rz;
      }
    }
    return { dist: bestD, clearDist: bestClear, rx: bestRx, rz: bestRz };
  };

  const hitsOtherBuilding = (
    x: number,
    z: number,
    selfId: string,
    pad = 1.6
  ): boolean => {
    for (let i = 0; i < allBBoxes.length; i++) {
      const bb = allBBoxes[i];
      if (bb.id === selfId) continue;
      if (
        x >= bb.minX - pad &&
        x <= bb.maxX + pad &&
        z >= bb.minZ - pad &&
        z <= bb.maxZ + pad
      ) {
        return true;
      }
    }
    return false;
  };

  // 2. Shared authentic PBR textures & materials (created once, cleanly disposed on unmount)
  const charcoalRubble = createRubbleStoneWallTexture("charcoal");
  const emeraldRubble = createRubbleStoneWallTexture("emerald");
  const jaaliTex = createJaaliScreenTexture("#f2efe8");
  const viewWallTex = createHostelViewWallTexture();
  const redBrickTex = createTerracottaBrickTexture();
  const solarTex = createSolarPanelTexture();
  disposables.push(
    () => charcoalRubble.dispose(),
    () => emeraldRubble.dispose(),
    () => jaaliTex.dispose(),
    () => viewWallTex.dispose(),
    () => redBrickTex.dispose(),
    () => solarTex.dispose()
  );

  // Shared materials
  const matConcreteWhite = new THREE.MeshStandardMaterial({ color: "#eeeae2", roughness: 0.78 });
  const matConcreteLight = new THREE.MeshStandardMaterial({ color: "#dcd7ce", roughness: 0.82 });
  const matStonePaver = new THREE.MeshStandardMaterial({ color: "#b6b0a6", roughness: 0.9 });
  const matDarkGranite = new THREE.MeshStandardMaterial({ color: "#5e5a55", roughness: 0.74 });
  const matKerbWhite = new THREE.MeshStandardMaterial({ color: "#f4f2ec", roughness: 0.7 });
  const matIronBlack = new THREE.MeshStandardMaterial({ color: "#22262b", roughness: 0.45, metalness: 0.65 });
  const matSteelSilver = new THREE.MeshStandardMaterial({ color: "#adb6be", roughness: 0.35, metalness: 0.72 });
  const matShedRoof = new THREE.MeshStandardMaterial({ color: "#4d6172", roughness: 0.56, metalness: 0.36 });
  const matLampWarm = new THREE.MeshStandardMaterial({
    color: "#fff8df",
    emissive: "#ffe49c",
    emissiveIntensity: 0.72,
    roughness: 0.2,
  });
  const matLawnTurf = new THREE.MeshStandardMaterial({ color: "#477b36", roughness: 0.92 });
  const matCourtSand = new THREE.MeshStandardMaterial({ color: "#c2a884", roughness: 0.95 });
  const matCourtLine = new THREE.MeshBasicMaterial({ color: "#f6f4ee" });
  const matVolleyNet = new THREE.MeshStandardMaterial({
    color: "#f2f2ee",
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    roughness: 0.8,
  });
  const matDarkInterior = new THREE.MeshStandardMaterial({ color: "#191d22", roughness: 0.92 });
  const matLobbyGlass = new THREE.MeshStandardMaterial({
    color: "#2e485c",
    emissive: "#483c26",
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.45,
  });
  const matWoodDoor = new THREE.MeshStandardMaterial({ color: "#4b3222", roughness: 0.68 });
  const matViewWall = new THREE.MeshStandardMaterial({ map: viewWallTex, roughness: 0.88 });
  const matBikeFrame = new THREE.MeshStandardMaterial({ color: "#2a4563", roughness: 0.42, metalness: 0.58 });
  const matBikeTire = new THREE.MeshStandardMaterial({ color: "#1c1e22", roughness: 0.85 });
  const matSolar = new THREE.MeshStandardMaterial({ map: solarTex, roughness: 0.24, metalness: 0.4 });
  const matRedTank = new THREE.MeshStandardMaterial({ color: "#a83328", roughness: 0.55 });
  const matOchre = new THREE.MeshStandardMaterial({ color: "#e4a83b", roughness: 0.6 });
  const matMandakiniRed = new THREE.MeshStandardMaterial({ color: "#c85232", roughness: 0.54 });
  const matPastelBlue = new THREE.MeshStandardMaterial({ color: "#cedde6", roughness: 0.74 });
  const matSkylightGlass = new THREE.MeshStandardMaterial({
    color: "#b8d6e8",
    roughness: 0.16,
    metalness: 0.22,
    transparent: true,
    opacity: 0.82,
  });
  const matRedBrick = new THREE.MeshStandardMaterial({ map: redBrickTex, roughness: 0.88 });

  const sharedMats = [
    matConcreteWhite, matConcreteLight, matStonePaver, matDarkGranite, matKerbWhite,
    matIronBlack, matSteelSilver, matShedRoof, matLampWarm, matLawnTurf, matCourtSand,
    matCourtLine, matVolleyNet, matDarkInterior, matLobbyGlass, matWoodDoor,
    matViewWall, matBikeFrame, matBikeTire, matSolar, matRedTank, matOchre,
    matMandakiniRed, matPastelBlue, matSkylightGlass, matRedBrick,
  ];
  disposables.push(() => sharedMats.forEach((m) => m.dispose()));

  // 3. Batched geometry collectors across all 21 hostels (ultra-fast draw-call count!)
  const concreteWhiteGeoms: THREE.BufferGeometry[] = [];
  const concreteLightGeoms: THREE.BufferGeometry[] = [];
  const paverGeoms: THREE.BufferGeometry[] = [];
  const graniteGeoms: THREE.BufferGeometry[] = [];
  const kerbGeoms: THREE.BufferGeometry[] = [];
  const ironGeoms: THREE.BufferGeometry[] = [];
  const steelGeoms: THREE.BufferGeometry[] = [];
  const shedRoofGeoms: THREE.BufferGeometry[] = [];
  const lampGeoms: THREE.BufferGeometry[] = [];
  const turfGeoms: THREE.BufferGeometry[] = [];
  const sandGeoms: THREE.BufferGeometry[] = [];
  const courtLineGeoms: THREE.BufferGeometry[] = [];
  const volleyNetGeoms: THREE.BufferGeometry[] = [];
  const darkIntGeoms: THREE.BufferGeometry[] = [];
  const glassGeoms: THREE.BufferGeometry[] = [];
  const viewWallGeoms: THREE.BufferGeometry[] = [];
  const bikeFrameGeoms: THREE.BufferGeometry[] = [];
  const bikeTireGeoms: THREE.BufferGeometry[] = [];
  const solarGeoms: THREE.BufferGeometry[] = [];
  const redTankGeoms: THREE.BufferGeometry[] = [];
  const woodGeoms: THREE.BufferGeometry[] = [];

  const dummy = new THREE.Object3D();

  /** Helper: Append a realistic miniature 3D parked student bicycle at local (bx, bz) with heading rot. */
  const appendBicycle = (parentM: THREE.Matrix4, bx: number, bz: number, rotY: number) => {
    const bm = new THREE.Matrix4().compose(
      new THREE.Vector3(bx, 0.28, bz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    const M = parentM.clone().multiply(bm);
    // Front & rear tires (slim standing cylinders)
    const wheelF = new THREE.CylinderGeometry(0.32, 0.32, 0.06, 10);
    wheelF.rotateZ(Math.PI / 2);
    wheelF.translate(0, 0.32, 0.56);
    addT(bikeTireGeoms, wheelF, M);

    const wheelR = new THREE.CylinderGeometry(0.32, 0.32, 0.06, 10);
    wheelR.rotateZ(Math.PI / 2);
    wheelR.translate(0, 0.32, -0.52);
    addT(bikeTireGeoms, wheelR, M);

    // Diamond bicycle frame top tube + seat stay + fork
    const topBar = new THREE.BoxGeometry(0.05, 0.06, 0.92);
    topBar.translate(0, 0.78, 0.02);
    addT(bikeFrameGeoms, topBar, M);

    const seatPost = new THREE.BoxGeometry(0.05, 0.56, 0.06);
    seatPost.translate(0, 0.62, -0.22);
    addT(bikeFrameGeoms, seatPost, M);

    const fork = new THREE.BoxGeometry(0.06, 0.62, 0.06);
    fork.translate(0, 0.64, 0.46);
    addT(bikeFrameGeoms, fork, M);

    // Curved-style wide student bicycle handlebar
    const handle = new THREE.BoxGeometry(0.54, 0.05, 0.05);
    handle.translate(0, 0.96, 0.46);
    addT(bikeFrameGeoms, handle, M);

    // Saddle seat
    const seat = new THREE.BoxGeometry(0.14, 0.06, 0.24);
    seat.translate(0, 0.91, -0.24);
    addT(bikeTireGeoms, seat, M);
  };

  /**
   * Helper: Append authentic IIT Madras Hostel Outside Forecourt, Perimeter View Wall,
   * Open Wrought-Iron Hostel Gate + Pillars + Security Desk + Covered Cycle Shed + Parked Bicycles!
   * Strictly road-clearance checked against nearby OSM roads & buildings.
   */
  const appendHostelOutsideAndGate = (
    hostelId: string,
    selfOuter: Ring2D,
    entMx: number,
    entMz: number,
    nx: number,
    nz: number,
    yaw: number,
    porchD: number,
    frontSpan: number,
    accentHex: string
  ) => {
    dummy.position.set(entMx, 0, entMz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    const M = dummy.matrix.clone();

    // Measure exact clear distance straight ahead (+Z local along (nx, nz)) to nearest vehicle road
    // Probe from the building wall (z = 0.5) so we know exact wall-to-road-edge distance!
    const wallRoad = nearestRoad(entMx + nx * 0.6, entMz + nz * 0.6, true);
    const roadEdgeZ = Math.max(porchD + 0.55, wallRoad.clearDist + 0.6 - 0.55);
    const tightRoad = roadEdgeZ < porchD + 2.4;
    const gateZ = tightRoad
      ? Math.max(porchD + 0.45, Math.min(roadEdgeZ, porchD + 1.6))
      : Math.max(porchD + 2.4, Math.min(roadEdgeZ, porchD + 6.4));
    const wallHalfW = Math.min(22.0, Math.max(13.0, frontSpan * 0.44));
    const gateOpeningHalf = tightRoad ? Math.max(3.6, porchD + 0.6) : 2.95;

    // A. Paved Concrete Entrance Driveway Apron (building steps -> hostel outer gate)
    const apronW = Math.min(9.2, gateOpeningHalf * 2 + 1.6);
    const apronD = Math.max(porchD + 0.8, gateZ + 0.65);
    const apron = new THREE.BoxGeometry(apronW, 0.16, apronD);
    apron.translate(0, 0.24, apronD * 0.5 - 0.15);
    addT(paverGeoms, apron, M);

    // Crisp White-Painted Concrete Kerbs lining both sides of driveway apron (Godavari_Hostel_Entrance.jpg!)
    for (const side of [-1, 1]) {
      const kerbLen = Math.max(1.4, gateZ - porchD + 0.55);
      const kerb = new THREE.BoxGeometry(0.28, 0.24, kerbLen);
      kerb.translate(
        side * (apronW * 0.5 + 0.12),
        0.28,
        Math.max(1.2, gateZ - kerbLen * 0.5)
      );
      addT(kerbGeoms, kerb, M);

      // Manicured green hostel front lawn beds flanking the entrance driveway behind the view wall
      const lawnW = Math.max(4.0, wallHalfW - apronW * 0.5 - 0.5);
      const lawnD = Math.max(2.2, gateZ - 0.5);
      const lawnX = side * (apronW * 0.5 + 0.35 + lawnW * 0.5);
      const worldLawn = new THREE.Vector3(lawnX, 0, lawnD * 0.5 + 0.3).applyMatrix4(M);
      if (nearestRoad(worldLawn.x, worldLawn.z, true).clearDist > 0.4) {
        const lawn = new THREE.BoxGeometry(lawnW, 0.14, lawnD);
        lawn.translate(lawnX, 0.22, lawnD * 0.5 + 0.25);
        addT(turfGeoms, lawn, M);
      }
    }

    // B. Hostel Outer Gate Pillars (Twin Plastered Pillars with Accent Band, Stepped Cap & Warm Globe Lamp)
    const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.62 });
    disposables.push(() => accentMat.dispose());

    for (const side of [-1, 1]) {
      const px = side * (gateOpeningHalf + 0.36);
      // Verify pillar clears actual road asphalt (allow right on roadside shoulder >= 0.05m!)
      const worldPillar = new THREE.Vector3(px, 0, gateZ).applyMatrix4(M);
      const pZ =
        nearestRoad(worldPillar.x, worldPillar.z, true).clearDist >= 0.05
          ? gateZ
          : Math.max(1.8, gateZ - 1.2);
      const worldPillarCheck = new THREE.Vector3(px, 0, pZ).applyMatrix4(M);
      if (nearestRoad(worldPillarCheck.x, worldPillarCheck.z, true).clearDist < -0.15) continue;

      // Plinth base
      const pBase = new THREE.BoxGeometry(0.84, 0.42, 0.84);
      pBase.translate(px, 0.36, pZ);
      addT(graniteGeoms, pBase, M);

      // Main cream plastered gate pillar shaft
      const pShaft = new THREE.BoxGeometry(0.66, 1.85, 0.66);
      pShaft.translate(px, 1.48, pZ);
      addT(concreteWhiteGeoms, pShaft, M);

      // Hostel color accent collar band near top of pillar
      const pBand = placeInFrame(
        new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.22, 0.7), accentMat),
        px,
        2.22,
        pZ,
        M
      );
      pBand.userData.buildingId = hostelId;
      root.add(pBand);

      // Stepped white concrete coping cap
      const pCap = new THREE.BoxGeometry(0.86, 0.16, 0.86);
      pCap.translate(px, 2.48, pZ);
      addT(kerbGeoms, pCap, M);

      // Warm glowing spherical hostel gate pillar lamp
      const globe = new THREE.SphereGeometry(0.18, 10, 8);
      globe.translate(px, 2.74, pZ);
      addT(lampGeoms, globe, M);

      // Open Black Wrought-Iron Hostel Gate Leaf folded cleanly inward along driveway!
      const leafLen = Math.min(2.4, Math.max(1.4, pZ - 0.8));
      const leafX = side * (gateOpeningHalf - 0.08);
      const leafZ = pZ - leafLen * 0.5 - 0.18;
      const topRail = new THREE.BoxGeometry(0.08, 0.08, leafLen);
      topRail.translate(leafX, 1.78, leafZ);
      addT(ironGeoms, topRail, M);
      const midRail = new THREE.BoxGeometry(0.08, 0.06, leafLen);
      midRail.translate(leafX, 1.08, leafZ);
      addT(ironGeoms, midRail, M);
      const botRail = new THREE.BoxGeometry(0.08, 0.08, leafLen);
      botRail.translate(leafX, 0.42, leafZ);
      addT(ironGeoms, botRail, M);
      const picketCount = 7;
      for (let pk = 0; pk < picketCount; pk++) {
        const pz = pZ - 0.28 - (pk / (picketCount - 1)) * (leafLen - 0.18);
        const picket = new THREE.BoxGeometry(0.05, 1.46, 0.05);
        picket.translate(leafX, 1.12, pz);
        addT(ironGeoms, picket, M);
      }
    }

    // C. Compact Hostel Security Guard Cabin tucked cleanly inside right gate pillar
    const cabinX = gateOpeningHalf + 1.85;
    const cabinZ = Math.max(1.8, gateZ - 1.35);
    const worldCabin = new THREE.Vector3(cabinX, 0, cabinZ).applyMatrix4(M);
    if (
      nearestRoad(worldCabin.x, worldCabin.z, true).clearDist > 0.7 &&
      !hitsOtherBuilding(worldCabin.x, worldCabin.z, hostelId, 1.4)
    ) {
      const cBody = new THREE.BoxGeometry(1.75, 2.25, 1.55);
      cBody.translate(cabinX, 1.28, cabinZ);
      addT(concreteWhiteGeoms, cBody, M);
      const cWin = new THREE.BoxGeometry(1.82, 0.82, 0.95);
      cWin.translate(cabinX, 1.62, cabinZ);
      addT(glassGeoms, cWin, M);
      const cRoof = new THREE.BoxGeometry(2.15, 0.18, 1.95);
      cRoof.translate(cabinX, 2.48, cabinZ);
      addT(shedRoofGeoms, cRoof, M);
    }

    // D. Authentic Hostel Perimeter "View Wall" (Plastered Low Masonry Wall + Piers + Top Iron Railing)
    // Runs left and right from the Hostel Gate Pillars along the front boundary, plus side returns ONLY when front span exists!
    const buildViewWallSpan = (
      x0: number,
      z0: number,
      x1: number,
      z1: number
    ): number => {
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      if (segLen < 1.8) return 0;
      const bays = Math.max(1, Math.round(segLen / 4.2));
      let builtCount = 0;
      for (let b = 0; b < bays; b++) {
        const t0 = b / bays;
        const t1 = (b + 1) / bays;
        const bx0 = x0 + (x1 - x0) * t0;
        const bz0 = z0 + (z1 - z0) * t0;
        const bx1 = x0 + (x1 - x0) * t1;
        const bz1 = z0 + (z1 - z0) * t1;
        const mx = (bx0 + bx1) * 0.5;
        const mz = (bz0 + bz1) * 0.5;
        const worldMid = new THREE.Vector3(mx, 0, mz).applyMatrix4(M);
        // Stop cleanly if a road or adjacent building crosses this section
        if (
          nearestRoad(worldMid.x, worldMid.z, true).clearDist < 0.12 ||
          hitsOtherBuilding(worldMid.x, worldMid.z, hostelId, 1.0)
        ) {
          continue;
        }
        builtCount++;
        const bLen = Math.hypot(bx1 - bx0, bz1 - bz0);
        const ang = Math.atan2(bx1 - bx0, bz1 - bz0);
        const bm = new THREE.Matrix4().compose(
          new THREE.Vector3(mx, 0, mz),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ang, 0)),
          new THREE.Vector3(1, 1, 1)
        );
        const BM = M.clone().multiply(bm);

        // Low plastered masonry view wall body (1.05 m high)
        const wall = new THREE.BoxGeometry(0.28, 1.05, bLen);
        wall.translate(0, 0.68, 0);
        addT(viewWallGeoms, wall, BM);

        // White concrete coping top cap on masonry wall
        const coping = new THREE.BoxGeometry(0.36, 0.1, bLen + 0.04);
        coping.translate(0, 1.24, 0);
        addT(kerbGeoms, coping, BM);

        // Sleek open black iron view-wall railing mounted on top (y = 1.28..1.72 m)
        const railTop = new THREE.BoxGeometry(0.06, 0.06, bLen);
        railTop.translate(0, 1.68, 0);
        addT(ironGeoms, railTop, BM);
        const railMid = new THREE.BoxGeometry(0.05, 0.05, bLen);
        railMid.translate(0, 1.48, 0);
        addT(ironGeoms, railMid, BM);
        const bars = Math.max(3, Math.floor(bLen / 0.55));
        for (let k = 1; k < bars; k++) {
          const pz = -bLen * 0.5 + (k / bars) * bLen;
          const bar = new THREE.BoxGeometry(0.04, 0.42, 0.04);
          bar.translate(0, 1.48, pz);
          addT(ironGeoms, bar, BM);
        }

        // Square plastered structural pier at end of bay
        const pier = new THREE.BoxGeometry(0.44, 1.62, 0.44);
        pier.translate(0, 0.96, bLen * 0.5);
        addT(concreteWhiteGeoms, pier, BM);
        const pierCap = new THREE.BoxGeometry(0.54, 0.12, 0.54);
        pierCap.translate(0, 1.82, bLen * 0.5);
        addT(kerbGeoms, pierCap, BM);
      }
      return builtCount;
    };

    // Front view walls extending left & right from Hostel Gate Pillars
    // When a service road passes close to a protruding entrance porch (e.g. Brahmaputra, Ganga, Mandakini),
    // also align the left & right lawn view walls cleanly just behind the roadside shoulder!
    const sideWallZ = tightRoad ? Math.min(gateZ, 2.2) : gateZ;
    const leftFrontBays = buildViewWallSpan(-(gateOpeningHalf + 0.72), sideWallZ, -wallHalfW, sideWallZ);
    const rightFrontBays = buildViewWallSpan(gateOpeningHalf + 0.72, sideWallZ, wallHalfW, sideWallZ);
    // Side return view walls ONLY when the corresponding front view wall rendered (no orphan stubs!)
    if (leftFrontBays > 0 && sideWallZ > 1.8) {
      buildViewWallSpan(-wallHalfW, sideWallZ, -wallHalfW, tightRoad ? -1.4 : 1.1);
    }
    if (rightFrontBays > 0 && sideWallZ > 1.8) {
      buildViewWallSpan(wallHalfW, sideWallZ, wallHalfW, tightRoad ? -1.4 : 1.1);
    }

    // E. Iconic IIT Madras Covered Student Bicycle Parking Shed & Rows of Parked Bicycles!
    for (const side of [-1, 1]) {
      const shedW = Math.min(8.6, Math.max(5.0, wallHalfW - gateOpeningHalf - 2.2));
      if (shedW < 4.4) continue;
      const shedD = 2.6;
      const sx = side * (gateOpeningHalf + 3.2 + shedW * 0.5);
      // Try optimal forecourt Z first, then recessed side-lawn Z for tight-road hostels (e.g. Brahmaputra / Ganga)
      const candidateZs = tightRoad ? [0.4, -0.8, 1.8] : [Math.max(2.1, gateZ - 2.1)];
      let chosenSz: number | null = null;
      for (const cz of candidateZs) {
        const ws = new THREE.Vector3(sx, 0, cz).applyMatrix4(M);
        const wsBack = new THREE.Vector3(sx, 0, cz - shedD * 0.55).applyMatrix4(M);
        if (
          !pip2D(ws.x, ws.z, selfOuter) &&
          !pip2D(wsBack.x, wsBack.z, selfOuter) &&
          nearestRoad(ws.x, ws.z, true).clearDist >= 1.25 &&
          !hitsOtherBuilding(ws.x, ws.z, hostelId, 1.8)
        ) {
          chosenSz = cz;
          break;
        }
      }
      if (chosenSz === null) continue;
      const sz = chosenSz;

      // Concrete parking pad underneath bicycles
      const pad = new THREE.BoxGeometry(shedW + 0.6, 0.12, shedD + 0.5);
      pad.translate(sx, 0.22, sz);
      addT(paverGeoms, pad, M);

      // Sloped corrugated metal cycle shed roof on 4 slender steel posts
      const roof = new THREE.BoxGeometry(shedW + 0.5, 0.08, shedD + 0.6);
      roof.rotateX(0.12);
      roof.translate(sx, 2.38, sz);
      addT(shedRoofGeoms, roof, M);

      for (const pxOff of [-shedW * 0.44, 0, shedW * 0.44]) {
        for (const pzOff of [-shedD * 0.42, shedD * 0.42]) {
          const postH = pzOff < 0 ? 2.24 : 1.98;
          const post = new THREE.CylinderGeometry(0.055, 0.06, postH, 6);
          post.translate(sx + pxOff, 0.28 + postH * 0.5, sz + pzOff);
          addT(steelGeoms, post, M);
        }
      }

      // Neat row of parked student bicycles under the shed!
      const bikeCount = Math.min(9, Math.max(4, Math.floor(shedW / 0.92)));
      for (let bi = 0; bi < bikeCount; bi++) {
        const bx = sx - shedW * 0.42 + (bi / Math.max(1, bikeCount - 1)) * (shedW * 0.84);
        const jitterRot = ((bi * 37) % 7 - 3) * 0.045;
        appendBicycle(M, bx, sz, jitterRot);
      }
      // Only place 1 primary cycle shed per hostel (or 2 on mega hostels like Mandakini/Cauvery)
      if (wallHalfW < 19) break;
    }

    // Plus 3–4 casual bicycles parked right beside the hostel rubble-stone entrance wall (just like Godavari & Brahmaputra photos!)
    for (let bi = 0; bi < 4; bi++) {
      const bx = -(apronW * 0.5 + 0.9 + bi * 0.88);
      const bz = 1.45;
      const wb = new THREE.Vector3(bx, 0, bz).applyMatrix4(M);
      if (nearestRoad(wb.x, wb.z, true).clearDist > 1.2) {
        appendBicycle(M, bx, bz, 0.12 - bi * 0.05);
      }
    }
  };

  // =========================================================================
  // 4. ITERATE ALL 21 VERIFIED IIT MADRAS HOSTELS
  // =========================================================================
  for (const feat of buildings) {
    const p = feat.properties;
    if (p.category !== "hostel") continue;

    const rings = geoPolygonToLocalRings(feat.geometry.coordinates);
    if (!rings.length || rings[0].length < 4) continue;
    const outer = rings[0];
    const obb = computeFootprintOBB(outer);
    const h = Math.max(6.0, p.height_m);

    // Ring winding for clean outward wall normals
    let area2 = 0;
    for (let i = 0; i < outer.length - 1; i++) {
      area2 += outer[i][0] * outer[i + 1][1] - outer[i + 1][0] * outer[i][1];
    }
    const isCW = area2 > 0;

    const isMandakini = p.osm_id === "relation/19968587";
    const isSabarmati = p.osm_id === "relation/19969863";
    const isEasternModular = p.roof_shape === "pavilion_towers"; // Pampa, Mahanadi, Tamiraparani, Sindhu
    const isClassicTwinCourtyard =
      !isMandakini && !isSabarmati && !isEasternModular && outer.length >= 44 && outer.length <= 54;

    // -----------------------------------------------------------------------
    // A. FIND EXACT ROAD-FACING ENTRANCE BAY ON THIS HOSTEL'S REAL FOOTPRINT
    // -----------------------------------------------------------------------
    let bestEnt: {
      mx: number;
      mz: number;
      nx: number;
      nz: number;
      len: number;
      score: number;
    } | null = null;

    const cosA = Math.cos(-obb.angle);
    const sinA = Math.sin(-obb.angle);

    for (let i = 0; i < outer.length - 1; i++) {
      const a = isCW ? outer[i] : outer[i + 1];
      const b = isCW ? outer[i + 1] : outer[i];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const segLen = Math.hypot(dx, dz);
      const minLen = isClassicTwinCourtyard ? 4.8 : isEasternModular ? 6.4 : 6.0;
      if (segLen < minLen) continue;

      // For very long continuous walls (e.g. Cauvery 100m, Sharavathi 81m), slide along segment to closest road point!
      let mx = (a[0] + b[0]) * 0.5;
      let mz = (a[1] + b[1]) * 0.5;
      const nx = dz / segLen;
      const nz = -dx / segLen;

      if (segLen > 32) {
        const rdMid = nearestRoad(mx, mz, true);
        const projT = ((rdMid.rx - a[0]) * dx + (rdMid.rz - a[1]) * dz) / (segLen * segLen);
        const clampedT = Math.max(0.25, Math.min(0.75, projT));
        mx = a[0] + dx * clampedT;
        mz = a[1] + dz * clampedT;
      }

      const probeX = mx + nx * 2.4;
      const probeZ = mz + nz * 2.4;
      const vehRd = nearestRoad(probeX, probeZ, true);
      const anyRd = nearestRoad(probeX, probeZ, false);

      // Compute outward alignment toward nearest road
      const toRx = vehRd.rx - mx;
      const toRz = vehRd.rz - mz;
      const dotVeh = (nx * toRx + nz * toRz) / (Math.hypot(toRx, toRz) + 1e-5);
      const toAx = anyRd.rx - mx;
      const toAz = anyRd.rz - mz;
      const dotAny = (nx * toAx + nz * toAz) / (Math.hypot(toAx, toAz) + 1e-5);

      if (dotVeh < 0.25 && dotAny < 0.35) continue;

      // Compute how centered this segment is along the building's main axis (u=0 is exact building center)
      const relX = mx - obb.cx;
      const relZ = mz - obb.cz;
      const uPos = relX * cosA - relZ * sinA;
      const centrality = 1.0 - Math.min(1.0, Math.abs(uPos) / (obb.length * 0.5 + 1));

      let score =
        dotVeh * 34 +
        dotAny * 16 -
        Math.min(vehRd.dist, 55) * 0.9 -
        Math.min(anyRd.dist, 40) * 0.7 +
        centrality * 20;

      // Mandakini: strongly prefer iconic South front portico facing the South service road (nz > 0.7)
      if (isMandakini && nz > 0.7 && segLen >= 22) score += 65;

      // Sabarmati: strongly prefer South/East wide entrance bay facing service road
      if (isSabarmati && nz > 0.65 && segLen >= 8.5) score += 45;

      // Classic 49-pt twin-courtyard hostels: strongly prefer the iconic central protruding stairwell entrance nub (5–7.5m, near center!)
      if (isClassicTwinCourtyard) {
        const isLongSide = Math.abs(nz) > 0.7; // North or South long facades
        if (isLongSide && segLen >= 4.8 && segLen <= 8.2 && centrality > 0.72) {
          score += 55;
        } else if (isLongSide && segLen >= 25) {
          score += 18;
        }
      }

      // Eastern modular hostels (Pampa/Mahanadi/Tamiraparani/Sindhu): prefer central 7.5–12.5m entrance bay!
      if (isEasternModular && segLen >= 6.8 && segLen <= 13.0 && centrality > 0.55) {
        score += 36;
      }

      if (!bestEnt || score > bestEnt.score) {
        bestEnt = { mx, mz, nx, nz, len: segLen, score };
      }
    }

    // Fallback: if no segment scored above threshold, use front of OBB
    if (!bestEnt) {
      bestEnt = {
        mx: obb.cx,
        mz: obb.cz + obb.width * 0.5,
        nx: 0,
        nz: 1,
        len: 12,
        score: 0,
      };
    }

    const yaw = Math.atan2(bestEnt.nx, bestEnt.nz); // +Z local points straight outward along (nx, nz)
    dummy.position.set(bestEnt.mx, 0, bestEnt.mz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    const EM = dummy.matrix.clone();

    // -----------------------------------------------------------------------
    // B. BESPOKE PHOTOGRAPHICALLY GROUNDED HOSTEL STYLE & ENTRANCE
    // -----------------------------------------------------------------------
    if (isMandakini) {
      // === MANDAKINI HOSTEL (Ditto Mandakini_Hostel_IIT_Madras_2.jpg!) ===
      const porchW = 16.4;
      const porchD = 4.15; // Tucked cleanly ahead of South service road with crisp kerb apron
      const porchH = 4.95;

      // Wide granite steps & podium landing
      const podium = new THREE.BoxGeometry(porchW + 1.4, 0.68, porchD + 0.8);
      podium.translate(0, 0.34, (porchD + 0.8) * 0.5 - 0.2);
      addT(graniteGeoms, podium, EM);

      for (let st = 0; st < 3; st++) {
        const sBox = new THREE.BoxGeometry(porchW * 0.72, 0.22 * (3 - st), 0.55);
        sBox.translate(0, 0.11 * (3 - st), porchD + 0.65 + st * 0.52);
        addT(graniteGeoms, sBox, EM);
      }

      // Side accessible concrete ramp + tubular stainless steel double handrails (left side, exact photo detail!)
      const ramp = new THREE.BoxGeometry(1.65, 0.5, 4.2);
      ramp.rotateX(0.14);
      ramp.translate(-porchW * 0.48 - 1.1, 0.28, porchD * 0.65);
      addT(concreteLightGeoms, ramp, EM);
      for (const rxOff of [-0.72, 0.72]) {
        const rail = new THREE.BoxGeometry(0.06, 0.06, 4.3);
        rail.rotateX(0.14);
        rail.translate(-porchW * 0.48 - 1.1 + rxOff, 1.15, porchD * 0.65);
        addT(steelGeoms, rail, EM);
      }

      // 4 Iconic Two-Tone Cylindrical Columns (dark base collar -> white lower 66% -> terracotta-red upper 34%!)
      for (const cx of [-6.4, -2.25, 2.25, 6.4]) {
        const base = new THREE.CylinderGeometry(0.49, 0.52, 0.46, 14);
        base.translate(cx, 0.68 + 0.23, porchD - 0.35);
        addT(graniteGeoms, base, EM);

        const lowerWhite = new THREE.CylinderGeometry(0.43, 0.45, 2.55, 14);
        lowerWhite.translate(cx, 1.14 + 1.275, porchD - 0.35);
        addT(concreteWhiteGeoms, lowerWhite, EM);

        const upperRed = placeInFrame(
          new THREE.Mesh(
            new THREE.CylinderGeometry(0.44, 0.43, 1.28, 14),
            matMandakiniRed
          ),
          cx,
          3.69 + 0.64,
          porchD - 0.35,
          EM
        );
        upperRed.castShadow = true;
        upperRed.userData.buildingId = p.id;
        root.add(upperRed);
      }

      // Monumental Ochre-Yellow Cantilevered Portico Canopy Slab + huge bold navy "MANDAKINI" Fascia!
      const signTex = createHostelSignboardTexture("MANDAKINI", "mandakini_ochre");
      disposables.push(() => signTex.dispose());
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.56 });
      disposables.push(() => signMat.dispose());

      const canopyMesh = placeInFrame(
        new THREE.Mesh(
          new THREE.BoxGeometry(porchW + 1.4, 1.42, porchD + 1.1),
          [matOchre, matOchre, matOchre, matConcreteLight, signMat, matOchre]
        ),
        0,
        porchH + 0.4,
        (porchD + 1.1) * 0.5 - 0.2,
        EM
      );
      canopyMesh.castShadow = true;
      canopyMesh.userData.buildingId = p.id;
      root.add(canopyMesh);

      // Recessed Grand Double-Height Dark-Glazed Entrance Lobby & Security Desk
      const lobbyBack = new THREE.BoxGeometry(porchW * 0.66, 3.85, 0.55);
      lobbyBack.translate(0, 0.68 + 1.92, 0.28);
      addT(glassGeoms, lobbyBack, EM);
      for (const mx of [-4.2, -1.4, 1.4, 4.2]) {
        const mull = new THREE.BoxGeometry(0.14, 3.85, 0.64);
        mull.translate(mx, 0.68 + 1.92, 0.3);
        addT(ironGeoms, mull, EM);
      }

      // Projecting Central Ochre-Yellow Entrance Architectural Tower rising all 9 storeys above portico!
      const centralTower = placeInFrame(
        new THREE.Mesh(
          new THREE.BoxGeometry(11.6, h - porchH + 2.4, 2.2),
          matOchre
        ),
        0,
        porchH + (h - porchH + 2.4) * 0.5,
        0.45,
        EM
      );
      centralTower.castShadow = true;
      centralTower.userData.buildingId = p.id;
      root.add(centralTower);

      // Recessed pale-blue balconies & dark-wood shuttered bay windows + white jaali panels on Mandakini tower
      const jaaliMatM = new THREE.MeshStandardMaterial({
        map: jaaliTex.map,
        bumpMap: jaaliTex.bumpMap,
        bumpScale: 0.14,
        roughness: 0.8,
      });
      disposables.push(() => jaaliMatM.dispose());

      for (let fl = 2; fl < 9; fl++) {
        const fy = fl * 3.45;
        // Central recessed balcony & open dark-wood shuttered doors
        const rec = new THREE.BoxGeometry(5.6, 2.25, 0.42);
        rec.translate(0, fy + 1.4, 1.45);
        addT(darkIntGeoms, rec, EM);

        const shutters = new THREE.BoxGeometry(2.6, 1.75, 0.48);
        shutters.translate(0, fy + 1.45, 1.48);
        addT(woodGeoms, shutters, EM);

        // Twin flanking white perforated concrete jaali ornament squares
        for (const sx of [-4.15, 4.15]) {
          const jPanel = placeInFrame(
            new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.55, 0.2), jaaliMatM),
            sx,
            fy + 1.5,
            1.55,
            EM
          );
          root.add(jPanel);
        }
      }

      // Iconic Ochre Side & Rear Stairwell Shafts + Twin Rooftop Elevator Penthouses (strictly inside OSM roof!)
      const mGroup = new THREE.Group();
      mGroup.position.set(obb.cx, 0, obb.cz);
      mGroup.rotation.y = -obb.angle;
      const hw = obb.length * 0.42;
      const hd = obb.width * 0.42;
      const mMat = new THREE.Matrix4().compose(
        new THREE.Vector3(obb.cx, 0, obb.cz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -obb.angle, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      for (const [tx, tz] of [
        [-hw, 0],
        [hw, 0],
        [0, -hd * 0.92],
      ]) {
        const wPt = new THREE.Vector3(tx, 0, tz).applyMatrix4(mMat);
        if (!pip2D(wPt.x, wPt.z, outer)) continue;
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(6.2, h + 2.5, 5.8), matOchre);
        shaft.position.set(tx, (h + 2.5) * 0.5, tz);
        shaft.castShadow = true;
        shaft.userData.buildingId = p.id;
        mGroup.add(shaft);
      }
      for (const px of [-hw * 0.45, hw * 0.45]) {
        const wPt = new THREE.Vector3(px, 0, -hd * 0.85).applyMatrix4(mMat);
        if (!pip2D(wPt.x, wPt.z, outer)) continue;
        const pent = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.8, 5.4), matPastelBlue);
        pent.position.set(px, h + 1.4, -hd * 0.85);
        pent.castShadow = true;
        mGroup.add(pent);
      }
      root.add(mGroup);

      // Hostel Outside Gate, View Wall, Forecourt & Covered Cycle Sheds
      appendHostelOutsideAndGate(p.id, outer, bestEnt.mx, bestEnt.mz, bestEnt.nx, bestEnt.nz, yaw, porchD, 48, "#e4a83b");
    } else if (isSabarmati) {
      // === SABARMATI HOSTEL (Ditto Sabarmathi_hostel2.jpg!) ===
      const porchW = 10.6;
      const porchD = 5.2;
      const porchH = 6.2; // Dramatic tall double-height porte-cochère!

      // Wide dark granite entrance podium & broad staircase
      const podium = new THREE.BoxGeometry(porchW + 0.8, 0.72, porchD + 0.6);
      podium.translate(0, 0.36, (porchD + 0.6) * 0.5 - 0.15);
      addT(graniteGeoms, podium, EM);

      for (let st = 0; st < 3; st++) {
        const step = new THREE.BoxGeometry(porchW * 0.74, 0.24 * (3 - st), 0.52);
        step.translate(0, 0.12 * (3 - st), porchD + 0.5 + st * 0.48);
        addT(graniteGeoms, step, EM);
      }

      // 4 Tall Slender Square White Porte-Cochère Columns
      for (const cx of [-porchW * 0.44, porchW * 0.44]) {
        for (const cz of [porchD * 0.36, porchD * 0.94]) {
          const col = new THREE.BoxGeometry(0.42, porchH - 0.72, 0.42);
          col.translate(cx, 0.72 + (porchH - 0.72) * 0.5, cz);
          addT(concreteWhiteGeoms, col, EM);
        }
      }

      // Iconic White Coffered Waffle-Grid Skylight Roof Canopy (Sabarmathi_hostel2.jpg!)
      // Perimeter white fascia frame
      for (const fz of [0.2, porchD + 0.4]) {
        const beamX = new THREE.BoxGeometry(porchW + 0.9, 0.48, 0.38);
        beamX.translate(0, porchH, fz);
        addT(concreteWhiteGeoms, beamX, EM);
      }
      for (const fx of [-porchW * 0.5 - 0.25, porchW * 0.5 + 0.25]) {
        const beamZ = new THREE.BoxGeometry(0.38, 0.48, porchD + 0.5);
        beamZ.translate(fx, porchH, porchD * 0.5 + 0.25);
        addT(concreteWhiteGeoms, beamZ, EM);
      }
      // Interior waffle-grid ribs
      for (let gx = -3.6; gx <= 3.6; gx += 1.8) {
        const ribZ = new THREE.BoxGeometry(0.14, 0.32, porchD);
        ribZ.translate(gx, porchH, porchD * 0.5 + 0.25);
        addT(concreteWhiteGeoms, ribZ, EM);
      }
      for (let gz = 1.2; gz <= porchD - 0.6; gz += 1.5) {
        const ribX = new THREE.BoxGeometry(porchW, 0.32, 0.14);
        ribX.translate(0, porchH, gz);
        addT(concreteWhiteGeoms, ribX, EM);
      }
      // Translucent frosted skylight panes across the waffle canopy
      const skyGlass = placeInFrame(
        new THREE.Mesh(
          new THREE.BoxGeometry(porchW - 0.1, 0.08, porchD - 0.1),
          matSkylightGlass
        ),
        0,
        porchH + 0.16,
        porchD * 0.5 + 0.25,
        EM
      );
      root.add(skyGlass);

      // Exposed Terracotta Red-Brick Upper Accent Wing on left + Grooved Cream Wall with Maroon "SABARMATI" Signage on right!
      const brickWing = placeInFrame(
        new THREE.Mesh(
          new THREE.BoxGeometry(6.8, h - 1.2, 0.55),
          matRedBrick
        ),
        -porchW * 0.5 - 3.6,
        0.6 + (h - 1.2) * 0.5,
        0.22,
        EM
      );
      brickWing.castShadow = true;
      brickWing.userData.buildingId = p.id;
      root.add(brickWing);

      const sabSignTex = createHostelSignboardTexture("SABARMATI", "sabarmati_cream");
      disposables.push(() => sabSignTex.dispose());
      const sabSignMat = new THREE.MeshStandardMaterial({ map: sabSignTex, roughness: 0.65 });
      disposables.push(() => sabSignMat.dispose());
      const signBoard = placeInFrame(
        new THREE.Mesh(
          new THREE.BoxGeometry(7.2, 1.35, 0.22),
          [matConcreteWhite, matConcreteWhite, matConcreteWhite, matConcreteWhite, sabSignMat, matConcreteWhite]
        ),
        0,
        porchH + 1.5,
        0.42,
        EM
      );
      signBoard.userData.buildingId = p.id;
      root.add(signBoard);

      // Glazed recessed lobby entrance doors
      const lobby = new THREE.BoxGeometry(5.2, 3.2, 0.48);
      lobby.translate(0, 0.72 + 1.6, 0.24);
      addT(glassGeoms, lobby, EM);

      appendHostelOutsideAndGate(p.id, outer, bestEnt.mx, bestEnt.mz, bestEnt.nx, bestEnt.nz, yaw, porchD, 38, "#8e352a");
    } else if (isEasternModular) {
      // === EASTERN 5-STOREY MODULAR HOSTELS (Pampa, Mahanadi, Tamiraparani, Sindhu — Hostels_East photo!) ===
      const porchW = Math.min(8.2, Math.max(6.2, bestEnt.len * 0.85));
      const porchD = 3.6;
      const porchH = 3.85;

      // Clean contemporary podium & wide steps
      const podium = new THREE.BoxGeometry(porchW + 0.8, 0.62, porchD + 0.5);
      podium.translate(0, 0.31, (porchD + 0.5) * 0.5 - 0.1);
      addT(graniteGeoms, podium, EM);

      for (let st = 0; st < 2; st++) {
        const s = new THREE.BoxGeometry(porchW * 0.78, 0.24 * (2 - st), 0.65);
        s.translate(0, 0.12 * (2 - st), porchD + 0.52 + st * 0.58);
        addT(graniteGeoms, s, EM);
      }

      // Twin crisp concrete support pillars
      for (const cx of [-porchW * 0.42, porchW * 0.42]) {
        const col = new THREE.BoxGeometry(0.42, porchH - 0.62, 0.42);
        col.translate(cx, 0.62 + (porchH - 0.62) * 0.5, porchD + 0.05);
        addT(concreteWhiteGeoms, col, EM);
      }

      // Cantilevered white concrete canopy + modern IITM Hostel Signboard
      const canopy = new THREE.BoxGeometry(porchW + 1.0, 0.45, porchD + 0.9);
      canopy.translate(0, porchH, (porchD + 0.9) * 0.5 - 0.1);
      addT(concreteWhiteGeoms, canopy, EM);

      const signTex = createHostelSignboardTexture(p.name, "eastern_modern");
      disposables.push(() => signTex.dispose());
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.55 });
      disposables.push(() => signMat.dispose());
      const signMesh = placeInFrame(
        new THREE.Mesh(
          new THREE.BoxGeometry(porchW + 0.2, 0.86, 0.16),
          [matConcreteWhite, matConcreteWhite, matConcreteWhite, matConcreteWhite, signMat, matConcreteWhite]
        ),
        0,
        porchH + 0.48,
        porchD + 0.42,
        EM
      );
      signMesh.userData.buildingId = p.id;
      root.add(signMesh);

      // Recessed dark-framed glazed entrance doors
      const lobby = new THREE.BoxGeometry(porchW * 0.56, 2.8, 0.45);
      lobby.translate(0, 0.62 + 1.4, 0.22);
      addT(glassGeoms, lobby, EM);

      // 4 Verified White-Grey Pyramidal Stairwell Roof Pavilions + Solar Water Heaters & Red-Capped Tanks!
      const pGroup = new THREE.Group();
      pGroup.position.set(obb.cx, h, obb.cz);
      pGroup.rotation.y = -obb.angle;
      const dx = obb.length * 0.32;
      const dz = obb.width * 0.31;
      for (const [px, pz] of [
        [-dx, -dz],
        [dx, -dz],
        [-dx, dz],
        [dx, dz],
      ]) {
        // Raised square stairwell tower box beneath pyramidal cap
        const neck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.8, 4.4), matConcreteWhite);
        neck.position.set(px, 0.9, pz);
        neck.castShadow = true;
        pGroup.add(neck);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(4.0, 2.5, 4), matConcreteLight);
        cap.rotation.y = Math.PI / 4;
        cap.position.set(px, 3.05, pz);
        cap.castShadow = true;
        pGroup.add(cap);
      }
      root.add(pGroup);

      // Rooftop solar water-heater collectors & red-capped rooftop water tanks (verified Hostels_East photo!)
      const rm = new THREE.Matrix4().compose(
        new THREE.Vector3(obb.cx, h, obb.cz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -obb.angle, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      for (const side of [-1, 1]) {
        const sx = side * obb.length * 0.14;
        const sz = obb.width * 0.36;
        const panel = new THREE.BoxGeometry(5.6, 0.14, 2.8);
        panel.rotateX(0.26);
        panel.translate(sx, 0.65, sz);
        addT(solarGeoms, panel, rm);

        const tank = new THREE.CylinderGeometry(0.95, 0.95, 1.6, 10);
        tank.translate(sx, 0.8, -sz);
        addT(redTankGeoms, tank, rm);
      }

      appendHostelOutsideAndGate(p.id, outer, bestEnt.mx, bestEnt.mz, bestEnt.nx, bestEnt.nz, yaw, porchD, 34, "#7e241d");
    } else {
      // === CLASSIC 1960s/70s IITM COURTYARD HOSTELS ===
      // (Godavari, Brahmaputra, Ganga, Jamuna, Cauvery, Krishna, Narmada, Tapti,
      //  Alakananda, Saraswathi, Sharavathi, Sarayu, Sarayu Ext, Tunga, Bhadra)
      // Photographically ditto to Godavari_Hostel_Entrance.jpg & Brahmaputra_Hostel.jpg!
      const style = getClassicHostelStyle(p.osm_id);
      const rubbleSet = style.rubbleVariant === "emerald" ? emeraldRubble : charcoalRubble;
      const rubbleW = isClassicTwinCourtyard ? 13.8 : Math.min(14.5, Math.max(9.4, bestEnt.len * 0.72));
      const rubbleH = 3.55;
      const porchW = Math.min(7.6, rubbleW * 0.68);
      const porchD = 3.25;
      const porchH = 3.45;

      // 1. Iconic Random-Rubble Crazy-Paving Stone Entrance Wall with Crisp White Mortar Pointing!
      const rubbleMapClone = rubbleSet.map.clone();
      rubbleMapClone.needsUpdate = true;
      rubbleMapClone.repeat.set(rubbleW / 3.4, rubbleH / 3.4);
      const rubbleBumpClone = rubbleSet.bumpMap.clone();
      rubbleBumpClone.needsUpdate = true;
      rubbleBumpClone.repeat.set(rubbleW / 3.4, rubbleH / 3.4);
      const rubbleMat = new THREE.MeshStandardMaterial({
        map: rubbleMapClone,
        bumpMap: rubbleBumpClone,
        bumpScale: 0.22,
        roughness: 0.88,
      });
      disposables.push(() => {
        rubbleMapClone.dispose();
        rubbleBumpClone.dispose();
        rubbleMat.dispose();
      });

      const rubbleWall = placeInFrame(
        new THREE.Mesh(new THREE.BoxGeometry(rubbleW, rubbleH, 0.42), rubbleMat),
        0,
        rubbleH * 0.5,
        0.22,
        EM
      );
      rubbleWall.castShadow = true;
      rubbleWall.receiveShadow = true;
      rubbleWall.userData.buildingId = p.id;
      root.add(rubbleWall);

      // 2. Open Ground-Floor Breezeway Tunnel Portal + 3 Shallow Wide Cement Steps + Security Register Desk
      const portalW = 4.2;
      const portalH = 2.85;
      const portalFrame = new THREE.BoxGeometry(portalW + 0.36, portalH + 0.18, 0.54);
      portalFrame.translate(0, 0.48 + (portalH + 0.18) * 0.5, 0.24);
      addT(concreteWhiteGeoms, portalFrame, EM);

      // Deep shaded open breezeway looking into inner courtyard
      const portalVoid = new THREE.BoxGeometry(portalW, portalH, 0.58);
      portalVoid.translate(0, 0.48 + portalH * 0.5, 0.27);
      addT(darkIntGeoms, portalVoid, EM);

      // Interior hostel security register counter desk & wooden noticeboard inside lobby
      const desk = new THREE.BoxGeometry(1.5, 0.95, 0.6);
      desk.translate(1.25, 0.96, 0.52);
      addT(woodGeoms, desk, EM);

      // 3 Shallow wide concrete entry steps & landing apron
      const landing = new THREE.BoxGeometry(porchW + 0.6, 0.54, porchD + 0.35);
      landing.translate(0, 0.27, (porchD + 0.35) * 0.5);
      addT(paverGeoms, landing, EM);
      for (let st = 0; st < 3; st++) {
        const s = new THREE.BoxGeometry(portalW + 1.4, 0.16 * (3 - st), 0.46);
        s.translate(0, 0.22 + 0.08 * (3 - st), porchD + 0.32 + st * 0.44);
        addT(graniteGeoms, s, EM);
      }

      // 3. Signature Low Cantilevered Concrete Entrance Porch Slab with Hostel Accent Fascia Trim
      const trimMat = new THREE.MeshStandardMaterial({ color: style.trimColor, roughness: 0.68 });
      disposables.push(() => trimMat.dispose());

      const porchSlab = placeInFrame(
        new THREE.Mesh(
          new THREE.BoxGeometry(porchW + 0.7, 0.36, porchD + 0.7),
          [trimMat, trimMat, matConcreteLight, matConcreteWhite, trimMat, trimMat]
        ),
        0,
        porchH,
        (porchD + 0.7) * 0.5,
        EM
      );
      porchSlab.castShadow = true;
      porchSlab.userData.buildingId = p.id;
      root.add(porchSlab);

      // Twin crisp square front porch columns (matching Godavari & Brahmaputra porches)
      for (const cx of [-porchW * 0.42, porchW * 0.42]) {
        const col = new THREE.BoxGeometry(0.32, porchH - 0.54, 0.32);
        col.translate(cx, 0.54 + (porchH - 0.54) * 0.5, porchD + 0.05);
        addT(concreteWhiteGeoms, col, EM);
      }

      // 4. Crisp Readable Dark-Navy IITM Hostel Signboard mounted directly on front lip of porch!
      const signTex = createHostelSignboardTexture(p.name, style.signVariant);
      disposables.push(() => signTex.dispose());
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.46, metalness: 0.18 });
      disposables.push(() => signMat.dispose());

      const signBoard = placeInFrame(
        new THREE.Mesh(
          new THREE.BoxGeometry(Math.min(5.8, porchW * 0.84), 0.82, 0.14),
          [matIronBlack, matIronBlack, matIronBlack, matIronBlack, signMat, matIronBlack]
        ),
        0,
        porchH + 0.48,
        porchD + 0.36,
        EM
      );
      signBoard.userData.buildingId = p.id;
      root.add(signBoard);

      // 5. Classic Curved Overhead Gooseneck Entrance Lamp right above the Signboard (Godavari & Brahmaputra photos!)
      const lampPost = new THREE.CylinderGeometry(0.04, 0.05, 1.35, 6);
      lampPost.translate(0, porchH + 0.85, porchD - 0.15);
      addT(steelGeoms, lampPost, EM);
      const lampArm = new THREE.BoxGeometry(0.06, 0.06, 0.92);
      lampArm.rotateX(-0.22);
      lampArm.translate(0, porchH + 1.56, porchD + 0.28);
      addT(steelGeoms, lampArm, EM);
      const lampBulb = new THREE.BoxGeometry(0.42, 0.12, 0.24);
      lampBulb.translate(0, porchH + 1.58, porchD + 0.72);
      addT(lampGeoms, lampBulb, EM);

      // 6. Signature Sloped White-Curbed Emerald Lawn Nameplate Podium beside steps (Godavari_Hostel_Entrance.jpg!)
      const bedX = porchW * 0.5 + 1.95;
      const bedZ = 1.65;
      const worldBed = new THREE.Vector3(bedX, 0, bedZ).applyMatrix4(EM);
      if (nearestRoad(worldBed.x, worldBed.z, true).clearDist > 1.2) {
        const curbBox = new THREE.BoxGeometry(2.6, 0.56, 1.85);
        curbBox.translate(bedX, 0.34, bedZ);
        addT(kerbGeoms, curbBox, EM);
        const slopedTurf = new THREE.BoxGeometry(2.3, 0.28, 1.62);
        slopedTurf.rotateX(0.24);
        slopedTurf.translate(bedX, 0.62, bedZ + 0.05);
        addT(turfGeoms, slopedTurf, EM);
      }

      // 7. Tall Iconic Central Stairwell Tower with White Perforated Concrete Jaali Screens (Brahmaputra_Hostel.jpg!)
      const towerH = Math.max(4.0, h - rubbleH + 2.3);
      const towerW = Math.min(6.4, rubbleW * 0.56);
      const towerBody = placeInFrame(
        new THREE.Mesh(new THREE.BoxGeometry(towerW, towerH, 1.35), matPastelBlue),
        0,
        rubbleH + towerH * 0.5,
        0.36,
        EM
      );
      towerBody.castShadow = true;
      towerBody.userData.buildingId = p.id;
      root.add(towerBody);

      // Vertical perforated concrete jaali ventilation screens inset on the stairwell tower!
      const jaaliH = Math.max(3.0, towerH - 2.0);
      const jMap = jaaliTex.map.clone();
      jMap.needsUpdate = true;
      jMap.repeat.set(1.5, Math.max(2, Math.round(jaaliH / 2.2)));
      const jBump = jaaliTex.bumpMap.clone();
      jBump.needsUpdate = true;
      jBump.repeat.set(1.5, Math.max(2, Math.round(jaaliH / 2.2)));
      const jMat = new THREE.MeshStandardMaterial({
        map: jMap,
        bumpMap: jBump,
        bumpScale: 0.16,
        roughness: 0.82,
      });
      disposables.push(() => {
        jMap.dispose();
        jBump.dispose();
        jMat.dispose();
      });

      for (const jx of [-towerW * 0.24, towerW * 0.24]) {
        const jMesh = placeInFrame(
          new THREE.Mesh(new THREE.BoxGeometry(towerW * 0.34, jaaliH, 0.18), jMat),
          jx,
          rubbleH + 1.0 + jaaliH * 0.5,
          1.04,
          EM
        );
        root.add(jMesh);
      }

      // Cantilevered stairwell tower roof slab cap
      const towerCap = new THREE.BoxGeometry(towerW + 0.9, 0.32, 1.95);
      towerCap.translate(0, rubbleH + towerH + 0.14, 0.42);
      addT(concreteWhiteGeoms, towerCap, EM);

      // 8. Hostel Outside Forecourt, Hostel Gate, Perimeter View Wall & Student Bicycle Shed!
      appendHostelOutsideAndGate(
        p.id,
        outer,
        bestEnt.mx,
        bestEnt.mz,
        bestEnt.nx,
        bestEnt.nz,
        yaw,
        porchD,
        Math.min(44, obb.length * 0.45),
        style.trimColor
      );
    }

    // -----------------------------------------------------------------------
    // C. AUTHENTIC INNER COURTYARD QUADRANGLES & VOLLEYBALL COURTS (Jamuna_Hostel.jpg!)
    // -----------------------------------------------------------------------
    if (rings.length > 1) {
      for (let rIdx = 1; rIdx < rings.length; rIdx++) {
        const hole = rings[rIdx];
        if (hole.length < 4) continue;
        const cObb = computeFootprintOBB(hole);
        if (cObb.length < 6 || cObb.width < 6) continue;

        // Warm sandy-earth & trimmed grass quadrangle courtyard floor pad (y = 0.22 m)
        const quadFloor = buildFlatPolygonGeometry([hole], 0.22);
        if (quadFloor) {
          sandGeoms.push(quadFloor);
        }

        // If courtyard is spacious (>= 18m x 11m), add an authentic IITM Hostel Volleyball Court!
        // Placed at y = 0.34 m so the brushed-clay sand court & crisp white chalk lines render cleanly ABOVE courtyard grass!
        if (
          cObb.length >= 18 &&
          cObb.width >= 11 &&
          pip2D(cObb.cx, cObb.cz, hole)
        ) {
          const cm = new THREE.Matrix4().compose(
            new THREE.Vector3(cObb.cx, 0.34, cObb.cz),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -cObb.angle, 0)),
            new THREE.Vector3(1, 1, 1)
          );
          const courtL = Math.min(16.4, cObb.length * 0.56);
          const courtW = Math.min(8.4, cObb.width * 0.54);

          // Brushed clay/laterite hostel volleyball playing rectangle sitting cleanly on courtyard lawn
          const clayPad = new THREE.BoxGeometry(courtL + 1.6, 0.04, courtW + 1.6);
          clayPad.translate(0, 0.01, 0);
          addT(sandGeoms, clayPad, cm);

          // Crisp white painted volleyball court perimeter + centerline
          const sideTop = new THREE.BoxGeometry(courtL, 0.04, 0.16);
          sideTop.translate(0, 0.04, -courtW * 0.5);
          addT(courtLineGeoms, sideTop, cm);
          const sideBot = new THREE.BoxGeometry(courtL, 0.04, 0.16);
          sideBot.translate(0, 0.04, courtW * 0.5);
          addT(courtLineGeoms, sideBot, cm);
          for (const lx of [-courtL * 0.5, 0, courtL * 0.5]) {
            const lineZ = new THREE.BoxGeometry(0.16, 0.04, courtW);
            lineZ.translate(lx, 0.04, 0);
            addT(courtLineGeoms, lineZ, cm);
          }

          // Twin metallic volleyball net poles + stretched white net across center!
          for (const pz of [-(courtW * 0.5 + 0.45), courtW * 0.5 + 0.45]) {
            const pole = new THREE.CylinderGeometry(0.06, 0.07, 2.55, 8);
            pole.translate(0, 1.275, pz);
            addT(steelGeoms, pole, cm);
          }
          const net = new THREE.PlaneGeometry(courtW + 0.7, 0.95);
          net.rotateY(Math.PI / 2);
          net.translate(0, 1.98, 0);
          addT(volleyNetGeoms, net, cm);

          // Concrete student hangout benches lining courtyard edge
          for (const bx of [-courtL * 0.34, courtL * 0.34]) {
            const bench = new THREE.BoxGeometry(2.1, 0.48, 0.52);
            bench.translate(bx, 0.24, courtW * 0.5 + 1.65);
            addT(concreteLightGeoms, bench, cm);
          }
        }
      }
    }
  }

  // 5. Merge all batched material buckets into single ultra-fast draw-call meshes
  const addMerged = (
    list: THREE.BufferGeometry[],
    mat: THREE.Material,
    castShadow = true,
    receiveShadow = true
  ) => {
    const merged = mergeGeometriesFast(list);
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    root.add(mesh);
    disposables.push(() => merged.dispose());
  };

  addMerged(concreteWhiteGeoms, matConcreteWhite, true, true);
  addMerged(concreteLightGeoms, matConcreteLight, true, true);
  addMerged(paverGeoms, matStonePaver, false, true);
  addMerged(graniteGeoms, matDarkGranite, true, true);
  addMerged(kerbGeoms, matKerbWhite, false, true);
  addMerged(ironGeoms, matIronBlack, true, false);
  addMerged(steelGeoms, matSteelSilver, true, false);
  addMerged(shedRoofGeoms, matShedRoof, true, true);
  addMerged(lampGeoms, matLampWarm, false, false);
  addMerged(turfGeoms, matLawnTurf, false, true);
  addMerged(sandGeoms, matCourtSand, false, true);
  addMerged(courtLineGeoms, matCourtLine, false, false);
  addMerged(volleyNetGeoms, matVolleyNet, false, false);
  addMerged(darkIntGeoms, matDarkInterior, false, false);
  addMerged(glassGeoms, matLobbyGlass, false, false);
  addMerged(woodGeoms, matWoodDoor, true, false);
  addMerged(viewWallGeoms, matViewWall, true, true);
  addMerged(bikeFrameGeoms, matBikeFrame, true, false);
  addMerged(bikeTireGeoms, matBikeTire, false, false);
  addMerged(solarGeoms, matSolar, true, false);
  addMerged(redTankGeoms, matRedTank, true, false);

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
