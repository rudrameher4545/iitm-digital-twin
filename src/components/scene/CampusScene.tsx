"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Sky } from "@react-three/drei";
import { GroundAndContext } from "./GroundAndContext";
import { RoadsLayer } from "./RoadsLayer";
import { WaterAndGrounds } from "./WaterAndGrounds";
import { BuildingsLayer } from "./BuildingsLayer";
import { VegetationLayer } from "./VegetationLayer";
import { RouteOverlay3D } from "./RouteOverlay3D";
import { LabelsOverlay } from "./LabelsOverlay";
import { CameraController, OVERVIEW_POSITION } from "./CameraController";
import { createCloudTexture } from "@/lib/three/pbrTextures";
import type {
  CameraMode,
  CameraTargetRequest,
  CampusDatasets,
  CatalogItem,
  ComputedRoute,
  LayerVisibility,
  LightingPreset,
} from "@/lib/geo/types";

interface PerfStats {
  fps: number;
  drawCalls: number;
  triangles: number;
}

const PerfMonitor: React.FC<{ onPerf: (p: PerfStats) => void }> = ({ onPerf }) => {
  const { gl } = useThree();
  const frames = useRef(0);
  const lastTime = useRef(performance.now());

  useFrame(() => {
    frames.current += 1;
    const now = performance.now();
    if (now - lastTime.current >= 750) {
      const fps = Math.round((frames.current * 1000) / (now - lastTime.current));
      frames.current = 0;
      lastTime.current = now;
      onPerf({
        fps,
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
      });
    }
  });
  return null;
};

