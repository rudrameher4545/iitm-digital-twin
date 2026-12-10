"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { wgs84ToLocal } from "@/lib/geo/projection";
import {
  buildFlatPolygonGeometry,
  geoPolygonToLocalRings,
  mergeGeometriesFast,
} from "@/lib/three/geometryBuilders";
import { computeFootprintOBB } from "@/lib/three/heroLandmarks";
import { createMowedTurfTexture } from "@/lib/three/pbrTextures";
import type { LightingPreset, VegetationFeature, WaterFeature } from "@/lib/geo/types";

interface WaterAndGroundsProps {
  waterFeatures: WaterFeature[];
  vegetationFeatures: VegetationFeature[];
  showWater: boolean;
  showVegetation: boolean;
  basemapActive: boolean;
  lightingPreset: LightingPreset;
}

const WATER_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 p1 = vWorldPos.xz * 0.085 + vec2(uTime * 0.14, uTime * 0.09);
    vec2 p2 = vWorldPos.xz * 0.21 + vec2(-uTime * 0.11, uTime * 0.16);
    float w1 = noise(p1);
    float w2 = noise(p2);
    float w3 = noise(vWorldPos.xz * 0.025 + vec2(uTime * 0.03, -uTime * 0.02));

    // Perturbed wave normal
    float nx = (w1 - 0.5) * 0.16 + (w2 - 0.5) * 0.1;
    float nz = (w2 - 0.5) * 0.16 - (w1 - 0.5) * 0.08;
    vec3 N = normalize(vec3(nx, 1.0, nz));

    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    // Physically-based Schlick Fresnel (grazing angles reflect coastal sky)
    float NdotV = max(dot(N, V), 0.0);
    float fresnel = 0.04 + 0.82 * pow(1.0 - NdotV, 3.6);

    // Tropical Chennai lake color variation (deep emerald-teal -> sunlit shallow patches)
    vec3 waterBody = mix(uDeepColor, uShallowColor, w3 * 0.72 + w1 * 0.28);

    // Sky reflection + sparkling golden solar specular sun-glint
    vec3 R = reflect(-L, N);
    float spec = pow(max(dot(V, R), 0.0), 140.0) * 1.15;
    float broadSpec = pow(max(dot(V, R), 0.0), 22.0) * 0.16;

    vec3 col = mix(waterBody, uSkyColor, fresnel * 0.85);
    col += uSunColor * (spec + broadSpec);

    gl_FragColor = vec4(col, 0.96);
  }
