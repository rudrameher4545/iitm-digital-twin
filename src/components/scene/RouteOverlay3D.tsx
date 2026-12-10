"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import type { ComputedRoute } from "@/lib/geo/types";

interface RouteOverlay3DProps {
  route: ComputedRoute | null;
  activeTurnIndex: number | null;
}

export const RouteOverlay3D: React.FC<RouteOverlay3DProps> = ({
  route,
  activeTurnIndex,
}) => {
  const { tubeGeom, glowTubeGeom } = useMemo(() => {
    if (!route || route.pathPoints.length < 2) {
      return { tubeGeom: null, glowTubeGeom: null };
    }
    const pts = route.pathPoints.map(([x, z]) => new THREE.Vector3(x, 1.35, z));
    const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.08);
    const segs = Math.min(480, Math.max(40, pts.length * 4));
    const main = new THREE.TubeGeometry(curve, segs, 1.15, 8, false);
    const halo = new THREE.TubeGeometry(curve, segs, 2.2, 8, false);
    return { tubeGeom: main, glowTubeGeom: halo };
  }, [route]);

  useEffect(() => {
    return () => {
      tubeGeom?.dispose();
      glowTubeGeom?.dispose();
    };
  }, [tubeGeom, glowTubeGeom]);

  if (!route) return null;

  const startPt = route.pathPoints[0];
  const endPt = route.pathPoints[route.pathPoints.length - 1];

  return (
    <group name="route-overlay-3d">
      {glowTubeGeom && (
        <mesh geometry={glowTubeGeom}>
          <meshBasicMaterial
            color="#d4a03a"
            transparent
            opacity={0.28}
            depthWrite={false}
          />
        </mesh>
      )}
      {tubeGeom && (
        <mesh geometry={tubeGeom}>
          <meshStandardMaterial
            color="#9e261e"
            emissive="#781f19"
            emissiveIntensity={0.5}
            roughness={0.35}
          />
        </mesh>
      )}

      {/* Origin pin */}
      {startPt && (
        <group position={[startPt[0], 0, startPt[1]]}>
          <mesh position={[0, 4.5, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 9, 10]} />
            <meshStandardMaterial color="#1f7a55" />
          </mesh>
          <mesh position={[0, 9.6, 0]}>
            <sphereGeometry args={[1.45, 16, 12]} />
            <meshStandardMaterial
              color="#229968"
              emissive="#145c3f"
              emissiveIntensity={0.45}
            />
          </mesh>
          <Html position={[0, 12.5, 0]} center zIndexRange={[22, 0]}>
            <div className="pointer-events-none whitespace-nowrap rounded-full border border-emerald-200/60 bg-emerald-800/95 px-2.5 py-0.5 text-[10.5px] font-semibold text-white shadow-md">
              Start: {route.from.name}
            </div>
          </Html>
        </group>
      )}

      {/* Destination pin */}
      {endPt && (
        <group position={[endPt[0], 0, endPt[1]]}>
          <mesh position={[0, 4.5, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 9, 10]} />
            <meshStandardMaterial color="#781f19" />
          </mesh>
          <mesh position={[0, 9.6, 0]}>
            <sphereGeometry args={[1.5, 16, 12]} />
            <meshStandardMaterial
              color="#9e261e"
              emissive="#781f19"
              emissiveIntensity={0.5}
            />
          </mesh>
          <Html position={[0, 12.5, 0]} center zIndexRange={[22, 0]}>
            <div className="pointer-events-none whitespace-nowrap rounded-full border border-amber-200/60 bg-[#781f19]/95 px-2.5 py-0.5 text-[10.5px] font-semibold text-white shadow-md">
              End: {route.to.name}
            </div>
          </Html>
        </group>
      )}

      {/* Turning point markers along mapped path */}
      {route.turns.slice(1, -1).map((t) => {
        const isActive = activeTurnIndex === t.index;
        return (
          <group key={t.index} position={[t.localX, 2.2, t.localZ]}>
            <mesh>
              <sphereGeometry args={[isActive ? 3.2 : 2.0, 12, 10]} />
              <meshStandardMaterial
                color={isActive ? "#f5c249" : "#d9a23b"}
                emissive={isActive ? "#c28717" : "#805712"}
                emissiveIntensity={isActive ? 0.7 : 0.35}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
