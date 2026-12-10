/**
 * Ultra-Realistic Procedural PBR Texture Suite for IIT Madras 3D Digital Twin
 *
 * Generates zero-external-dependency, high-resolution CanvasTextures (Albedo,
 * Roughness, Bump, and Alpha-Cutout Botanical Cards) grounded in real Chennai
 * and IIT Madras architectural & ecological references:
 * - Botanical tropical neem/banyan leaf-cluster cards (512px RGBA alpha cutout)
 * - Feathered coconut & royal palm frond cards (512px RGBA alpha cutout)
 * - Furrowed tropical bark texture
 * - 3 distinct IIT Madras PBR facade families:
 *     1. Classic 1960s Indo-German Modernist (Admin, BSB, MSB, HSB, CSE, EE, Physics)
 *     2. Courtyard Hostel Open Corridor & Balcony Galleries (Ganga, Godavari, Mandakini, etc.)
 *     3. Contemporary Structural Glazing & Cladding (NAC-1, NAC-2, Central Library, IC&SR, Himalaya)
 * - Weathered Chennai concrete terrace slab with monsoon patina & waterproofing joints
 * - 1024px multi-octave seamless South Indian earth / grass / canopy floor
 * - 512px weathered Indian asphalt with tire wear & aggregate grain
 * - Polished maroon-granite & gold lettering plaque for Main Gate
 * - Biosciences blue/white ceramic DNA-gel mosaic & GRIHA rooftop solar PV array
 * - Soft coastal Chennai cumulus cloud billboard texture
 */

import * as THREE from "three";

function makeSeededRand(seedInit: number) {
  let s = seedInit;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface FacadePBRSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeat = true,
  aniso = 8
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

/**
 * 512x512 Botanical Tropical Leaf-Cluster Alpha-Cutout Texture (Neem / Banyan / Rain Tree).
 * White-biased luminous greens so per-tree instanceColor & baked AO tint naturally into
 * deep forest emerald, olive, sunlit lime-green, or flowering Gulmohar orange.
 */
export function createBotanicalLeafClusterTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(88103);

  ctx.clearRect(0, 0, size, size);

  // Subtle dark woody twigs radiating from center
  ctx.strokeStyle = "#4a3b2c";
  ctx.lineWidth = 4;
  for (let t = 0; t < 7; t++) {
    const a = (t / 7) * Math.PI * 2 + rand() * 0.4;
    ctx.beginPath();
    ctx.moveTo(size * 0.5, size * 0.52);
    ctx.quadraticCurveTo(
      size * 0.5 + Math.cos(a) * 85,
      size * 0.5 + Math.sin(a) * 85,
      size * 0.5 + Math.cos(a) * 180,
      size * 0.5 + Math.sin(a) * 180
    );
    ctx.stroke();
  }

  // Draw ~480 layered individual elliptical tropical leaflets from back (darker) to front (sunlit)
  for (let i = 0; i < 480; i++) {
    // Concentrate organically toward an irregular branching cluster silhouette
    const rNorm = Math.pow(rand(), 0.62);
    const angle = rand() * Math.PI * 2;
    const lobeBias = 1 + 0.18 * Math.sin(angle * 5 + 0.7);
    const rad = rNorm * 212 * lobeBias;
    const cx = size * 0.5 + Math.cos(angle) * rad;
    const cy = size * 0.5 + Math.sin(angle) * rad;

    const leafLen = 14 + rand() * 18;
    const leafWid = leafLen * (0.42 + rand() * 0.22);
    const rot = angle + (rand() - 0.5) * 1.4;

    // Depth layer shading (inner/earlier leaves darker, outer/later leaves crisp sunlit)
    const depth = i / 480;
    const light = Math.round(132 + depth * 95 + (rand() - 0.5) * 28);
    const gVal = Math.min(255, Math.round(light * 1.07));
    const rVal = Math.min(255, Math.round(light * 0.94));
    const bVal = Math.min(255, Math.round(light * 0.8));

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.fillStyle = `rgb(${rVal},${gVal},${bVal})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, leafLen, leafWid, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp midrib vein highlight on foreground leaves
    if (depth > 0.55) {
      ctx.strokeStyle = `rgba(255,255,230,0.22)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-leafLen * 0.7, 0);
      ctx.lineTo(leafLen * 0.7, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = finalizeTexture(c, true, false, 8);
  tex.generateMipmaps = true;
  return tex;
}

/** 512x512 Feathered Tropical Palm Frond RGBA Alpha-Cutout Texture (44 leaflet pairs). */
export function createFeatheredPalmFrondTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(44109);

  ctx.clearRect(0, 0, w, h);

  // Central green-gold rachis stem running bottom -> top
  const stemGrad = ctx.createLinearGradient(w * 0.5, h, w * 0.5, 14);
  stemGrad.addColorStop(0, "#7c8a48");
  stemGrad.addColorStop(1, "#a6bd5e");
  ctx.strokeStyle = stemGrad;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h - 8);
  ctx.lineTo(w * 0.5, 18);
  ctx.stroke();

  // 42 pairs of long tapered palm leaflets radiating symmetrically from rachis
  const pairs = 42;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1); // 0 = base, 1 = tip
    const y = h - 36 - t * (h - 62);
    // Natural frond envelope: narrow near base, wide mid-frond, pointed tip
    const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const bladeLen = 28 + envelope * 208;
    const bladeW = 4.8 + envelope * 3.8;

    for (const side of [-1, 1]) {
      const droop = (0.28 + t * 0.42 + (rand() - 0.5) * 0.08) * side;
      const tipX = w * 0.5 + side * bladeLen;
      const tipY = y - bladeLen * (0.22 + t * 0.35);
      const ctrlX = w * 0.5 + side * bladeLen * 0.55;
      const ctrlY = y - bladeLen * (0.28 + t * 0.22);

      const shade = 158 + Math.round(t * 58 + (rand() - 0.5) * 26);
      ctx.fillStyle = `rgb(${Math.round(shade * 0.88)},${Math.min(255, Math.round(shade * 1.08))},${Math.round(shade * 0.72)})`;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, y + bladeW * 0.5);
      ctx.quadraticCurveTo(ctrlX, ctrlY + bladeW * 0.65, tipX, tipY + droop * 6);
      ctx.quadraticCurveTo(ctrlX, ctrlY - bladeW * 0.65, w * 0.5, y - bladeW * 0.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  return finalizeTexture(c, true, false, 8);
}

/** 256x256 Furrowed Tropical Tree Bark Texture. */
export function createBarkTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(31207);

  ctx.fillStyle = "#5c4a3a";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 2 + rand() * 5;
    const h = 18 + rand() * 54;
    ctx.fillStyle =
      rand() > 0.5 ? "rgba(32,24,18,0.28)" : "rgba(130,112,92,0.18)";
    ctx.fillRect(x, y, w, h);
  }
  return finalizeTexture(c, true, true, 4);
}

/**
 * Facade Family 1: Classic 1960s IIT Madras Indo-German Modernist Architecture
 * (Admin Block, BSB, MSB, HSB, CSE, Electrical Sciences, Physics, Ranganathan)
 * Features projecting concrete chajjas, vertical brise-soleil fins, monsoon patina,
 * recessed shaded louvered glass windows & crisp mullion reflections.
 */
