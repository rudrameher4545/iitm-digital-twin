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
import { WeatherAndSkyEffects } from "./WeatherAndSkyEffects";
import { createCloudTexture } from "@/lib/three/pbrTextures";
import type {
  CameraMode,
  CameraTargetRequest,
  CampusDatasets,
  CatalogItem,
  ComputedRoute,
  LayerVisibility,
  LightingPreset,
  WeatherMode,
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

/** Subtle high-altitude coastal Chennai cumulus / storm cloud deck drifting overhead. */
const CoastalClouds: React.FC<{ lighting: LightingPreset; weather: WeatherMode }> = ({
  lighting,
  weather,
}) => {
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
      const speed = weather === "hailstorm" ? 18 : weather === "rain" ? 11 : 4.5;
      groupRef.current.position.x = ((groupRef.current.position.x + delta * speed + 3000) % 6000) - 3000;
    }
  });

  const isStorm = weather === "hailstorm" || weather === "rain";
  const tint =
    lighting === "night"
      ? isStorm
        ? "#182233"
        : "#243552"
      : weather === "hailstorm"
      ? "#5f6e7d"
      : weather === "rain"
      ? "#8d9aa6"
      : weather === "snow"
      ? "#e4edf5"
      : lighting === "evening"
      ? "#ffd1a1"
      : "#ffffff";
  const opacity =
    weather === "hailstorm"
      ? 0.78
      : weather === "rain"
      ? 0.62
      : lighting === "night"
      ? 0.28
      : 0.36;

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

interface AtmosphereConfig {
  sunPosition: [number, number, number];
  sunIntensity: number;
  sunColor: string;
  fillIntensity: number;
  fillColor: string;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  skyBg: string;
  turbidity: number;
  rayleigh: number;
  mieG: number;
  exposure: number;
}

function getAtmosphereConfig(lighting: LightingPreset, weather: WeatherMode): AtmosphereConfig {
  // Base Time-of-Day presets (Day / Evening / Night)
  let cfg: AtmosphereConfig;
  if (lighting === "evening") {
    cfg = {
      sunPosition: [-1550, 390, 740],
      sunIntensity: 2.55,
      sunColor: "#ffba6b",
      fillIntensity: 0.45,
      fillColor: "#8ea8cc",
      hemiSky: "#f2c191",
      hemiGround: "#554e3e",
      hemiIntensity: 0.66,
      fogColor: "#e4c4a8",
      fogNear: 2800,
      fogFar: 8200,
      skyBg: "#e4c4a8",
      turbidity: 9.0,
      rayleigh: 2.4,
      mieG: 0.88,
      exposure: 1.06,
    };
  } else if (lighting === "night") {
    cfg = {
      sunPosition: [-1450, 2150, -2400], // Moon position casting cool moonlight
      sunIntensity: 0.58,
      sunColor: "#9cc0f2",
      fillIntensity: 0.32,
      fillColor: "#3c5a8a",
      hemiSky: "#243b66",
      hemiGround: "#151d28",
      hemiIntensity: 0.58,
      fogColor: "#0a1324",
      fogNear: 1800,
      fogFar: 6800,
      skyBg: "#070e1c",
      turbidity: 10,
      rayleigh: 0.2,
      mieG: 0.6,
      exposure: 0.92,
    };
  } else {
    cfg = {
      sunPosition: [1050, 1450, 820],
      sunIntensity: 2.25,
      sunColor: "#fff2d9",
      fillIntensity: 0.48,
      fillColor: "#b8d4ee",
      hemiSky: "#e6f2fc",
      hemiGround: "#667852",
      hemiIntensity: 0.72,
      fogColor: "#dbe7ef",
      fogNear: 3200,
      fogFar: 8600,
      skyBg: "#dbe7ef",
      turbidity: 4.8,
      rayleigh: 1.05,
      mieG: 0.82,
      exposure: 1.04,
    };
  }

  // Modulate atmosphere dynamically for Rain / Snow / Hailstorm simulations!
  if (weather === "hailstorm") {
    cfg.sunIntensity *= 0.45;
    cfg.fillIntensity *= 1.35;
    cfg.hemiIntensity *= 1.15;
    cfg.fogNear = 950;
    cfg.fogFar = 4200;
    cfg.turbidity = 12.0;
    cfg.rayleigh = 0.35;
    if (lighting !== "night") {
      cfg.fogColor = lighting === "evening" ? "#6d6870" : "#7c8d9c";
      cfg.skyBg = cfg.fogColor;
      cfg.hemiSky = "#8ea3b5";
      cfg.sunColor = "#cfe0f0";
    } else {
      cfg.fogColor = "#09111c";
      cfg.skyBg = "#060b14";
    }
  } else if (weather === "rain") {
    cfg.sunIntensity *= 0.62;
    cfg.fillIntensity *= 1.25;
    cfg.hemiIntensity *= 1.12;
    cfg.fogNear = 1350;
    cfg.fogFar = 5400;
    cfg.turbidity = 10.5;
    cfg.rayleigh = 0.5;
    if (lighting !== "night") {
      cfg.fogColor = lighting === "evening" ? "#a69894" : "#b8c6d1";
      cfg.skyBg = cfg.fogColor;
      cfg.hemiSky = "#c4d2dc";
      cfg.sunColor = "#dce7f0";
    }
  } else if (weather === "snow") {
    cfg.sunIntensity *= 0.82;
    cfg.fillIntensity *= 1.2;
    cfg.hemiIntensity *= 1.15;
    cfg.fogNear = 1450;
    cfg.fogFar = 5800;
    if (lighting !== "night") {
      cfg.fogColor = lighting === "evening" ? "#d6c8c4" : "#dde9f2";
      cfg.skyBg = cfg.fogColor;
      cfg.hemiSky = "#eaf3fa";
      cfg.sunColor = "#f4f8ff";
    }
  }
  return cfg;
}