/** Subtle high-altitude coastal Chennai cumulus cloud deck drifting slowly overhead. */
const CoastalClouds: React.FC<{ lighting: LightingPreset }> = ({ lighting }) => {
  const groupRef = useRef<THREE.Group>(null);
  const cloudTex = useMemo(() => createCloudTexture(), []);

  useEffect(() => {
    return () => cloudTex.dispose();
  }, [cloudTex]);

  const clouds = useMemo(
    () => [
      { pos: [-1600, 1280, -1900] as [number, number, number], scale: [1300, 620, 1] as [number, number, number] },
      { pos: [1100, 1360, -2400] as [number, number, number], scale: [1550, 680, 1] as [number, number, number] },
      { pos: [2100, 1220, -600] as [number, number, number], scale: [1400, 620, 1] as [number, number, number] },
      { pos: [-2200, 1320, 400] as [number, number, number], scale: [1450, 660, 1] as [number, number, number] },
      { pos: [300, 1450, 1950] as [number, number, number], scale: [1600, 700, 1] as [number, number, number] },
    ],
    []
  );

  useFrame((_state, delta) => {
    if (groupRef.current) {
      groupRef.current.position.x = ((groupRef.current.position.x + delta * 4.5 + 3000) % 6000) - 3000;
    }
  });

  const tint =
    lighting === "golden" ? "#ffd6ad" : lighting === "monsoon" ? "#cfd7df" : "#ffffff";
  const opacity = lighting === "monsoon" ? 0.52 : 0.36;

  return (
    <group ref={groupRef} name="coastal-clouds">
      {clouds.map((c, idx) => (
        <mesh
          key={idx}
          position={c.pos}
          rotation={[Math.PI / 2, 0, idx * 0.6]}
          scale={c.scale}
        >
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={cloudTex}
            color={tint}
            transparent
            opacity={opacity}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
};

const LIGHTING_CONFIGS: Record<
  LightingPreset,
  {
    sunPosition: [number, number, number];
    sunIntensity: number;
    sunColor: string;
    fillIntensity: number;
    fillColor: string;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    fogColor: string;
    turbidity: number;
    rayleigh: number;
    mieG: number;
  }
> = {
  daylight: {
    sunPosition: [1050, 1450, 820],
    sunIntensity: 2.25,
    sunColor: "#fff2d9",
    fillIntensity: 0.48,
    fillColor: "#b8d4ee",
    hemiSky: "#e6f2fc",
    hemiGround: "#667852",
    hemiIntensity: 0.72,
    fogColor: "#dbe7ef",
    turbidity: 4.8,
    rayleigh: 1.05,
    mieG: 0.82,
  },
  golden: {
    sunPosition: [-1550, 440, 740],
    sunIntensity: 2.55,
    sunColor: "#ffc278",
    fillIntensity: 0.45,
    fillColor: "#8ea8cc",
    hemiSky: "#f2c69b",
    hemiGround: "#595443",
    hemiIntensity: 0.65,
    fogColor: "#e6cdb5",
    turbidity: 8.5,
    rayleigh: 2.3,
    mieG: 0.88,
  },
  monsoon: {
    sunPosition: [520, 1300, 460],
    sunIntensity: 1.35,
    sunColor: "#e6eef5",
    fillIntensity: 0.75,
    fillColor: "#c8d6e2",
    hemiSky: "#d6e0e8",
    hemiGround: "#5d6e54",
    hemiIntensity: 0.92,
    fogColor: "#ccd6de",
    turbidity: 10.0,
    rayleigh: 0.55,
    mieG: 0.72,
  },
};

interface CampusSceneProps {
  datasets: CampusDatasets;
  layers: LayerVisibility;
  selectedId: string | null;
  route: ComputedRoute | null;
  activeTurnIndex: number | null;
  cameraRequest: CameraTargetRequest | null;
  cameraMode: CameraMode;
  onSelectBuilding: (buildingId: string) => void;
  onSelectLandmark: (landmarkId: string) => void;
  onSelectCatalogItem: (item: CatalogItem) => void;
  onGroundHover: (x: number, z: number) => void;
  onGroundClick: (x: number, z: number) => void;
  onTelemetry: (data: { azimuthDeg: number; metersPer100Px: number; altitudeM: number }) => void;
  onPerf: (p: PerfStats) => void;
}

export const CampusScene: React.FC<CampusSceneProps> = ({
  datasets,
  layers,
  selectedId,
  route,
  activeTurnIndex,
  cameraRequest,
  cameraMode,
  onSelectBuilding,
  onSelectLandmark,
  onSelectCatalogItem,
  onGroundHover,
  onGroundClick,
  onTelemetry,
  onPerf,
}) => {
  const campusBoundaryFeature = datasets.boundary.features.find(
    (f) => f.properties.feature_type === "campus_boundary"
  );

  const lc = LIGHTING_CONFIGS[layers.lighting] || LIGHTING_CONFIGS.daylight;

  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      camera={{
        position: OVERVIEW_POSITION,
        fov: 42,
        near: 3.5,
        far: 14000,
      }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: layers.lighting === "golden" ? 1.08 : 1.04,
        powerPreference: "high-performance",
      }}
      className="h-full w-full"
    >
      {/* Physically-Based Atmospheric Sky */}
      <Sky
        distance={16000}
        sunPosition={lc.sunPosition}
        turbidity={lc.turbidity}
        rayleigh={lc.rayleigh}
        mieCoefficient={0.005}
        mieDirectionalG={lc.mieG}
      />
      <fog attach="fog" args={[lc.fogColor, 3200, 8600]} />

      {/* Procedural Zero-Network Sky/Sun/Foliage IBL for crisp window & metal reflections */}
      <Environment resolution={128} frames={1}>
        <Lightformer
          form="ring"
          intensity={2.4}
          color={lc.sunColor}
          position={[12, 16, 10]}
          scale={8}
        />
        <Lightformer
          form="rect"
          intensity={1.3}
          color={lc.hemiSky}
          position={[0, 14, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[30, 30, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.75}
          color="#6f8b5b"
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[30, 30, 1]}
        />
      </Environment>

      <CoastalClouds lighting={layers.lighting} />

      {/* Natural Hemisphere Bounce */}
      <hemisphereLight args={[lc.hemiSky, lc.hemiGround, lc.hemiIntensity]} />

      {/* High-Resolution 4096x4096 Solar Key Light casting sharp architectural & leafy canopy shadows */}
      <directionalLight
        position={lc.sunPosition}
        intensity={lc.sunIntensity}
        color={lc.sunColor}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-1650}
        shadow-camera-right={1350}
        shadow-camera-top={1750}
        shadow-camera-bottom={-1450}
        shadow-camera-near={200}
        shadow-camera-far={4900}
        shadow-bias={-0.0003}
        shadow-normalBias={0.32}
      />

      {/* Cool sky fill light for readable shaded facades */}
      <directionalLight
        position={[-950, 720, -820]}
        intensity={lc.fillIntensity}
        color={lc.fillColor}
      />

      <GroundAndContext
        boundaryFeatures={datasets.boundary.features}
        surroundingsFeatures={datasets.surroundings.features}
        layers={layers}
        onGroundHover={onGroundHover}
        onGroundClick={onGroundClick}
      />

      <WaterAndGrounds
        waterFeatures={datasets.water.features}
        vegetationFeatures={datasets.vegetation.features}
        showWater={layers.water}
        showVegetation={layers.vegetation}
        basemapActive={layers.basemap !== "none"}
        lightingPreset={layers.lighting}
      />

      <RoadsLayer
        roads={datasets.roads.features}
        visible={layers.roads}
        showSurroundings={layers.surroundings}
      />

      <BuildingsLayer
        buildings={datasets.buildings.features}
        landmarks={datasets.landmarks.features}
        roads={datasets.roads.features}
        layers={layers}
        selectedId={selectedId}
        onSelectBuilding={onSelectBuilding}
        onSelectLandmark={onSelectLandmark}
      />

      <VegetationLayer
        boundaryFeature={campusBoundaryFeature}
        vegetationFeatures={datasets.vegetation.features}
        buildings={datasets.buildings.features}
        roads={datasets.roads.features}
        waterFeatures={datasets.water.features}
        landmarks={datasets.landmarks.features}
        visible={layers.vegetation}
      />

      <RouteOverlay3D route={route} activeTurnIndex={activeTurnIndex} />

      <LabelsOverlay
        catalogItems={datasets.catalog.items}
        visible={layers.labels}
        selectedId={selectedId}
        route={route}
        onSelect={onSelectCatalogItem}
      />

      <CameraController
        cameraRequest={cameraRequest}
        cameraMode={cameraMode}
        onTelemetry={onTelemetry}
      />

      <PerfMonitor onPerf={onPerf} />
    </Canvas>
  );
};