export function createAcademicFacadePBR(): FacadePBRSet {
  const size = 512;
  const aC = document.createElement("canvas");
  const rC = document.createElement("canvas");
  const bC = document.createElement("canvas");
  aC.width = rC.width = bC.width = size;
  aC.height = rC.height = bC.height = size;

  const aCtx = aC.getContext("2d")!;
  const rCtx = rC.getContext("2d")!;
  const bCtx = bC.getContext("2d")!;
  const rand = makeSeededRand(4091);

  aCtx.fillStyle = "#f2eee6";
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#e6e6e6";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#888888";
  bCtx.fillRect(0, 0, size, size);

  // Subtle concrete formwork joints & warm Chennai weathering
  for (let i = 0; i < 5000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    aCtx.fillStyle = rand() > 0.48 ? "rgba(85,74,62,0.036)" : "rgba(255,252,244,0.04)";
    aCtx.fillRect(x, y, 1 + rand() * 3, 1 + rand() * 6);
    bCtx.fillStyle = rand() > 0.5 ? "rgba(65,65,65,0.08)" : "rgba(205,205,205,0.08)";
    bCtx.fillRect(x, y, 2, 2);
  }

  // Projecting horizontal concrete floor slab & deep chajja sunshade
  aCtx.fillStyle = "#e7e2d8";
  aCtx.fillRect(0, 0, size, 48);
  aCtx.fillStyle = "#cfc7ba";
  aCtx.fillRect(0, 48, size, 18);
  const sh = aCtx.createLinearGradient(0, 66, 0, 114);
  sh.addColorStop(0, "rgba(28,25,22,0.56)");
  sh.addColorStop(1, "rgba(28,25,22,0)");
  aCtx.fillStyle = sh;
  aCtx.fillRect(0, 66, size, 48);
  bCtx.fillStyle = "#ffffff";
  bCtx.fillRect(0, 38, size, 28);
  bCtx.fillStyle = "#202020";
  bCtx.fillRect(0, 66, size, 16);

  // 4 Shaded Window Bays with vertical concrete brise-soleil fins
  const bayW = size / 4;
  for (let i = 0; i < 4; i++) {
    const bx = i * bayW;
    // Projecting vertical fin + cast side shadow
    aCtx.fillStyle = "#ece7dd";
    aCtx.fillRect(bx, 66, 16, 296);
    aCtx.fillStyle = "rgba(35,31,26,0.28)";
    aCtx.fillRect(bx + 16, 66, 9, 294);
    bCtx.fillStyle = "#e6e6e6";
    bCtx.fillRect(bx, 66, 16, 296);

    const wx = bx + 22;
    const wy = 92;
    const ww = bayW - 32;
    const wh = 232;

    // Deep recessed reveal
    aCtx.fillStyle = "#484a4d";
    aCtx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
    bCtx.fillStyle = "#121212";
    bCtx.fillRect(wx, wy, ww, wh);

    // Realistic sky-reflecting shaded glass + subtle warm interior hints
    const gGrad = aCtx.createLinearGradient(wx, wy, wx, wy + wh);
    gGrad.addColorStop(0, "#1d2730");
    gGrad.addColorStop(0.25, "#324556");
    gGrad.addColorStop(0.62, "#516c80");
    gGrad.addColorStop(1, "#2c3c48");
    aCtx.fillStyle = gGrad;
    aCtx.fillRect(wx, wy, ww, wh);

    // Occasional subtle warm lit classroom/office interior depth
    if (rand() < 0.35) {
      aCtx.fillStyle = "rgba(240,218,175,0.16)";
      aCtx.fillRect(wx + 4, wy + wh * 0.35, ww - 8, wh * 0.58);
    }

    // Diagonal sky specular sheen
    aCtx.fillStyle = "rgba(218,238,252,0.18)";
    aCtx.beginPath();
    aCtx.moveTo(wx, wy + wh * 0.42);
    aCtx.lineTo(wx + ww * 0.68, wy);
    aCtx.lineTo(wx + ww * 0.94, wy);
    aCtx.lineTo(wx, wy + wh * 0.68);
    aCtx.closePath();
    aCtx.fill();

    // Glossy glass roughness
    rCtx.fillStyle = "#181818";
    rCtx.fillRect(wx, wy, ww, wh);

    // Fine mullions & horizontal louver transom
    aCtx.fillStyle = "#cbc5ba";
    aCtx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
    aCtx.fillRect(wx, wy + wh * 0.3, ww, 4);
    aCtx.fillRect(wx, wy + wh * 0.68, ww, 3);
    rCtx.fillStyle = "#909090";
    rCtx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
    rCtx.fillRect(wx, wy + wh * 0.3, ww, 4);

    // Sill + monsoon drip stain
    aCtx.fillStyle = "#eae5dc";
    aCtx.fillRect(wx - 5, wy + wh + 2, ww + 10, 15);
    const drip = aCtx.createLinearGradient(0, wy + wh + 17, 0, wy + wh + 46);
    drip.addColorStop(0, "rgba(65,58,48,0.22)");
    drip.addColorStop(1, "rgba(65,58,48,0)");
    aCtx.fillStyle = drip;
    aCtx.fillRect(wx - 2, wy + wh + 17, ww + 4, 29);
    bCtx.fillStyle = "#e8e8e8";
    bCtx.fillRect(wx - 5, wy + wh + 2, ww + 10, 15);
  }

  const sp = aCtx.createLinearGradient(0, 362, 0, size);
  sp.addColorStop(0, "#ede8df");
  sp.addColorStop(0.86, "#e0dad0");
  sp.addColorStop(1, "#ccc5b9");
  aCtx.fillStyle = sp;
  aCtx.fillRect(0, 362, size, size - 362);

  const map = finalizeTexture(aC, true);
  const roughnessMap = finalizeTexture(rC, false);
  const bumpMap = finalizeTexture(bC, false);
  return {
    map,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Facade Family 2: IIT Madras Open-Corridor Courtyard Hostels & Residential Blocks
 * Grounded in verified Wikimedia photos (Jamuna_Hostel.jpg, Brahmaputra_Hostel.jpg):
 * Bright off-white/pale-cream continuous concrete parapet bands, deeply shadowed open
 * walkways, recessed dark-wood room doors & louvered ventilators, structural concrete columns.
 */
export function createHostelGalleryPBR(): FacadePBRSet {
  const size = 512;
  const aC = document.createElement("canvas");
  const rC = document.createElement("canvas");
  const bC = document.createElement("canvas");
  aC.width = rC.width = bC.width = size;
  aC.height = rC.height = bC.height = size;

  const aCtx = aC.getContext("2d")!;
  const rCtx = rC.getContext("2d")!;
  const bCtx = bC.getContext("2d")!;
  const rand = makeSeededRand(7129);

  // Crisp off-white / sunlit South Indian lime-washed exterior plaster
  aCtx.fillStyle = "#f5f3ee";
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#ebebeb";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#929292";
  bCtx.fillRect(0, 0, size, size);

  // Authentic subtle Chennai monsoon plaster patina
  for (let i = 0; i < 4200; i++) {
    aCtx.fillStyle = rand() > 0.48 ? "rgba(72,66,58,0.036)" : "rgba(255,254,250,0.04)";
    aCtx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2 + rand() * 6);
  }

  // Top projecting concrete floor slab fascia & shaded soffit lip
  aCtx.fillStyle = "#ebe7df";
  aCtx.fillRect(0, 0, size, 42);
  aCtx.fillStyle = "#d3cdc2";
  aCtx.fillRect(0, 42, size, 12);
  bCtx.fillStyle = "#f4f4f4";
  bCtx.fillRect(0, 0, size, 52);

  // 3 Wide Open Corridor/Balcony Bays with deep realistic hallway shadow + recessed room doors/windows
  const bayW = size / 3;
  for (let i = 0; i < 3; i++) {
    const bx = i * bayW;
    // Crisp structural square corridor column + thin cast shadow edge
    aCtx.fillStyle = "#f0ede6";
    aCtx.fillRect(bx, 54, 24, 246);
    aCtx.fillStyle = "rgba(35,34,32,0.22)";
    aCtx.fillRect(bx + 24, 54, 6, 246);
    bCtx.fillStyle = "#eaeaea";
    bCtx.fillRect(bx, 54, 24, 246);

    const ox = bx + 24;
    const ow = bayW - 24;
    // Deep recessed shadowed hostel corridor gallery (signature look of Jamuna & Godavari!)
    const corrGrad = aCtx.createLinearGradient(0, 54, 0, 298);
    corrGrad.addColorStop(0, "#15191f");
    corrGrad.addColorStop(0.45, "#282f37");
    corrGrad.addColorStop(0.85, "#42484f");
    corrGrad.addColorStop(1, "#555a60");
    aCtx.fillStyle = corrGrad;
    aCtx.fillRect(ox, 54, ow, 244);
    bCtx.fillStyle = "#0a0a0a";
    bCtx.fillRect(ox, 54, ow, 244);

    // Interior recessed dark teak hostel room door + upper ventilator + iron-barred window
    aCtx.fillStyle = "#2b2119";
    aCtx.fillRect(ox + ow * 0.14, 114, ow * 0.32, 166);
    // Warm subtle room tube-light reflection in ~30% of rooms
    if (rand() < 0.32) {
      aCtx.fillStyle = "rgba(248,236,204,0.18)";
      aCtx.fillRect(ox + ow * 0.54, 118, ow * 0.3, 88);
    } else {
      aCtx.fillStyle = "#3b4c5a";
      aCtx.fillRect(ox + ow * 0.54, 118, ow * 0.3, 88);
    }
    // Fine white/grey window grill bars
    aCtx.fillStyle = "#8a9299";
    aCtx.fillRect(ox + ow * 0.68, 118, 3, 88);
    aCtx.fillRect(ox + ow * 0.54, 160, ow * 0.3, 3);
    rCtx.fillStyle = "#262626";
    rCtx.fillRect(ox + ow * 0.54, 118, ow * 0.3, 88);

    // Slim horizontal parapet guard rail bar just above solid concrete wall
    aCtx.fillStyle = "#dad6ce";
    aCtx.fillRect(ox, 276, ow, 5);
  }

  // Crisp continuous solid white-plaster balcony parapet wall (bottom 42% of each storey)
  const parGrad = aCtx.createLinearGradient(0, 298, 0, size);
  parGrad.addColorStop(0, "#faf8f4");
  parGrad.addColorStop(0.1, "#f0ede6");
  parGrad.addColorStop(0.85, "#e2ddd3");
  parGrad.addColorStop(1, "#ccc6ba");
  aCtx.fillStyle = parGrad;
  aCtx.fillRect(0, 298, size, size - 298);

  // Subtle vertical monsoon drip marks just under the top parapet coping lip
  for (let d = 0; d < 28; d++) {
    const dx = rand() * size;
    const dg = aCtx.createLinearGradient(0, 304, 0, 344);
    dg.addColorStop(0, "rgba(70,64,54,0.12)");
    dg.addColorStop(1, "rgba(70,64,54,0)");
    aCtx.fillStyle = dg;
    aCtx.fillRect(dx, 304, 2 + rand() * 4, 40);
  }

  // Crisp white coping cap line on top of parapet
  aCtx.fillStyle = "#ffffff";
  aCtx.fillRect(0, 294, size, 8);
  bCtx.fillStyle = "#f4f4f4";
  bCtx.fillRect(0, 294, size, size - 294);

  const map = finalizeTexture(aC, true);
  const roughnessMap = finalizeTexture(rC, false);
  const bumpMap = finalizeTexture(bC, false);
  return {
    map,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Dedicated PBR Facade for Mandakini Hostel (verified Mandakini_Hostel_IIT_Madras_2.jpg):
 * Cool pale ice-blue/grey wings with continuous crisp white safety-mesh / vertical-grille
 * screened horizontal balcony corridors and recessed dark room windows behind the grille.
 */
export function createMandakiniFacadePBR(): FacadePBRSet {
  const size = 512;
  const aC = document.createElement("canvas");
  const rC = document.createElement("canvas");
  const bC = document.createElement("canvas");
  aC.width = rC.width = bC.width = size;
  aC.height = rC.height = bC.height = size;

  const aCtx = aC.getContext("2d")!;
  const rCtx = rC.getContext("2d")!;
  const bCtx = bC.getContext("2d")!;
  const rand = makeSeededRand(19968);

  // Cool pale ice-blue/grey painted concrete wings (exact match to Mandakini photo!)
  aCtx.fillStyle = "#ccdbe2";
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#dcdcdc";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#888888";
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    aCtx.fillStyle = rand() > 0.5 ? "rgba(55,75,88,0.03)" : "rgba(255,255,255,0.035)";
    aCtx.fillRect(rand() * size, rand() * size, 2, 4);
  }

  // Horizontal concrete slab edge top
  aCtx.fillStyle = "#dce7ec";
  aCtx.fillRect(0, 0, size, 40);
  aCtx.fillStyle = "#b0c3cc";
  aCtx.fillRect(0, 40, size, 12);
  bCtx.fillStyle = "#f0f0f0";
  bCtx.fillRect(0, 0, size, 50);

  // 4 Screened Balcony Corridor Bays
  const bayW = size / 4;
  for (let i = 0; i < 4; i++) {
    const bx = i * bayW;
    // Pale ice-blue structural pier
    aCtx.fillStyle = "#c8d8e0";
    aCtx.fillRect(bx, 52, 20, 250);
    bCtx.fillStyle = "#e0e0e0";
    bCtx.fillRect(bx, 52, 20, 250);

    const ox = bx + 20;
    const ow = bayW - 20;
    // Recessed corridor darkness behind white safety grille
    const g = aCtx.createLinearGradient(0, 52, 0, 302);
    g.addColorStop(0, "#1d2730");
    g.addColorStop(0.55, "#364652");
    g.addColorStop(1, "#4e606d");
    aCtx.fillStyle = g;
    aCtx.fillRect(ox, 52, ow, 250);
    bCtx.fillStyle = "#181818";
    bCtx.fillRect(ox, 52, ow, 250);

    // Recessed wooden double-shutter room window inside corridor
    aCtx.fillStyle = "#3b2c20";
    aCtx.fillRect(ox + ow * 0.22, 108, ow * 0.56, 124);
    rCtx.fillStyle = "#404040";
    rCtx.fillRect(ox + ow * 0.22, 108, ow * 0.56, 124);

    // Crisp bright white vertical + horizontal safety mesh / anti-pigeon grille bars (signature Mandakini look!)
    aCtx.fillStyle = "rgba(244,248,250,0.78)";
    bCtx.fillStyle = "#d0d0d0";
    for (let gx = ox + 6; gx < ox + ow - 3; gx += 12) {
      aCtx.fillRect(gx, 52, 2.5, 250);
      bCtx.fillRect(gx, 52, 2.5, 250);
    }
    for (let gy = 98; gy < 300; gy += 56) {
      aCtx.fillRect(ox, gy, ow, 3.5);
    }
  }

  // Pale ice-blue continuous solid balcony parapet wall below corridor
  const par = aCtx.createLinearGradient(0, 302, 0, size);
  par.addColorStop(0, "#dce8ee");
  par.addColorStop(0.15, "#c6d7e0");
  par.addColorStop(0.88, "#b7cad4");
  par.addColorStop(1, "#9fb4bf");
  aCtx.fillStyle = par;
  aCtx.fillRect(0, 302, size, size - 302);
  aCtx.fillStyle = "#eef5f8";
  aCtx.fillRect(0, 298, size, 8);
  bCtx.fillStyle = "#ececec";
  bCtx.fillRect(0, 298, size, size - 298);

  const map = finalizeTexture(aC, true);
  const roughnessMap = finalizeTexture(rC, false);
  const bumpMap = finalizeTexture(bC, false);
  return {
    map,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Facade Family 3: Contemporary Research Complexes (NAC-1, NAC-2, Central Library, IC&SR, Himalaya)
 * Sleek tinted ribbon curtain glazing, brushed aluminum mullions, stone/ACP cladding bands.
 */
export function createContemporaryFacadePBR(): FacadePBRSet {
  const size = 512;
  const aC = document.createElement("canvas");
  const rC = document.createElement("canvas");
  const bC = document.createElement("canvas");
  aC.width = rC.width = bC.width = size;
  aC.height = rC.height = bC.height = size;

  const aCtx = aC.getContext("2d")!;
  const rCtx = rC.getContext("2d")!;
  const bCtx = bC.getContext("2d")!;

  aCtx.fillStyle = "#eeebe4";
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#d8d8d8";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#909090";
  bCtx.fillRect(0, 0, size, size);

  // Clean sandstone/concrete spandrel band top & bottom
  aCtx.fillStyle = "#e8e3d9";
  aCtx.fillRect(0, 0, size, 92);
  aCtx.fillStyle = "#dcd6ca";
  aCtx.fillRect(0, 388, size, size - 388);
  // Subtle cladding panel grooves
  aCtx.strokeStyle = "rgba(95,90,82,0.22)";
  aCtx.lineWidth = 2;
  for (let x = 0; x <= size; x += 128) {
    aCtx.beginPath();
    aCtx.moveTo(x, 0);
    aCtx.lineTo(x, 92);
    aCtx.moveTo(x, 388);
    aCtx.lineTo(x, size);
    aCtx.stroke();
  }

  // Continuous horizontal ribbon structural glazing
  const glass = aCtx.createLinearGradient(0, 92, 0, 388);
  glass.addColorStop(0, "#243644");
  glass.addColorStop(0.35, "#3e5c72");
  glass.addColorStop(0.7, "#5e8096");
  glass.addColorStop(1, "#2f4759");
  aCtx.fillStyle = glass;
  aCtx.fillRect(0, 92, size, 296);

  // Crisp glossy roughness strictly over curtain glass
  rCtx.fillStyle = "#141414";
  rCtx.fillRect(0, 92, size, 296);
  bCtx.fillStyle = "#282828";
  bCtx.fillRect(0, 92, size, 296);

  // Diagonal crisp sky reflection streaks
  aCtx.fillStyle = "rgba(220,242,255,0.2)";
  for (let sx = -80; sx < size; sx += 160) {
    aCtx.beginPath();
    aCtx.moveTo(sx, 388);
    aCtx.lineTo(sx + 95, 92);
    aCtx.lineTo(sx + 130, 92);
    aCtx.lineTo(sx + 35, 388);
    aCtx.closePath();
    aCtx.fill();
  }

  // Brushed aluminum vertical & horizontal curtain mullions
  aCtx.fillStyle = "#c8cdd2";
  rCtx.fillStyle = "#6a6a6a";
  bCtx.fillStyle = "#d8d8d8";
  for (let x = 0; x < size; x += 64) {
    aCtx.fillRect(x, 92, 6, 296);
    rCtx.fillRect(x, 92, 6, 296);
    bCtx.fillRect(x, 92, 6, 296);
  }
  aCtx.fillRect(0, 92, size, 8);
  aCtx.fillRect(0, 232, size, 6);
  aCtx.fillRect(0, 380, size, 8);

  const map = finalizeTexture(aC, true);
  const roughnessMap = finalizeTexture(rC, false);
  const bumpMap = finalizeTexture(bC, false);
  return {
    map,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

/** Weathered South Indian concrete terrace rooftop texture with waterproofing tile joints & monsoon patina. */
export function createRoofTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(9907);

  ctx.fillStyle = "#d9d4ca";
  ctx.fillRect(0, 0, size, size);

  // Waterproofing terrace tile grid
  ctx.strokeStyle = "rgba(82,74,64,0.16)";
  ctx.lineWidth = 1;
  for (let p = 0; p < size; p += 32) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Organic Chennai monsoon weathering clouds & drainage stains
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 52;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rand() > 0.45 ? "rgba(74,66,56,0.10)" : "rgba(255,250,242,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(65,58,50,0.06)" : "rgba(255,250,240,0.05)";
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  return finalizeTexture(c, true, true, 4);
}

/** 1024x1024 High-Res Seamless Multi-Octave South Indian Forest-Floor & Grass Ground Texture. */
export function createNaturalGroundTexture(): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(13379);

  ctx.fillStyle = "#7d945f";
  ctx.fillRect(0, 0, size, size);

  // Seamless wrapping soft biome patches (red laterite earth, deep shaded undergrowth, sunlit grass)
  for (let i = 0; i < 680; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 18 + rand() * 78;
    const roll = rand();
    const color =
      roll < 0.36
        ? "rgba(80,108,52,0.16)"
        : roll < 0.64
        ? "rgba(136,118,86,0.14)"
        : roll < 0.86
        ? "rgba(56,82,40,0.15)"
        : "rgba(154,166,108,0.11)";
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const px = x + ox;
        const py = y + oy;
        if (px + r < 0 || px - r > size || py + r < 0 || py - r > size) continue;
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, color);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = g;
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
    }
  }

  // Fine organic grass blades & leaf litter micro-detail
  for (let i = 0; i < 24000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? "rgba(44,64,28,0.13)" : "rgba(176,188,128,0.11)";
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = finalizeTexture(c, true, true, 8);
  tex.repeat.set(20, 20);
  return tex;
}

/** 512x512 Weathered Indian Asphalt Road Texture with subtle tire wear tracks & stone aggregate. */
export function createAsphaltTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(7741);

  ctx.fillStyle = "#c4c7cc";
  ctx.fillRect(0, 0, size, size);

  // Subtle longitudinal tire wear lanes + dusty roadside shoulders
  const shoulderL = ctx.createLinearGradient(0, 0, 56, 0);
  shoulderL.addColorStop(0, "rgba(152,140,120,0.34)");
  shoulderL.addColorStop(1, "rgba(152,140,120,0)");
  ctx.fillStyle = shoulderL;
  ctx.fillRect(0, 0, 56, size);

  const shoulderR = ctx.createLinearGradient(size - 56, 0, size, 0);
  shoulderR.addColorStop(0, "rgba(152,140,120,0)");
  shoulderR.addColorStop(1, "rgba(152,140,120,0.34)");
  ctx.fillStyle = shoulderR;
  ctx.fillRect(size - 56, 0, 56, size);

  // Crisp subtle white painted road edge lines
  ctx.fillStyle = "rgba(245,242,235,0.55)";
  ctx.fillRect(26, 0, 7, size);
  ctx.fillRect(size - 33, 0, 7, size);

  // Fine dark tire-track polish
  ctx.fillStyle = "rgba(35,38,44,0.12)";
  ctx.fillRect(110, 0, 78, size);
  ctx.fillRect(size - 188, 0, 78, size);

  // Mineral aggregate speckle
  for (let i = 0; i < 18000; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.1)" : "rgba(20,24,28,0.14)";
    ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }

  return finalizeTexture(c, true, true, 8);
}

/** Mowed grass stripe texture for Chemplast Cricket Ground & Sports Fields. */
export function createMowedTurfTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(5519);

  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#659c46" : "#588c3c";
    ctx.fillRect(i * 32, 0, 32, size);
  }
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(255,255,215,0.06)" : "rgba(28,52,18,0.07)";
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  return finalizeTexture(c, true, true, 4);
}