`;

export const WaterAndGrounds: React.FC<WaterAndGroundsProps> = ({
  waterFeatures,
  vegetationFeatures,
  showWater,
  showVegetation,
  basemapActive,
  lightingPreset,
}) => {
  const mowedTurfTex = useMemo(() => createMowedTurfTexture(), []);
  const waterMatRef = useRef<THREE.ShaderMaterial>(null);

  const waterUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(1050, 1450, 820).normalize() },
      uSunColor: { value: new THREE.Color("#fff1d0") },
      uSkyColor: { value: new THREE.Color("#b4d5e8") },
      uDeepColor: { value: new THREE.Color("#144957") },
      uShallowColor: { value: new THREE.Color("#256b73") },
    }),
    []
  );

  // Sync water reflection tint with active Time-of-Day lighting preset
  useEffect(() => {
    if (!waterMatRef.current) return;
    const u = waterMatRef.current.uniforms;
    if (lightingPreset === "evening") {
      u.uSunDir.value.set(-1400, 420, 680).normalize();
      u.uSunColor.value.set("#ffbe6b");
      u.uSkyColor.value.set("#e2b38c");
      u.uDeepColor.value.set("#1b3f4f");
      u.uShallowColor.value.set("#2f6368");
    } else if (lightingPreset === "night") {
      u.uSunDir.value.set(-1450, 2150, -2400).normalize();
      u.uSunColor.value.set("#b4d0f5");
      u.uSkyColor.value.set("#14223d");
      u.uDeepColor.value.set("#081524");
      u.uShallowColor.value.set("#12263c");
    } else {
      u.uSunDir.value.set(1050, 1450, 820).normalize();
      u.uSunColor.value.set("#fff2d4");
      u.uSkyColor.value.set("#b4d5e8");
      u.uDeepColor.value.set("#144957");
      u.uShallowColor.value.set("#256b73");
    }
  }, [lightingPreset]);

  useEffect(() => {
    return () => {
      mowedTurfTex.dispose();
    };
  }, [mowedTurfTex]);

  useFrame((_state, delta) => {
    if (showWater && waterMatRef.current) {
      waterMatRef.current.uniforms.uTime.value += delta;
    }
  });

  const { waterPolysGeom, waterwayLines } = useMemo(() => {
    const polyGeoms: THREE.BufferGeometry[] = [];
    const lines: THREE.Line[] = [];
    const lineMat = new THREE.LineBasicMaterial({ color: "#2b6f82" });

    for (const w of waterFeatures) {
      if (w.geometry.type === "Polygon") {
        const rings = geoPolygonToLocalRings(w.geometry.coordinates);
        const g = buildFlatPolygonGeometry(rings, 0.34);
        if (g) polyGeoms.push(g);
      } else if (w.geometry.type === "LineString") {
        const pts = w.geometry.coordinates.map(([lon, lat]) => {
          const p = wgs84ToLocal(lon, lat);
          return new THREE.Vector3(p.x, 0.3, p.z);
        });
        if (pts.length >= 2) {
          lines.push(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
        }
      }
    }

    return {
      waterPolysGeom: mergeGeometriesFast(polyGeoms),
      waterwayLines: lines,
    };
  }, [waterFeatures]);

  const {
    woodlandFloorGeom,
    wetlandFloorGeom,
    sportsTurfGeom,
    sportsCourtGeom,
    trackGeom,
    lawnGeom,
    cricketPitchTransform,
  } = useMemo(() => {
    const woodG: THREE.BufferGeometry[] = [];
    const wetG: THREE.BufferGeometry[] = [];
    const turfG: THREE.BufferGeometry[] = [];
    const courtG: THREE.BufferGeometry[] = [];
    const trackG: THREE.BufferGeometry[] = [];
    const lawnG: THREE.BufferGeometry[] = [];
    let cricketPitch: { cx: number; cz: number; angle: number } | null = null;

    for (const v of vegetationFeatures) {
      const rings = geoPolygonToLocalRings(v.geometry.coordinates);
      const vt = v.properties.vegetation_type;
      if (vt === "woodland" || vt === "orchard_neem" || vt === "orchard_coconut") {
        const g = buildFlatPolygonGeometry(rings, 0.11);
        if (g) woodG.push(g);
      } else if (vt === "wetland") {
        const g = buildFlatPolygonGeometry(rings, 0.14);
        if (g) wetG.push(g);
      } else if (vt === "sports_turf") {
        const g = buildFlatPolygonGeometry(rings, 0.21);
        if (g) turfG.push(g);
        if (v.properties.sport === "cricket") {
          const obb = computeFootprintOBB(rings[0]);
          cricketPitch = { cx: obb.cx, cz: obb.cz, angle: obb.angle };
        }
      } else if (vt === "athletics_track") {
        const g = buildFlatPolygonGeometry(rings, 0.27);
        if (g) trackG.push(g);
      } else if (vt === "sports_court") {
        const g = buildFlatPolygonGeometry(rings, 0.28);
        if (g) courtG.push(g);
      } else if (vt === "lawn") {
        const g = buildFlatPolygonGeometry(rings, 0.19);
        if (g) lawnG.push(g);
      }
    }

    return {
      woodlandFloorGeom: mergeGeometriesFast(woodG),
      wetlandFloorGeom: mergeGeometriesFast(wetG),
      sportsTurfGeom: mergeGeometriesFast(turfG),
      sportsCourtGeom: mergeGeometriesFast(courtG),
      trackGeom: mergeGeometriesFast(trackG),
      lawnGeom: mergeGeometriesFast(lawnG),
      cricketPitchTransform: cricketPitch,
    };
  }, [vegetationFeatures]);

  useEffect(() => {
    return () => {
      waterPolysGeom?.dispose();
      waterwayLines.forEach((l) => {
        l.geometry.dispose();
        (l.material as THREE.Material).dispose();
      });
      woodlandFloorGeom?.dispose();
      wetlandFloorGeom?.dispose();
      sportsTurfGeom?.dispose();
      sportsCourtGeom?.dispose();
      trackGeom?.dispose();
      lawnGeom?.dispose();
    };
  }, [
    waterPolysGeom,
    waterwayLines,
    woodlandFloorGeom,
    wetlandFloorGeom,
    sportsTurfGeom,
    sportsCourtGeom,
    trackGeom,
    lawnGeom,
  ]);

  return (
    <group name="water-and-grounds">
      {showVegetation && woodlandFloorGeom && (
        <mesh geometry={woodlandFloorGeom} receiveShadow>
          <meshStandardMaterial
            color="#5c7b48"
            roughness={0.96}
            transparent={basemapActive}
            opacity={basemapActive ? 0.18 : 1.0}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}
      {showVegetation && wetlandFloorGeom && (
        <mesh geometry={wetlandFloorGeom} receiveShadow>
          <meshStandardMaterial
            color="#4d6d4b"
            roughness={0.92}
            transparent={basemapActive}
            opacity={basemapActive ? 0.18 : 1.0}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}

      {sportsTurfGeom && (
        <mesh geometry={sportsTurfGeom} receiveShadow>
          <meshStandardMaterial
            map={mowedTurfTex}
            color="#c8dfba"
            roughness={0.92}
            transparent={basemapActive}
            opacity={basemapActive ? 0.32 : 1.0}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
      )}
      {lawnGeom && (
        <mesh geometry={lawnGeom} receiveShadow>
          <meshStandardMaterial
            color="#6ca04d"
            roughness={0.92}
            transparent={basemapActive}
            opacity={basemapActive ? 0.32 : 1.0}
            polygonOffset
            polygonOffsetFactor={-2}
          />
        </mesh>
      )}
      {cricketPitchTransform && !basemapActive && (
        <group
          position={[cricketPitchTransform.cx, 0.26, cricketPitchTransform.cz]}
          rotation={[0, -cricketPitchTransform.angle, 0]}
        >
          <mesh receiveShadow>
            <boxGeometry args={[22, 0.04, 3.4]} />
            <meshStandardMaterial color="#ceb88c" roughness={0.92} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
            <ringGeometry args={[27.2, 27.6, 56]} />
            <meshBasicMaterial color="#eef2e6" transparent opacity={0.78} />
          </mesh>
        </group>
      )}

      {trackGeom && (
        <mesh geometry={trackGeom} receiveShadow>
          <meshStandardMaterial
            color="#b04e36"
            roughness={0.84}
            polygonOffset
            polygonOffsetFactor={-3}
          />
        </mesh>
      )}

      {sportsCourtGeom && (
        <mesh geometry={sportsCourtGeom} receiveShadow>
          <meshStandardMaterial
            color="#47786e"
            roughness={0.8}
            polygonOffset
            polygonOffsetFactor={-3}
          />
        </mesh>
      )}

      {/* Custom GLSL Physically-Based Fresnel & Shimmering Wave Water Shader */}
      {showWater && waterPolysGeom && (
        <mesh geometry={waterPolysGeom}>
          <shaderMaterial
            ref={waterMatRef}
            vertexShader={WATER_VERTEX_SHADER}
            fragmentShader={WATER_FRAGMENT_SHADER}
            uniforms={waterUniforms}
            transparent
            polygonOffset
            polygonOffsetFactor={-4}
          />
        </mesh>
      )}
      {showWater &&
        waterwayLines.map((lineObj, idx) => (
          <primitive key={idx} object={lineObj} />
        ))}
    </group>
  );
};
