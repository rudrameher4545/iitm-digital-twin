"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildBatchedRoads, mergeGeometriesFast } from "@/lib/three/geometryBuilders";
import { createAsphaltTexture } from "@/lib/three/pbrTextures";
import type { LightingPreset, RoadFeature, WeatherMode } from "@/lib/geo/types";

interface RoadsLayerProps {
  roads: RoadFeature[];
  visible: boolean;
  showSurroundings: boolean;
  lighting: LightingPreset;
  weather: WeatherMode;
}

export const RoadsLayer: React.FC<RoadsLayerProps> = ({
  roads,
  visible,
  showSurroundings,
  lighting,
  weather,
}) => {
  const batched = useMemo(() => buildBatchedRoads(roads), [roads]);
  const asphaltTex = useMemo(() => createAsphaltTexture(), []);
  const poleRef = useRef<THREE.InstancedMesh>(null);
  const bulbRef = useRef<THREE.InstancedMesh>(null);

  const poleGeom = useMemo(() => {
    const post = new THREE.CylinderGeometry(0.08, 0.13, 6.8, 6);
    post.translate(0, 3.4, 0);
    const arm = new THREE.BoxGeometry(0.1, 0.1, 1.35);
    arm.translate(0, 6.72, 0.62);
    const head = new THREE.BoxGeometry(0.28, 0.14, 0.56);
    head.translate(0, 6.66, 1.25);
    return mergeGeometriesFast([post, arm, head])!;
  }, []);

  const bulbGeom = useMemo(() => {
    const g = new THREE.SphereGeometry(0.32, 8, 6);
    g.translate(0, 6.52, 1.25);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      batched.campusRoads.dispose();
      batched.roadCurbs.dispose();
      batched.footpaths.dispose();
      batched.surroundingRoads.dispose();
      batched.centerlines.dispose();
      asphaltTex.dispose();
      poleGeom.dispose();
      bulbGeom.dispose();
    };
  }, [batched, asphaltTex, poleGeom, bulbGeom]);

  const lightsOn = lighting === "night" || lighting === "evening";

  useEffect(() => {
    if (!visible || !poleRef.current) return;
    const dummy = new THREE.Object3D();
    batched.streetLights.forEach((sl, i) => {
      dummy.position.set(sl.x, 0.42, sl.z);
      dummy.rotation.set(0, sl.rotY, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      poleRef.current!.setMatrixAt(i, dummy.matrix);
      if (bulbRef.current) {
        bulbRef.current.setMatrixAt(i, dummy.matrix);
      }
    });
    poleRef.current.instanceMatrix.needsUpdate = true;
    if (bulbRef.current) {
      bulbRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [batched.streetLights, visible, lightsOn]);

  if (!visible) return null;

  const isWet = weather === "rain" || weather === "hailstorm";
  const isSnowy = weather === "snow";
  const roadRoughness = isWet ? 0.26 : isSnowy ? 0.88 : 0.85;
  const roadMetalness = isWet ? 0.28 : 0.05;
  const roadTint = isSnowy ? "#dce8f2" : isWet ? "#9ea6b0" : "#ffffff";

  return (
    <group name="roads-layer">
      {/* Concrete Roadside Curbs & Shoulders along Major Avenues */}
      <mesh geometry={batched.roadCurbs} receiveShadow>
        <meshStandardMaterial
          vertexColors
          roughness={0.9}
          polygonOffset
          polygonOffsetFactor={-3}
        />
      </mesh>

      {/* Mapped Campus Avenues, Roundabouts & Service Roads with tire wear & aggregate grain */}
      <mesh geometry={batched.campusRoads} receiveShadow>
        <meshStandardMaterial
          vertexColors
          color={roadTint}
          map={asphaltTex}
          roughness={roadRoughness}
          metalness={roadMetalness}
          polygonOffset
          polygonOffsetFactor={-4}
        />
      </mesh>

      {/* Mapped Pedestrian Footpaths & Walkways */}
      <mesh geometry={batched.footpaths} receiveShadow>
        <meshStandardMaterial
          vertexColors
          map={asphaltTex}
          roughness={0.92}
          metalness={0.0}
          polygonOffset
          polygonOffsetFactor={-3}
        />
      </mesh>

      {/* Major Avenue Dashed Centerlines */}
      <mesh geometry={batched.centerlines}>
        <meshBasicMaterial
          vertexColors
          transparent
          opacity={0.78}
          polygonOffset
          polygonOffsetFactor={-5}
        />
      </mesh>

      {/* Instanced Streetlight Poles along Bonn, Delhi, Alumni & Hostel Avenues (1 draw call!) */}
      {batched.streetLights.length > 0 && (
        <>
          <instancedMesh
            ref={poleRef}
            args={[poleGeom, undefined, batched.streetLights.length]}
            castShadow
            frustumCulled={false}
          >
            <meshStandardMaterial color="#585f66" roughness={0.55} metalness={0.45} />
          </instancedMesh>
          {lightsOn && (
            <instancedMesh
              ref={bulbRef}
              args={[bulbGeom, undefined, batched.streetLights.length]}
              frustumCulled={false}
            >
              <meshStandardMaterial
                color="#fff3cc"
                emissive="#ffca66"
                emissiveIntensity={lighting === "night" ? 2.4 : 1.15}
                toneMapped={false}
              />
            </instancedMesh>
          )}
        </>
      )}

      {/* Surrounding Arterial Roads */}
      {showSurroundings && (
        <mesh geometry={batched.surroundingRoads} receiveShadow>
          <meshStandardMaterial
            vertexColors
            map={asphaltTex}
            roughness={0.9}
            transparent
            opacity={0.82}
          />
        </mesh>
      )}
    </group>
  );
};