/** Authentic Polished Maroon-Granite & Gold Lettering Plaque for IIT Madras Main Gate. */
export function createMainGatePlaqueTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(26878);

  // Polished deep maroon-brown granite base (verified from Facade_of_IIT_Madras.jpg)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#5e2824");
  bg.addColorStop(0.5, "#4d1f1c");
  bg.addColorStop(1, "#3f1816");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Natural granite crystal speckle
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle =
      rand() > 0.5 ? "rgba(210,165,140,0.08)" : "rgba(20,8,8,0.12)";
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  // Gold lettering
  ctx.fillStyle = "#e6b84c";
  ctx.textAlign = "center";
  ctx.font = "bold 28px Georgia, serif";
  ctx.fillText("Indian Institute of Technology", w * 0.5, 68);
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText("Madras", w * 0.5, 106);

  // Iconic circular golden IITM Emblem seal
  ctx.strokeStyle = "#e6b84c";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(w * 0.5, 180, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w * 0.5, 180, 42, 0, Math.PI * 2);
  ctx.stroke();

  // Traditional lamp / flame silhouette in center
  ctx.fillStyle = "#e6b84c";
  ctx.beginPath();
  ctx.moveTo(w * 0.5, 148);
  ctx.quadraticCurveTo(w * 0.5 + 14, 168, w * 0.5, 184);
  ctx.quadraticCurveTo(w * 0.5 - 14, 168, w * 0.5, 148);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w * 0.5, 189, 18, 0, Math.PI);
  ctx.fill();

  return finalizeTexture(c, true, false, 8);
}

