/**
 * 26-Second Automated 3D Cinematic Drone Flythrough Engine for IIT Madras Digital Twin
 *
 * Uses smooth centripetal CatmullRomCurve3 splines anchored strictly on verified
 * EPSG:32644 local metric coordinates of real IIT Madras landmarks:
 *   01. Main Gate & Sardar Patel Avenue (0–4.5s)
 *   02. Gajendra Circle Monument (4.5–9.5s)
 *   03. Administrative Block & Central Library (9.5–14.0s)
 *   04. Himalaya Mess & Himalaya Lawns (14.0–18.5s)
 *   05. Hostel Zone — Godavari & Mandakini (18.5–22.5s)
 *   06. Grand 608.7-Acre Campus Panorama (22.5–26.0s)
 */

import * as THREE from "three";

export const CINEMATIC_DURATION_SEC = 26;

export interface CinematicChapter {
  startSec: number;
  endSec: number;
  title: string;
  subtitle: string;
}

export const CINEMATIC_CHAPTERS: CinematicChapter[] = [
  {
    startSec: 0,
    endSec: 4.5,
    title: "01 · Main Gate",
    subtitle: "Sardar Patel Road & Bonn Avenue Entrance",
  },
  {
    startSec: 4.5,
    endSec: 9.5,
    title: "02 · Gajendra Circle",
    subtitle: "Twin Elephants, Lotus Fountain & Royal Palms",
  },
  {
    startSec: 9.5,
    endSec: 14.0,
    title: "03 · Academic Core",
    subtitle: "Administrative Block & Central Library",
  },
  {
    startSec: 14.0,
    endSec: 18.5,
    title: "04 · Himalaya Mess",
    subtitle: "Mega Mess II, Golden Pergola & Himalaya Lawns",
  },
  {
    startSec: 18.5,
    endSec: 22.5,
    title: "05 · Hostel Zone",
    subtitle: "Godavari Courtyard & Mandakini Tower",
  },
  {
    startSec: 22.5,
    endSec: 26.0,
    title: "06 · IIT Madras Panorama",
    subtitle: "608.7 Acres · Chennai Urban Forest Campus",
  },
];

interface Keyframe {
  pos: [number, number, number];
  target: [number, number, number];
}

// 13 carefully paced keyframes for silky-smooth zero-jerk drone motion across all 6 chapters
const TOUR_KEYFRAMES: Keyframe[] = [
  // 01. Main Gate low sweeping approach
  { pos: [731, 20, -1594], target: [731, 4, -1536] },
  { pos: [702, 34, -1512], target: [731, 5, -1538] },
  // Glide along Bonn Avenue toward Gajendra Circle
  { pos: [160, 145, -720], target: [-237, 8, 105] },
  // 02. Gajendra Circle low orbit
  { pos: [-194, 26, 48], target: [-237, 4, 105] },
  { pos: [-210, 22, 154], target: [-237, 4, 105] },
  // 03. Academic Core — Admin Block & Central Library crane
  { pos: [-252, 66, 292], target: [-260, 14, 178] },
  { pos: [-125, 52, 415], target: [-180, 12, 230] },
  // 04. Himalaya Mess & Himalaya Lawns hero low sweep
  { pos: [-14, 20, 654], target: [19, 8, 596] },
  { pos: [48, 24, 652], target: [19, 8, 596] },
  // 05. Hostel Zone — Godavari Courtyard & Mandakini Tower
  { pos: [145, 58, 646], target: [133, 8, 724] },
  { pos: [452, 48, 730], target: [467, 18, 636] },
  // 06. Rising Grand Campus Overview Pullback
  { pos: [160, 560, 1180], target: [-60, 0, 120] },
  { pos: [-260, 1420, 1620], target: [-110, 0, -50] },
];

export interface CinematicTourCurves {
  posCurve: THREE.CatmullRomCurve3;
  targetCurve: THREE.CatmullRomCurve3;
}

export function createCinematicTourCurves(): CinematicTourCurves {
  const posPts = TOUR_KEYFRAMES.map((k) => new THREE.Vector3(...k.pos));
  const tgtPts = TOUR_KEYFRAMES.map((k) => new THREE.Vector3(...k.target));
  return {
    posCurve: new THREE.CatmullRomCurve3(posPts, false, "centripetal", 0.5),
    targetCurve: new THREE.CatmullRomCurve3(tgtPts, false, "centripetal", 0.5),
  };
}

export function getChapterForTime(elapsedSec: number): CinematicChapter {
  const t = Math.max(0, Math.min(CINEMATIC_DURATION_SEC, elapsedSec));
  for (const ch of CINEMATIC_CHAPTERS) {
    if (t <= ch.endSec) return ch;
  }
  return CINEMATIC_CHAPTERS[CINEMATIC_CHAPTERS.length - 1];
}