interface CampusSceneProps {
  datasets: CampusDatasets;
  layers: LayerVisibility;
  selectedId: string | null;
  route: ComputedRoute | null;
  activeTurnIndex: number | null;
  cameraRequest: CameraTargetRequest | null;
  cameraMode: CameraMode;
  cinematicActive: boolean;
  cinematicPlaying: boolean;
  cinematicLoop: boolean;
  cinematicSeekRequest: { id: number; timeSec: number } | null;
  onCinematicTick: (elapsedSec: number) => void;
  onCinematicComplete: () => void;
  onCinematicInterrupt: () => void;
  onCanvasReady?: (canvas: HTMLCanvasElement) => void;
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
  cinematicActive,
  cinematicPlaying,
  cinematicLoop,
  cinematicSeekRequest,
  onCinematicTick,
  onCinematicComplete,
  onCinematicInterrupt,
  onCanvasReady,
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

  const lc = getAtmosphereConfig(layers.lighting, layers.weather);
  const showPreethamSky = layers.lighting !== "night" && layers.weather !== "hailstorm";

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
        preserveDrawingBuffer: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: lc.exposure,
        powerPreference: "high-performance",
      }}
      onCreated={({ gl }) => onCanvasReady?.(gl.domElement)}
      className="h-full w-full"
    >
      <color attach="background" args={[lc.skyBg]} />

      {/* Physically-Based Atmospheric Sky (Day / Evening / Snow / Rain; Night & Hailstorm use deep starry/storm dome!) */}
      {showPreethamSky && (
        <Sky
          distance={16000}
          sunPosition={lc.sunPosition}
          turbidity={lc.turbidity}
          rayleigh={lc.rayleigh}
          mieCoefficient={0.005}
          mieDirectionalG={lc.mieG}
        />
      )}
      <fog attach="fog" args={[lc.fogColor, lc.fogNear, lc.fogFar]} />

      {/* Procedural Zero-Network Sky/Sun/Foliage IBL for crisp window & metal reflections */}
      <Environment resolution={128} frames={1}>
        <Lightformer
          form="ring"
          intensity={layers.lighting === "night" ? 0.7 : 2.4}
          color={lc.sunColor}
          position={[12, 16, 10]}
          scale={8}
        />
        <Lightformer
          form="rect"
          intensity={layers.lighting === "night" ? 0.45 : 1.3}
          color={lc.hemiSky}
          position={[0, 14, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[30, 30, 1]}
        />
        <Lightformer
          form="rect"
          intensity={layers.lighting === "night" ? 0.25 : 0.75}
          color={layers.lighting === "night" ? "#1e2e44" : "#6f8b5b"}
          position={[0, -6, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[30, 30, 1]}
        />
      </Environment>

      <CoastalClouds lighting={layers.lighting} weather={layers.weather} />
      <WeatherAndSkyEffects lighting={layers.lighting} weather={layers.weather} />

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
        lighting={layers.lighting}
        weather={layers.weather}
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
        cinematicActive={cinematicActive}
        cinematicPlaying={cinematicPlaying}
        cinematicLoop={cinematicLoop}
        cinematicSeekRequest={cinematicSeekRequest}
        onCinematicTick={onCinematicTick}
        onCinematicComplete={onCinematicComplete}
        onCinematicInterrupt={onCinematicInterrupt}
        onTelemetry={onTelemetry}
      />

      <PerfMonitor onPerf={onPerf} />
    </Canvas>
  );
};