/** Blue-and-white pixelated ceramic DNA-gel mosaic panel for Biosciences (verified Wikimedia photo). */
export function createBiosciencesMosaicTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(22032);

  const cols = 12;
  const rows = 24;
  const cw = c.width / cols;
  const ch = c.height / rows;
  const palette = ["#e9eef5", "#cfdbe8", "#8fb1d4", "#4874a8", "#2d5385", "#dce5f0"];

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const bias = Math.sin((r / rows) * Math.PI) * 0.45 + rand() * 0.55;
      const idx = Math.min(palette.length - 1, Math.floor(bias * palette.length));
      ctx.fillStyle = palette[idx];
      ctx.fillRect(col * cw + 0.5, r * ch + 0.5, cw - 1, ch - 1);
    }
  }
  return finalizeTexture(c, true, false, 4);
}

/** Photovoltaic rooftop solar panel array texture (IIT Madras GRIHA 4-star green campus roofs). */
export function createSolarPanelTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#192d4a";
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = "#8aa5c4";
  ctx.lineWidth = 2;
  for (let x = 0; x <= 128; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  for (let y = 0; y <= 128; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  return finalizeTexture(c, true, true, 4);
}

/** Soft feathery coastal Chennai cumulus cloud sprite texture. */
export function createCloudTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(99412);

  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 26; i++) {
    const x = size * (0.28 + rand() * 0.44);
    const y = size * (0.34 + rand() * 0.32);
    const r = 34 + rand() * 52;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,254,250,0.22)");
    g.addColorStop(0.55, "rgba(248,250,253,0.10)");
    g.addColorStop(1, "rgba(248,250,253,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return finalizeTexture(c, true, false, 2);
}

