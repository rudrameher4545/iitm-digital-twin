"use client";

import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { wgs84ToLocal } from "@/lib/geo/projection";
import {
  buildFlatPolygonGeometry,
  buildSurroundingsGeometry,
  geoPolygonToLocalRings,
} from "@/lib/three/geometryBuilders";
import { createNaturalGroundTexture } from "@/lib/three/pbrTextures";
import type {
  BasemapMode,
  BoundaryFeature,
  LayerVisibility,
  SurroundingsFeature,
} from "@/lib/geo/types";

interface GroundAndContextProps {
  boundaryFeatures: BoundaryFeature[];
  surroundingsFeatures: SurroundingsFeature[];
  layers: LayerVisibility;
  onGroundHover: (x: number, z: number) => void;
  onGroundClick: (x: number, z: number) => void;
}

/** Web Mercator tile index helpers for exact georeferenced tile stitching. */
function lonLatToTile(lon: number, lat: number, z: number) {
  const n = Math.pow(2, z);
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return { x, y };
}

function tileToLonLat(x: number, y: number, z: number) {
  const n = Math.pow(2, z);
  const lon = (x / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  const lat = (latRad * 180) / Math.PI;
  return { lon, lat };
}

const ZONE_STYLES: Record<string, { fill: string; line: string }> = {
  academic_zone: { fill: "#2e5e8a", line: "#1f476b" },
  hostel_zone: { fill: "#9e4933", line: "#783120" },
  residential_zone: { fill: "#4b7b55", line: "#31583a" },
};

export const GroundAndContext: React.FC<GroundAndContextProps> = ({
  boundaryFeatures,
  surroundingsFeatures,
  layers,
  onGroundHover,
  onGroundClick,
}) => {
  const campusBoundary = useMemo(
    () => boundaryFeatures.find((f) => f.properties.feature_type === "campus_boundary"),
    [boundaryFeatures]
  );

  const zoneFeatures = useMemo(
    () => boundaryFeatures.filter((f) => f.properties.feature_type === "functional_zone"),
    [boundaryFeatures]
  );

  const groundTex = useMemo(() => createNaturalGroundTexture(), []);

  useEffect(() => {
    return () => {
      groundTex.dispose();
    };
  }, [groundTex]);

  const { campusGroundGeom, boundaryLineGeom, boundaryWallGeom } = useMemo(() => {
    if (!campusBoundary) {
      return { campusGroundGeom: null, boundaryLineGeom: null, boundaryWallGeom: null };
    }
    const rings = geoPolygonToLocalRings(campusBoundary.geometry.coordinates);
    const ground = buildFlatPolygonGeometry(rings, 0.02);

    // Crisp perimeter line & realistic campus compound wall with clean openings at real campus gates!
    const ring = rings[0];
    const linePts: THREE.Vector3[] = ring.map(([x, z]) => new THREE.Vector3(x, 0.35, z));
    const lineG = new THREE.BufferGeometry().setFromPoints(linePts);

    // Verified gate road openings in local metric coordinates (Main, Velachery, Taramani, Kanagam, RP Gates)
    const gateOpenings: { x: number; z: number; r: number }[] = [
      { x: 731.0, z: -1538.0, r: 28 }, // Main Gate (In + Out lanes + median)
      { x: -1358.0, z: 444.1, r: 24 }, // Velachery Gate
      { x: 319.5, z: 900.3, r: 18 }, // Taramani Gate
      { x: 530.0, z: 651.0, r: 14 }, // Kanagam Gate
      { x: 627.0, z: 258.0, r: 16 }, // Research Park Gate
    ];

    const nearGate = (px: number, pz: number) =>
      gateOpenings.some((g) => (px - g.x) ** 2 + (pz - g.z) ** 2 < g.r * g.r);

    const wallPos: number[] = [];
    const wallNorm: number[] = [];
    const wh = 2.4;
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i];
      const b = ring[i + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.2) continue;
      // Subdivide long segments near gates so wall opens sharply right at gate pillars
      const subCount = Math.max(1, Math.ceil(len / 8));
      const nx = dz / len;
      const nz = -dx / len;
      for (let s = 0; s < subCount; s++) {
        const t0 = s / subCount;
        const t1 = (s + 1) / subCount;
        const mx = a[0] + dx * ((t0 + t1) * 0.5);
        const mz = a[1] + dz * ((t0 + t1) * 0.5);
        if (nearGate(mx, mz)) continue;
        const x0 = a[0] + dx * t0, z0 = a[1] + dz * t0;
        const x1 = a[0] + dx * t1, z1 = a[1] + dz * t1;
        wallPos.push(
          x0, 0, z0,
          x0, wh, z0,
          x1, 0, z1,
          x1, 0, z1,
          x0, wh, z0,
          x1, wh, z1
        );
        for (let k = 0; k < 6; k++) wallNorm.push(nx, 0, nz);
      }
    }
    const wallG = new THREE.BufferGeometry();
    wallG.setAttribute("position", new THREE.Float32BufferAttribute(wallPos, 3));
    wallG.setAttribute("normal", new THREE.Float32BufferAttribute(wallNorm, 3));

    return { campusGroundGeom: ground, boundaryLineGeom: lineG, boundaryWallGeom: wallG };
  }, [campusBoundary]);

  const surroundingsGeom = useMemo(
    () => buildSurroundingsGeometry(surroundingsFeatures),
    [surroundingsFeatures]
  );

  const zoneGeoms = useMemo(() => {
    return zoneFeatures.map((zf) => {
      const rings = geoPolygonToLocalRings(zf.geometry.coordinates);
      const poly = buildFlatPolygonGeometry(rings, 0.24);
      const outline = new THREE.BufferGeometry().setFromPoints(
        rings[0].map(([x, z]) => new THREE.Vector3(x, 0.42, z))
      );
      return {
        key: zf.properties.zone_key || zf.id,
        name: zf.properties.name,
        poly,
        outline,
      };
    });
  }, [zoneFeatures]);

  useEffect(() => {
    return () => {
      campusGroundGeom?.dispose();
      boundaryLineGeom?.dispose();
      boundaryWallGeom?.dispose();
      surroundingsGeom.dispose();
      zoneGeoms.forEach((z) => {
        z.poly?.dispose();
        z.outline.dispose();
      });
    };
  }, [campusGroundGeom, boundaryLineGeom, boundaryWallGeom, surroundingsGeom, zoneGeoms]);

  // Georeferenced licensed tile basemap overlay (CARTO Voyager OSM / Copernicus EOX Sentinel-2 Cloudless)
  const [basemapData, setBasemapData] = useState<{
    texture: THREE.CanvasTexture;
    cx: number;
    cz: number;
    width: number;
    depth: number;
  } | null>(null);

  useEffect(() => {
    if (layers.basemap === "none") {
      setBasemapData((prev) => {
        prev?.texture.dispose();
        return null;
      });
      return;
    }

    let cancelled = false;
    const mode: BasemapMode = layers.basemap;
    // Exact campus bbox + slight margin
    const minLon = 80.220, maxLon = 80.246, minLat = 12.980, maxLat = 13.009;
    const zoom = mode === "sentinel2" ? 14 : 15;

    const tl = lonLatToTile(minLon, maxLat, zoom);
    const br = lonLatToTile(maxLon, minLat, zoom);
    const cols = br.x - tl.x + 1;
    const rows = br.y - tl.y + 1;

    const tileSize = 256;
    const canvas = document.createElement("canvas");
    canvas.width = cols * tileSize;
    canvas.height = rows * tileSize;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#d5d3cc";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const nw = tileToLonLat(tl.x, tl.y, zoom);
    const se = tileToLonLat(br.x + 1, br.y + 1, zoom);
    const pNW = wgs84ToLocal(nw.lon, nw.lat);
    const pSE = wgs84ToLocal(se.lon, se.lat);

    const loads: Promise<void>[] = [];
    for (let dy = 0; dy < rows; dy++) {
      for (let dx = 0; dx < cols; dx++) {
        const tx = tl.x + dx;
        const ty = tl.y + dy;
        const url = `/api/tiles/${mode}/${zoom}/${tx}/${ty}`;

        loads.push(
          new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => {
              if (!cancelled) ctx.drawImage(img, dx * tileSize, dy * tileSize, tileSize, tileSize);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = url;
          })
        );
      }
    }

    Promise.all(loads).then(() => {
      if (cancelled) return;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      setBasemapData((prev) => {
        prev?.texture.dispose();
        return {
          texture: tex,
          cx: (pNW.x + pSE.x) * 0.5,
          cz: (pNW.z + pSE.z) * 0.5,
          width: Math.abs(pSE.x - pNW.x),
          depth: Math.abs(pSE.z - pNW.z),
        };
      });
    });

    return () => {
      cancelled = true;
    };
  }, [layers.basemap]);

  const isZoneVisible = (key: string) => {
    if (key === "academic_zone") return layers.academicZone;
    if (key === "hostel_zone") return layers.hostelZone;
    if (key === "residential_zone") return layers.residentialZone;
    return false;
  };

  return (
    <group name="ground-and-context">
      {/* Extended surrounding Chennai ground plane (handles pointer ground raycast for live lat/lon) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.22, 0]}
        receiveShadow
        onPointerMove={(e) => {
          onGroundHover(e.point.x, e.point.z);
        }}
        onClick={(e) => {
          if (e.delta <= 4) {
            onGroundClick(e.point.x, e.point.z);
          }
        }}
      >
        <planeGeometry args={[14000, 14000]} />
        <meshStandardMaterial color="#d8d3c9" roughness={0.96} metalness={0.0} />
      </mesh>

      {/* Authentic 608.67-acre IIT Madras Campus Boundary Ground Surface */}
      {campusGroundGeom && layers.basemap === "none" && (
        <mesh geometry={campusGroundGeom} receiveShadow>
          <meshStandardMaterial
            map={groundTex}
            color="#d8e0c8"
            roughness={0.95}
            metalness={0.0}
          />
        </mesh>
      )}

      {/* Optional Georeferenced Licensed Reference Map / Copernicus Sentinel-2 Layer */}
      {basemapData && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[basemapData.cx, 0.06, basemapData.cz]}
          receiveShadow
        >
          <planeGeometry args={[basemapData.width, basemapData.depth]} />
          <meshStandardMaterial
            map={basemapData.texture}
            roughness={0.92}
            metalness={0.0}
          />
        </mesh>
      )}

      {/* Campus Perimeter Compound Wall (OSM way/24730814 barrier=wall) */}
      {boundaryWallGeom && (
        <mesh geometry={boundaryWallGeom}>
          <meshStandardMaterial
            color="#9e9588"
            roughness={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Subtle Crisp IITM Burgundy Campus Boundary Accent Line */}
      {boundaryLineGeom && (
        <lineLoop geometry={boundaryLineGeom}>
          <lineBasicMaterial color="#781f19" transparent opacity={0.72} />
        </lineLoop>
      )}

      {/* Toggleable Functional Zone Overlays */}
      {zoneGeoms.map((z) => {
        if (!isZoneVisible(z.key) || !z.poly) return null;
        const st = ZONE_STYLES[z.key] || { fill: "#5a6875", line: "#333" };
        return (
          <group key={z.key}>
            <mesh geometry={z.poly}>
              <meshBasicMaterial
                color={st.fill}
                transparent
                opacity={0.18}
                depthWrite={false}
              />
            </mesh>
            <lineLoop geometry={z.outline}>
              <lineBasicMaterial color={st.line} transparent opacity={0.8} />
            </lineLoop>
          </group>
        );
      })}

      {/* Toggleable Surrounding Chennai Context Massing */}
      {layers.surroundings && (
        <mesh geometry={surroundingsGeom} receiveShadow>
          <meshStandardMaterial
            color="#d1cdc5"
            roughness={0.9}
            metalness={0.0}
            transparent
            opacity={0.78}
          />
        </mesh>
      )}
    </group>
  );
};
