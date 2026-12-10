"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { CameraMode, CameraTargetRequest } from "@/lib/geo/types";

interface CameraControllerProps {
  cameraRequest: CameraTargetRequest | null;
  cameraMode: CameraMode;
  onTelemetry: (data: { azimuthDeg: number; metersPer100Px: number; altitudeM: number }) => void;
}

// Initial framing: shows the complete 608.67-acre IIT Madras boundary cleanly from South-Southwest aerial perspective (North up!)
export const OVERVIEW_POSITION: [number, number, number] = [-260, 1480, 1650];
export const OVERVIEW_TARGET: [number, number, number] = [-110, 0, -50];
const INTRO_START_POSITION: [number, number, number] = [-520, 2150, 2280];

export const CameraController: React.FC<CameraControllerProps> = ({
  cameraRequest,
  cameraMode,
  onTelemetry,
}) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();

  const animRef = useRef<{
    active: boolean;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startTarget: THREE.Vector3;
    endTarget: THREE.Vector3;
    progress: number;
    duration: number;
  }>({
    active: false,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
    progress: 0,
    duration: 1.25,
  });

  const lastTelemetryRef = useRef(0);
  const hasPlayedIntroRef = useRef(false);

  // Smooth cinematic opening glide framing complete IIT Madras campus boundary
  useEffect(() => {
    if (hasPlayedIntroRef.current) return;
    hasPlayedIntroRef.current = true;

    camera.position.set(...INTRO_START_POSITION);
    if (controlsRef.current) {
      controlsRef.current.target.set(...OVERVIEW_TARGET);
      controlsRef.current.update();
    }

    animRef.current = {
      active: true,
      startPos: new THREE.Vector3(...INTRO_START_POSITION),
      endPos: new THREE.Vector3(...OVERVIEW_POSITION),
      startTarget: new THREE.Vector3(...OVERVIEW_TARGET),
      endTarget: new THREE.Vector3(...OVERVIEW_TARGET),
      progress: 0,
      duration: 1.45,
    };
  }, [camera]);

  // Trigger smooth camera flight on user navigation / focus / North-Up / Human-scale switch
  useEffect(() => {
    if (!cameraRequest || !controlsRef.current) return;
    const ctrl = controlsRef.current;

    const endTarget = new THREE.Vector3(...cameraRequest.target);
    let endPos: THREE.Vector3;

    if (cameraRequest.position) {
      endPos = new THREE.Vector3(...cameraRequest.position);
    } else {
      const dist = cameraRequest.distance ?? 240;
      const polar = cameraRequest.polarAngle ?? 0.92;
      const azim =
        cameraRequest.azimuthAngle !== undefined
          ? cameraRequest.azimuthAngle
          : ctrl.getAzimuthalAngle();
      const offset = new THREE.Vector3().setFromSphericalCoords(dist, polar, azim);
      endPos = endTarget.clone().add(offset);
    }

    animRef.current = {
      active: true,
      startPos: camera.position.clone(),
      endPos,
      startTarget: ctrl.target.clone(),
      endTarget,
      progress: 0,
      duration: 1.05,
    };
  }, [cameraRequest, camera]);

  // Cancel flight immediately if the user manually grabs/drags/scrolls
  useEffect(() => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const onStart = () => {
      animRef.current.active = false;
    };
    ctrl.addEventListener("start", onStart);
    return () => {
      ctrl.removeEventListener("start", onStart);
    };
  }, []);

  useFrame((state, delta) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;

    if (animRef.current.active) {
      animRef.current.progress = Math.min(
        1,
        animRef.current.progress + delta / animRef.current.duration
      );
      // Cubic ease-out
      const t = 1 - Math.pow(1 - animRef.current.progress, 3);
      camera.position.lerpVectors(animRef.current.startPos, animRef.current.endPos, t);
      ctrl.target.lerpVectors(animRef.current.startTarget, animRef.current.endTarget, t);
      if (animRef.current.progress >= 1) {
        animRef.current.active = false;
      }
    }

    // Enforce sensible campus pan bounds so users never drift into void
    ctrl.target.x = THREE.MathUtils.clamp(ctrl.target.x, -1650, 1250);
    ctrl.target.z = THREE.MathUtils.clamp(ctrl.target.z, -1800, 1450);
    ctrl.target.y = THREE.MathUtils.clamp(ctrl.target.y, 0, cameraMode === "human" ? 18 : 60);

    // Keep camera safely above ground plane
    const minY = cameraMode === "human" ? 2.2 : 14;
    if (camera.position.y < minY) camera.position.y = minY;

    ctrl.update();

    // Emit throttled (~8 Hz) compass azimuth & metric scale bar calculation
    const now = state.clock.elapsedTime;
    if (now - lastTelemetryRef.current > 0.12) {
      lastTelemetryRef.current = now;
      // Azimuth angle in radians (0 = looking toward -Z = North, positive = camera rotated east)
      const azRad = ctrl.getAzimuthalAngle();
      const azimuthDeg = (azRad * 180) / Math.PI;
      const dist = camera.position.distanceTo(ctrl.target);
      const fovRad = ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 180;
      const visibleHeightM = 2 * dist * Math.tan(fovRad / 2);
      const metersPerPx = visibleHeightM / Math.max(1, size.height);
      onTelemetry({
        azimuthDeg,
        metersPer100Px: metersPerPx * 100,
        altitudeM: Math.round(camera.position.y),
      });
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.68}
      zoomSpeed={0.95}
      panSpeed={0.85}
      minDistance={cameraMode === "human" ? 10 : 42}
      maxDistance={cameraMode === "human" ? 320 : 3500}
      minPolarAngle={0.08}
      maxPolarAngle={cameraMode === "human" ? Math.PI / 2 - 0.03 : Math.PI / 2 - 0.08}
      screenSpacePanning={false}
    />
  );
};