/**
 * Iconic IIT Madras Classic Hostel Random-Rubble Crazy-Paving Entrance Wall Texture
 * Verified directly from Godavari_Hostel_Entrance.jpg (charcoal-black stone + crisp white mortar)
 * and Brahmaputra_Hostel.jpg (deep forest-emerald painted stone + crisp white mortar).
 */
export function createRubbleStoneWallTexture(
  variant: "charcoal" | "emerald"
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; dispose: () => void } {
  const size = 256;
  const c = document.createElement("canvas");
  const bC = document.createElement("canvas");
  c.width = bC.width = size;
  c.height = bC.height = size;
  const ctx = c.getContext("2d")!;
  const bCtx = bC.getContext("2d")!;
  const rand = makeSeededRand(variant === "emerald" ? 64521 : 58913);

  // Generate seamless periodic Voronoi stone seed points (7x7 jittered grid -> ~49 stones per tile)
  const cells = 7;
  const step = size / cells;
  const pts: { x: number; y: number; shade: number }[] = [];
  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      pts.push({
        x: (gx + 0.18 + rand() * 0.64) * step,
        y: (gy + 0.18 + rand() * 0.64) * step,
        shade: 0.8 + rand() * 0.42,
      });
    }
  }

  const img = ctx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const d = img.data;
  const bd = bImg.data;

  // Base stone RGB palettes from real IITM hostel photographs
  const baseR = variant === "emerald" ? 26 : 36;
  const baseG = variant === "emerald" ? 96 : 42;
  const baseB = variant === "emerald" ? 58 : 50;

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let d1 = 1e9;
      let d2 = 1e9;
      let bestShade = 1.0;

      // Check 3x3 periodic neighbor cells around current cell for fast Voronoi
      const cgx = Math.floor(px / step);
      const cgy = Math.floor(py / step);
      for (let oy = -1; oy <= 1; oy++) {
        const ny = (cgy + oy + cells) % cells;
        const wrapY = (cgy + oy < 0 ? -size : cgy + oy >= cells ? size : 0);
        for (let ox = -1; ox <= 1; ox++) {
          const nx = (cgx + ox + cells) % cells;
          const wrapX = (cgx + ox < 0 ? -size : cgx + ox >= cells ? size : 0);
          const pt = pts[ny * cells + nx];
          const dx = px - (pt.x + wrapX);
          const dy = py - (pt.y + wrapY);
          const dist = Math.hypot(dx, dy);
          if (dist < d1) {
            d2 = d1;
            d1 = dist;
            bestShade = pt.shade;
          } else if (dist < d2) {
            d2 = dist;
          }
        }
      }

      const edgeDist = d2 - d1;
      const idx = (py * size + px) * 4;
      if (edgeDist < 3.4) {
        // Crisp bright white raised mortar pointing (signature IITM hostel look!)
        const mShade = edgeDist < 1.8 ? 244 : 226;
        d[idx] = mShade;
        d[idx + 1] = mShade - 2;
        d[idx + 2] = mShade - 7;
        d[idx + 3] = 255;
        bd[idx] = bd[idx + 1] = bd[idx + 2] = 235;
        bd[idx + 3] = 255;
      } else {
        // Textured angular stone surface
        const grain = 0.92 + ((Math.sin(px * 12.7 + py * 7.3) + 1) * 0.08);
        const s = bestShade * grain;
        d[idx] = Math.min(255, Math.round(baseR * s));
        d[idx + 1] = Math.min(255, Math.round(baseG * s));
        d[idx + 2] = Math.min(255, Math.round(baseB * s));
        d[idx + 3] = 255;
        const bv = Math.min(255, Math.round(135 + bestShade * 48));
        bd[idx] = bd[idx + 1] = bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
  }

  ctx.putImageData(img, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = finalizeTexture(c, true, true, 8);
  const bumpMap = finalizeTexture(bC, false, true, 4);
  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Iconic White Perforated Concrete Jaali Ventilation Screen Texture
 * Verified directly from Brahmaputra_Hostel.jpg & Mandakini_Hostel_IIT_Madras_2.jpg:
 * White precast concrete blocks pierced with grids of dark deeply shadowed oval/circular holes.
 */
export function createJaaliScreenTexture(
  frameColor = "#f0ede6"
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; dispose: () => void } {
  const size = 256;
  const c = document.createElement("canvas");
  const bC = document.createElement("canvas");
  c.width = bC.width = size;
  c.height = bC.height = size;
  const ctx = c.getContext("2d")!;
  const bCtx = bC.getContext("2d")!;

  ctx.fillStyle = frameColor;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#e8e8e8";
  bCtx.fillRect(0, 0, size, size);

  // Concrete jaali block seam lines (4x4 precast blocks per tile)
  const blocks = 4;
  const bw = size / blocks;
  ctx.strokeStyle = "rgba(115,110,102,0.28)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= blocks; i++) {
    ctx.beginPath();
    ctx.moveTo(i * bw, 0);
    ctx.lineTo(i * bw, size);
    ctx.moveTo(0, i * bw);
    ctx.lineTo(size, i * bw);
    ctx.stroke();
  }

  // 2x2 circular/oval deeply shadowed perforations inside each precast jaali block
  for (let by = 0; by < blocks; by++) {
    for (let bx = 0; bx < blocks; bx++) {
      for (const sy of [0.28, 0.72]) {
        for (const sx of [0.28, 0.72]) {
          const cx = (bx + sx) * bw;
          const cy = (by + sy) * bw;
          // Recessed inner bezel highlight
          ctx.fillStyle = "#cbc5ba";
          ctx.beginPath();
          ctx.ellipse(cx, cy, bw * 0.17, bw * 0.19, 0, 0, Math.PI * 2);
          ctx.fill();
          // Deep shaded ventilation void
          ctx.fillStyle = "#1c2026";
          ctx.beginPath();
          ctx.ellipse(cx, cy + 1.2, bw * 0.135, bw * 0.155, 0, 0, Math.PI * 2);
          ctx.fill();
          bCtx.fillStyle = "#101010";
          bCtx.beginPath();
          bCtx.ellipse(cx, cy, bw * 0.15, bw * 0.17, 0, 0, Math.PI * 2);
          bCtx.fill();
        }
      }
    }
  }

  const map = finalizeTexture(c, true, true, 8);
  const bumpMap = finalizeTexture(bC, false, true, 4);
  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

export type HostelSignVariant =
  | "classic_navy"
  | "classic_emerald"
  | "mandakini_ochre"
  | "sabarmati_cream"
  | "eastern_modern";

/**
 * Crisp Readable IIT Madras Hostel Entrance Signboard Texture.
 * Matches real hostel nameplates (Brahmaputra_Hostel.jpg, Godavari_Hostel_Entrance.jpg,
 * Mandakini_Hostel_IIT_Madras_2.jpg, Sabarmathi_hostel2.jpg).
 */
export function createHostelSignboardTexture(
  label: string,
  variant: HostelSignVariant
): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const upper = label.toUpperCase();

  if (variant === "mandakini_ochre") {
    ctx.fillStyle = "#e4a83b";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#c98c24";
    ctx.fillRect(0, h - 10, w, 10);
    ctx.fillStyle = "#182848";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 70px Arial, Helvetica, sans-serif";
    ctx.fillText(upper, w * 0.5, h * 0.5);
  } else if (variant === "sabarmati_cream") {
    ctx.fillStyle = "#efe9dd";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#7e2522";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 58px Georgia, serif";
    ctx.fillText(upper, w * 0.5, h * 0.52);
  } else if (variant === "eastern_modern") {
    ctx.fillStyle = "#f2efe8";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#7e241d";
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);
    ctx.fillStyle = "#1f2b38";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `bold ${upper.length > 16 ? 38 : 44}px Arial, Helvetica, sans-serif`;
    ctx.fillText(upper, w * 0.5, h * 0.52);
  } else {
    // Classic IITM hostel dark navy-blue signboard with crisp white trim & bold white lettering
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, variant === "classic_emerald" ? "#163052" : "#182c4e");
    bg.addColorStop(1, variant === "classic_emerald" ? "#10243f" : "#11203b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "#e6eef8";
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = "#f7f9fc";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const fontSize = upper.length > 18 ? 34 : upper.length > 14 ? 40 : 46;
    ctx.font = `800 ${fontSize}px Arial, Helvetica, sans-serif`;
    ctx.fillText(upper, w * 0.5, h * 0.52);
  }

  return finalizeTexture(c, true, false, 8);
}

/** Weathered South Indian Roughcast Plaster Hostel Exterior View Wall Texture. */
export function createHostelViewWallTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(48291);

  // Cream/warm-grey roughcast plaster main face
  ctx.fillStyle = "#e5dfd3";
  ctx.fillRect(0, 0, w, h);

  // Top coping lip shadow
  ctx.fillStyle = "#f2eee6";
  ctx.fillRect(0, 0, w, 12);
  ctx.fillStyle = "rgba(65,58,48,0.22)";
  ctx.fillRect(0, 12, w, 8);

  // Bottom dark granite / damp-proof plinth skirt
  ctx.fillStyle = "#6c675f";
  ctx.fillRect(0, h - 26, w, 26);

  // Subtle vertical expansion joint & Chennai weathering patina
  ctx.fillStyle = "rgba(75,68,58,0.16)";
  ctx.fillRect(w * 0.5 - 1, 12, 2, h - 38);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(78,70,58,0.06)" : "rgba(255,252,244,0.06)";
    ctx.fillRect(rand() * w, 12 + rand() * (h - 38), 2, 2 + rand() * 5);
  }

  return finalizeTexture(c, true, true, 4);
}

/** Exposed South Indian Terracotta Red-Brick Wall Texture (Sabarmati Hostel accent wing). */
export function createTerracottaBrickTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = makeSeededRand(19969);

  ctx.fillStyle = "#d5cdc2";
  ctx.fillRect(0, 0, size, size);

  const rows = 16;
  const cols = 6;
  const bh = size / rows;
  const bw = size / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const shade = 0.86 + rand() * 0.28;
      ctx.fillStyle = `rgb(${Math.round(166 * shade)},${Math.round(76 * shade)},${Math.round(54 * shade)})`;
      ctx.fillRect(col * bw + offset + 1.5, r * bh + 1.5, bw - 3, bh - 3);
    }
  }
  return finalizeTexture(c, true, true, 6);
}

/**
 * Dedicated PBR Facade for Himalaya Mess (Mega Mess II) Wings
 * Grounded directly in verified Wikimedia Commons photo (Himalaya_Students_Mess.jpg):
 * Warm sunlit butter-cream/pale-yellow plastered masonry (#f3e3a4) with crisp projecting
 * vertical concrete pilasters, thin floor slab bands, and tall dark-bronze framed
 * rectangular double-sash dining hall windows.
 */
export function createHimalayaWingPBR(): FacadePBRSet {
  const size = 512;
  const aC = document.createElement("canvas");
  const rC = document.createElement("canvas");
  const bC = document.createElement("canvas");
  aC.width = rC.width = bC.width = size;
  aC.height = rC.height = bC.height = size;

  const aCtx = aC.getContext("2d")!;
  const rCtx = rC.getContext("2d")!;
  const bCtx = bC.getContext("2d")!;
  const rand = makeSeededRand(19968668);

  // Warm sunlit butter-cream plaster exterior (exact tone from Himalaya_Students_Mess.jpg)
  aCtx.fillStyle = "#f2e2a6";
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#e6e6e6";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#8c8c8c";
  bCtx.fillRect(0, 0, size, size);

  // Fine South Indian lime-plaster micro-grain
  for (let i = 0; i < 3600; i++) {
    aCtx.fillStyle = rand() > 0.5 ? "rgba(120,96,52,0.032)" : "rgba(255,252,232,0.042)";
    aCtx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2 + rand() * 5);
  }

  // Horizontal concrete cornice / floor band at top of each storey
  aCtx.fillStyle = "#f7ecc0";
  aCtx.fillRect(0, 0, size, 38);
  aCtx.fillStyle = "#d9c688";
  aCtx.fillRect(0, 38, size, 12);
  aCtx.fillStyle = "rgba(74,56,28,0.22)";
  aCtx.fillRect(0, 50, size, 16);
  bCtx.fillStyle = "#f2f2f2";
  bCtx.fillRect(0, 0, size, 48);

  // 4 Tall Rhythmic Pilaster-Framed Window Bays (matching real Himalaya dining wings!)
  const bayW = size / 4;
  for (let i = 0; i < 4; i++) {
    const bx = i * bayW;
    // Projecting cream vertical concrete pilaster + subtle side shadow
    aCtx.fillStyle = "#f7ecbe";
    aCtx.fillRect(bx, 48, 22, 464);
    aCtx.fillStyle = "rgba(85,66,34,0.22)";
    aCtx.fillRect(bx + 22, 48, 8, 464);
    bCtx.fillStyle = "#ececec";
    bCtx.fillRect(bx, 48, 22, 464);

    // Tall dark bronze-brown recessed double-sash dining hall window
    const wx = bx + 36;
    const wy = 88;
    const ww = bayW - 50;
    const wh = 266;

    // Deep recessed plaster reveal + dark bronze outer frame
    aCtx.fillStyle = "#4d3828";
    aCtx.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
    bCtx.fillStyle = "#161616";
    bCtx.fillRect(wx, wy, ww, wh);

    // Shaded reflective dining-hall glass
    const gGrad = aCtx.createLinearGradient(wx, wy, wx, wy + wh);
    gGrad.addColorStop(0, "#1c1a18");
    gGrad.addColorStop(0.28, "#302b26");
    gGrad.addColorStop(0.68, "#4b4a45");
    gGrad.addColorStop(1, "#2a2723");
    aCtx.fillStyle = gGrad;
    aCtx.fillRect(wx, wy, ww, wh);

    // Warm sunlit dining hall interior glow in ~40% of windows
    if (rand() < 0.42) {
      aCtx.fillStyle = "rgba(255,232,182,0.16)";
      aCtx.fillRect(wx + 4, wy + wh * 0.34, ww - 8, wh * 0.6);
    }

    // Crisp diagonal daylight glass reflection
    aCtx.fillStyle = "rgba(225,240,248,0.17)";
    aCtx.beginPath();
    aCtx.moveTo(wx, wy + wh * 0.45);
    aCtx.lineTo(wx + ww * 0.72, wy);
    aCtx.lineTo(wx + ww * 0.96, wy);
    aCtx.lineTo(wx, wy + wh * 0.72);
    aCtx.closePath();
    aCtx.fill();

    rCtx.fillStyle = "#1a1a1a";
    rCtx.fillRect(wx, wy, ww, wh);

    // Authentic Himalaya dark-brown aluminum mullions (upper transom + vertical center bar)
    aCtx.fillStyle = "#3e2d20";
    aCtx.fillRect(wx, wy + wh * 0.22, ww, 7);
    aCtx.fillRect(wx + ww * 0.5 - 3, wy, 6, wh);
    aCtx.fillRect(wx, wy + wh * 0.64, ww, 4);
    rCtx.fillStyle = "#8a8a8a";
    rCtx.fillRect(wx, wy + wh * 0.22, ww, 7);
    rCtx.fillRect(wx + ww * 0.5 - 3, wy, 6, wh);

    // Cream projecting concrete window sill
    aCtx.fillStyle = "#f9f0cc";
    aCtx.fillRect(wx - 6, wy + wh + 3, ww + 12, 14);
    bCtx.fillStyle = "#e6e6e6";
    bCtx.fillRect(wx - 6, wy + wh + 3, ww + 12, 14);
  }

  // Lower warm cream spandrel panel between window sills and next floor cornice
  const sp = aCtx.createLinearGradient(0, 372, 0, size);
  sp.addColorStop(0, "#f2e2a6");
  sp.addColorStop(0.84, "#e8d594");
  sp.addColorStop(1, "#d8c37e");
  aCtx.fillStyle = sp;
  aCtx.fillRect(0, 372, size, size - 372);

  const map = finalizeTexture(aC, true);
  const roughnessMap = finalizeTexture(rC, false);
  const bumpMap = finalizeTexture(bC, false);
  return {
    map,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Dedicated Curved Bronze-Green Tinted Glass Atrium Curtain Wall PBR for Himalaya Mess
 * Verified directly from Himalaya_Students_Mess.jpg: sleek olive-bronze reflective glass
 * panels framed in fine dark structural aluminum grid mullions.
 */
export function createHimalayaAtriumGlassPBR(): FacadePBRSet {
  const size = 512;
  const aC = document.createElement("canvas");
  const rC = document.createElement("canvas");
  const bC = document.createElement("canvas");
  aC.width = rC.width = bC.width = size;
  aC.height = rC.height = bC.height = size;

  const aCtx = aC.getContext("2d")!;
  const rCtx = rC.getContext("2d")!;
  const bCtx = bC.getContext("2d")!;

  // Smooth bronze-olive reflective architectural glazing gradient
  const bg = aCtx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, "#4d5e58");
  bg.addColorStop(0.32, "#62756e");
  bg.addColorStop(0.68, "#43534d");
  bg.addColorStop(1, "#2f3b37");
  aCtx.fillStyle = bg;
  aCtx.fillRect(0, 0, size, size);

  // Glossy specular glass roughness
  rCtx.fillStyle = "#161616";
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#686868";
  bCtx.fillRect(0, 0, size, size);

  // Subtle horizontal interior slab shadow lines visible behind tinted atrium glass
  for (let y = 164; y < size; y += 170) {
    aCtx.fillStyle = "rgba(22,26,24,0.38)";
    aCtx.fillRect(0, y, size, 24);
  }

  // Diagonal luminous Chennai sky reflection streak across curved glass
  const streak = aCtx.createLinearGradient(0, 0, size, size * 0.8);
  streak.addColorStop(0, "rgba(218,238,235,0)");
  streak.addColorStop(0.42, "rgba(218,238,235,0.22)");
  streak.addColorStop(0.56, "rgba(255,252,238,0.16)");
  streak.addColorStop(0.75, "rgba(218,238,235,0)");
  aCtx.fillStyle = streak;
  aCtx.fillRect(0, 0, size, size);

  // Crisp square structural mullion grid (8 vertical x 6 horizontal glass lites per tile)
  aCtx.fillStyle = "#2b302d";
  rCtx.fillStyle = "#7a7a7a";
  bCtx.fillStyle = "#dcdcdc";
  for (let x = 0; x <= size; x += 64) {
    aCtx.fillRect(x - 2, 0, 5, size);
    rCtx.fillRect(x - 2, 0, 5, size);
    bCtx.fillRect(x - 2, 0, 5, size);
  }
  for (let y = 0; y <= size; y += 85) {
    aCtx.fillRect(0, y - 2, size, 5);
    rCtx.fillRect(0, y - 2, size, 5);
    bCtx.fillRect(0, y - 2, size, 5);
  }

  const map = finalizeTexture(aC, true);
  const roughnessMap = finalizeTexture(rC, false);
  const bumpMap = finalizeTexture(bC, false);
  return {
    map,
    roughnessMap,
    bumpMap,
    dispose: () => {
      map.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Authentic South Indian Terracotta Mangalore Clay Roof Tile PBR Texture
 * Verified directly from Himalaya_Students_Mess.jpg (pitched entrance portico roof,
 * wing roof skirts & clerestory monitor roofs).
 */
export function createMangaloreTileTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const size = 256;
  const c = document.createElement("canvas");
  const bC = document.createElement("canvas");
  c.width = bC.width = size;
  c.height = bC.height = size;
  const ctx = c.getContext("2d")!;
  const bCtx = bC.getContext("2d")!;
  const rand = makeSeededRand(74209);

  ctx.fillStyle = "#b84b29";
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "#808080";
  bCtx.fillRect(0, 0, size, size);

  const cols = 16;
  const rows = 10;
  const tw = size / cols;
  const th = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * tw;
      const y = r * th;
      const tone = 0.88 + rand() * 0.24;
      const rr = Math.min(255, Math.round(196 * tone));
      const gg = Math.min(255, Math.round(84 * tone));
      const bb = Math.min(255, Math.round(48 * tone));

      // Curved Mangalore clay tile barrel gradient
      const tg = ctx.createLinearGradient(x, y, x + tw, y);
      tg.addColorStop(0, `rgb(${Math.round(rr * 0.72)},${Math.round(gg * 0.72)},${Math.round(bb * 0.72)})`);
      tg.addColorStop(0.35, `rgb(${Math.min(255, Math.round(rr * 1.12))},${Math.min(255, Math.round(gg * 1.08))},${Math.min(255, Math.round(bb * 1.05))})`);
      tg.addColorStop(0.7, `rgb(${rr},${gg},${bb})`);
      tg.addColorStop(1, `rgb(${Math.round(rr * 0.65)},${Math.round(gg * 0.65)},${Math.round(bb * 0.65)})`);
      ctx.fillStyle = tg;
      ctx.fillRect(x, y, tw, th - 2);

      // Overlapping lower tile lip shadow
      ctx.fillStyle = "rgba(42,16,8,0.45)";
      ctx.fillRect(x, y + th - 2.5, tw, 2.5);

      // Matching corrugated rib bump height
      const bg = bCtx.createLinearGradient(x, y, x + tw, y);
      bg.addColorStop(0, "#353535");
      bg.addColorStop(0.45, "#ececec");
      bg.addColorStop(1, "#303030");
      bCtx.fillStyle = bg;
      bCtx.fillRect(x, y, tw, th - 2);
      bCtx.fillStyle = "#181818";
      bCtx.fillRect(x, y + th - 2, tw, 2);
    }
  }

  const map = finalizeTexture(c, true, true, 8);
  const bumpMap = finalizeTexture(bC, false, true, 4);
  return {
    map,
    bumpMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Custom Verified Signage & Lawn Monument Textures for Himalaya Mess
 * (Portico fascia "HIMALAYA", rooftop crown sign, and iconic cylindrical concrete
 * "PLEASE KEEP OFF THE GRASS" drum on Himalaya Lawns from Himalaya_Students_Mess.jpg).
 */
export function createHimalayaSignTexture(
  variant: "portico" | "rooftop" | "lawn_drum" | "lawn_endcap" | "hall_board",
  customText?: string
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  if (variant === "lawn_endcap") {
    c.width = c.height = 256;
    const ctx = c.getContext("2d")!;
    // Weathered cream-white circular concrete drum end face
    ctx.fillStyle = "#ece7dc";
    ctx.fillRect(0, 0, 256, 256);
    // Iconic red prohibition outer circle
    ctx.strokeStyle = "#b82d24";
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(128, 128, 96, 0, Math.PI * 2);
    ctx.stroke();
    // Black bare footprints silhouettes inside circle (exact detail from Himalaya_Students_Mess.jpg!)
    ctx.fillStyle = "#222426";
    // Left foot
    ctx.beginPath();
    ctx.ellipse(102, 114, 17, 30, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(106, 158, 13, 18, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Right foot
    ctx.beginPath();
    ctx.ellipse(152, 102, 17, 30, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(148, 146, 13, 18, 0.1, 0, Math.PI * 2);
    ctx.fill();
    // Diagonal red prohibition slash
    ctx.strokeStyle = "#b82d24";
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(62, 62);
    ctx.lineTo(194, 194);
    ctx.stroke();
    return finalizeTexture(c, true, false, 8);
  }

  if (variant === "lawn_drum") {
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#e8e3d8";
    ctx.fillRect(0, 0, 512, 256);
    // Red terracotta rim border band at both cylinder ends matching the photo
    ctx.fillStyle = "#b43428";
    ctx.fillRect(0, 0, 512, 16);
    ctx.fillRect(0, 240, 512, 16);
    // Oriented cleanly upright on the front-top curved face (U ≈ 0.86) when cylinder has rotation.z = -PI/2
    for (const uCenter of [0.86, 0.36]) {
      ctx.save();
      ctx.translate(512 * uCenter, 128);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = "#d99b1e";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "900 30px Arial, Helvetica, sans-serif";
      ctx.fillText("PLEASE", 0, -34);
      ctx.fillText("KEEP OFF", 0, 0);
      ctx.fillText("THE GRASS", 0, 34);
      ctx.restore();
    }
    return finalizeTexture(c, true, false, 8);
  }

  if (variant === "rooftop") {
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, 512, 128);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 78px Georgia, serif";
    // Subtle dark metallic backing shadow
    ctx.fillStyle = "rgba(48,22,12,0.55)";
    ctx.fillText("HIMALAYA", 260, 70);
    // Iconic terracotta-red & gold rooftop block lettering above golden pergola!
    ctx.fillStyle = "#c84628";
    ctx.fillText("HIMALAYA", 256, 66);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#f2c85b";
    ctx.strokeText("HIMALAYA", 256, 66);
    return finalizeTexture(c, true, false, 8);
  }

  if (variant === "hall_board") {
    c.width = 384;
    c.height = 96;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#4d271c";
    ctx.fillRect(0, 0, 384, 96);
    ctx.strokeStyle = "#e8c468";
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 372, 84);
    ctx.fillStyle = "#f8eed0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 32px Arial, Helvetica, sans-serif";
    ctx.fillText(customText || "HIMALAYA FOOD COURT", 192, 48);
    return finalizeTexture(c, true, false, 4);
  }

  // "portico" — crisp white lintel fascia with bold gold-terracotta "HIMALAYA" lettering
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#f5f0e2";
  ctx.fillRect(0, 0, 512, 112);
  ctx.fillStyle = "#d9cdb6";
  ctx.fillRect(0, 98, 512, 14);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 58px Georgia, serif";
  ctx.fillStyle = "#b8552a";
  ctx.fillText("HIMALAYA", 256, 54);
  return finalizeTexture(c, true, false, 8);
}
