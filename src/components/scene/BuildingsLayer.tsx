"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { ThreeEvent } from "@react-three/fiber";
import {
  buildBatchedCampusBuildings,
  buildFlatPolygonGeometry,
  geoPolygonToLocalRings,
} from "@/lib/three/geometryBuilders";
import {
  createAcademicFacadePBR,
  createContemporaryFacadePBR,
  createHostelGalleryPBR,
  createMandakiniFacadePBR,
  createRoofTexture,
} from "@/lib/three/pbrTextures";
import {
  buildGajendraCircleMonument,
  buildHeroArchitecturalAddons,
  buildMainGateMonument,
  buildSecondaryCampusGates,
} from "@/lib/three/heroLandmarks";
import { buildCampusBuildingDetails } from "@/lib/three/buildingArchitecture";
import { buildIITMHostelArchitecture } from "@/lib/three/hostelArchitecture";
import { buildHimalayaMessLandmark } from "@/lib/three/himalayaMess";
import type {
  BuildingFeature,
  LandmarkFeature,
  LayerVisibility,
  RoadFeature,
} from "@/lib/geo/types";

interface BuildingsLayerProps {
  buildings: BuildingFeature[];
  landmarks: LandmarkFeature[];
  roads: RoadFeature[];
  layers: LayerVisibility;
  selectedId: string | null;
  onSelectBuilding: (buildingId: string) => void;
  onSelectLandmark: (landmarkId: string) => void;
}

export const BuildingsLayer: React.FC<BuildingsLayerProps> = ({
  buildings,
  landmarks,
  roads,
  layers,
  selectedId,
  onSelectBuilding,
  onSelectLandmark,
}) => {
  const academicPBR = useMemo(() => createAcademicFacadePBR(), []);
  const hostelPBR = useMemo(() => createHostelGalleryPBR(), []);
  const mandakiniPBR = useMemo(() => createMandakiniFacadePBR(), []);
  const contemporaryPBR = useMemo(() => createContemporaryFacadePBR(), []);
  const roofTex = useMemo(() => createRoofTexture(), []);

  useEffect(() => {
    return () => {
      academicPBR.dispose();
      hostelPBR.dispose();
      mandakiniPBR.dispose();
      contemporaryPBR.dispose();
      roofTex.dispose();
    };
  }, [academicPBR, hostelPBR, mandakiniPBR, contemporaryPBR, roofTex]);

  const batched = useMemo(() => {
    // In realistic mode, Himalaya Mess is rendered with its dedicated photographically grounded bespoke landmark module
    const skipIds =
      layers.renderMode === "realistic"
        ? new Set(["iitm-relation19968668"])
        : undefined;
    return buildBatchedCampusBuildings(buildings, layers.renderMode, skipIds);
  }, [buildings, layers.renderMode]);

  useEffect(() => {
    return () => {
      batched.academicWalls.dispose();
      batched.hostelWalls.dispose();
      batched.mandakiniWalls.dispose();
      batched.contemporaryWalls.dispose();
      batched.roofsGeometry.dispose();
      batched.parapetGeometry.dispose();
      batched.plinthGeometry.dispose();
      batched.architecturalTrimGeometry.dispose();
    };
  }, [batched]);

  const buildingDetails = useMemo(
    () => buildCampusBuildingDetails(buildings, roads),
    [buildings, roads]
  );

  useEffect(() => {
    return () => {
      buildingDetails.dispose();
    };
  }, [buildingDetails]);

  const hostelArch = useMemo(
    () => buildIITMHostelArchitecture(buildings, roads, layers.renderMode === "realistic"),
    [buildings, roads, layers.renderMode]
  );

  useEffect(() => {
    return () => {
      hostelArch.dispose();
    };
  }, [hostelArch]);

  const himalayaMess = useMemo(
    () =>
      buildHimalayaMessLandmark(
        buildings,
        layers.renderMode === "realistic",
        layers.lighting === "night"
      ),
    [buildings, layers.renderMode, layers.lighting]
  );

  useEffect(() => {
    return () => {
      himalayaMess.dispose();
    };
  }, [himalayaMess]);

  const gajendraGroup = useMemo(
    () => buildGajendraCircleMonument(landmarks),
    [landmarks]
  );

  const mainGateGroup = useMemo(
    () => buildMainGateMonument(landmarks),
    [landmarks]
  );

  const secondaryGatesGroup = useMemo(() => buildSecondaryCampusGates(), []);

  const heroAddons = useMemo(
    () => buildHeroArchitecturalAddons(buildings, layers.renderMode === "realistic"),
    [buildings, layers.renderMode]
  );

  useEffect(() => {
    const disposeGroup = (grp: THREE.Group | null) => {
      if (!grp) return;
      grp.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else if (mat) mat.dispose();
      });
    };
    return () => {
      disposeGroup(gajendraGroup);
      disposeGroup(mainGateGroup);
      disposeGroup(secondaryGatesGroup);
      disposeGroup(heroAddons.group);
    };
  }, [gajendraGroup, mainGateGroup, secondaryGatesGroup, heroAddons]);

  const selectedHighlight = useMemo(() => {
    if (!selectedId) return null;
    const feat = buildings.find((b) => b.properties.id === selectedId);
    if (!feat) return null;
    const rings = geoPolygonToLocalRings(feat.geometry.coordinates);
    if (!rings.length || rings[0].length < 4) return null;

    const h =
      layers.renderMode === "footprints"
        ? Math.max(2.4, feat.properties.height_m * 0.35)
        : Math.max(3.2, feat.properties.height_m);

    const floorPad = buildFlatPolygonGeometry(rings, 0.38);
    const roofHalo = buildFlatPolygonGeometry(rings, h + 0.8);
    const outlinePts = rings[0].map(([x, z]) => new THREE.Vector3(x, 0.52, z));
    const topOutlinePts = rings[0].map(([x, z]) => new THREE.Vector3(x, h + 0.9, z));

    const floorLine = new THREE.BufferGeometry().setFromPoints(outlinePts);
    const topLine = new THREE.BufferGeometry().setFromPoints(topOutlinePts);

    return { floorPad, roofHalo, floorLine, topLine };
  }, [selectedId, buildings, layers.renderMode]);

  useEffect(() => {
    return () => {
      selectedHighlight?.floorPad?.dispose();
      selectedHighlight?.roofHalo?.dispose();
      selectedHighlight?.floorLine.dispose();
      selectedHighlight?.topLine.dispose();
    };
  }, [selectedHighlight]);

  const makeClickHandler = (faceMap: string[]) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 4 || e.faceIndex == null) return;
    const bid = faceMap[e.faceIndex];
    if (bid) onSelectBuilding(bid);
  };

  const handleHeroClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 4) return;
    let obj: THREE.Object3D | null = e.object;
    while (obj) {
      if (obj.userData?.buildingId) {
        onSelectBuilding(obj.userData.buildingId);
        return;
      }
      obj = obj.parent;
    }
  };

  const opacity = layers.transparentBuildings ? 0.48 : 1.0;
  const transparent = layers.transparentBuildings;
  const isReal = layers.renderMode === "realistic";
  const isNight = layers.lighting === "night";
  const isFrosty = layers.weather === "snow" || layers.weather === "hailstorm";
  const roofTint =
    layers.weather === "snow"
      ? "#e4eff8"
      : layers.weather === "hailstorm"
      ? "#d5e4f0"
      : "#ffffff";
  const wallEmissive = isNight ? "#ffcf82" : "#000000";
  const wallEmissiveIntensity = isNight ? 0.14 : 0;

  return (
    <group name="buildings-layer">
      {/* Facade Family 1: Classic 1960s IITM Modernist Academic & Lab Blocks */}
      <mesh
        geometry={batched.academicWalls}
        castShadow
        receiveShadow
        onClick={makeClickHandler(batched.academicFaceMap)}
        onPointerOver={() => { document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = "default"; }}
      >
        <meshStandardMaterial
          vertexColors
          map={isReal ? academicPBR.map : null}
          roughnessMap={isReal ? academicPBR.roughnessMap : null}
          bumpMap={isReal ? academicPBR.bumpMap : null}
          bumpScale={0.28}
          roughness={isReal ? 0.92 : 0.85}
          metalness={isReal ? 0.1 : 0.02}
          emissive={wallEmissive}
          emissiveIntensity={wallEmissiveIntensity}
          transparent={transparent}
          opacity={opacity}
        />
      </mesh>

      {/* Facade Family 2: Open-Corridor Courtyard Hostels & Residential Quarters */}
      {isReal && (
        <mesh
          geometry={batched.hostelWalls}
          castShadow
          receiveShadow
          onClick={makeClickHandler(batched.hostelFaceMap)}
          onPointerOver={() => { document.body.style.cursor = "pointer"; }}
          onPointerOut={() => { document.body.style.cursor = "default"; }}
        >
          <meshStandardMaterial
            vertexColors
            map={hostelPBR.map}
            roughnessMap={hostelPBR.roughnessMap}
            bumpMap={hostelPBR.bumpMap}
            bumpScale={0.32}
            roughness={0.94}
            metalness={0.04}
            emissive={wallEmissive}
            emissiveIntensity={isNight ? 0.16 : 0}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
      )}

      {/* Facade Family 2b: Mandakini Hostel Ice-Blue Mesh-Screened Balcony Wings */}
      {isReal && (
        <mesh
          geometry={batched.mandakiniWalls}
          castShadow
          receiveShadow
          onClick={makeClickHandler(batched.mandakiniFaceMap)}
          onPointerOver={() => { document.body.style.cursor = "pointer"; }}
          onPointerOut={() => { document.body.style.cursor = "default"; }}
        >
          <meshStandardMaterial
            vertexColors
            map={mandakiniPBR.map}
            roughnessMap={mandakiniPBR.roughnessMap}
            bumpMap={mandakiniPBR.bumpMap}
            bumpScale={0.28}
            roughness={0.88}
            metalness={0.08}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
      )}

      {/* Facade Family 3: Contemporary Glazed Research Complexes (NAC-1, NAC-2, Central Library, IC&SR) */}
      {isReal && (
        <mesh
          geometry={batched.contemporaryWalls}
          castShadow
          receiveShadow
          onClick={makeClickHandler(batched.contemporaryFaceMap)}
          onPointerOver={() => { document.body.style.cursor = "pointer"; }}
          onPointerOut={() => { document.body.style.cursor = "default"; }}
        >
          <meshStandardMaterial
            vertexColors
            map={contemporaryPBR.map}
            roughnessMap={contemporaryPBR.roughnessMap}
            bumpMap={contemporaryPBR.bumpMap}
            bumpScale={0.2}
            roughness={0.85}
            metalness={0.24}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
      )}

      {/* Grounded Stone Contact Plinths */}
      {isReal && (
        <mesh geometry={batched.plinthGeometry} receiveShadow>
          <meshStandardMaterial
            vertexColors
            roughness={0.94}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
      )}

      {/* Weathered Concrete Terrace Roof Slabs */}
      <mesh
        geometry={batched.roofsGeometry}
        castShadow
        receiveShadow
        onClick={makeClickHandler(batched.roofFaceToBuildingId)}
        onPointerOver={() => { document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = "default"; }}
      >
        <meshStandardMaterial
          vertexColors
          color={roofTint}
          map={isReal ? roofTex : null}
          roughness={isFrosty ? 0.62 : 0.91}
          metalness={isFrosty ? 0.08 : 0.02}
          transparent={transparent}
          opacity={opacity}
        />
      </mesh>

      {/* Raised Architectural Roof Parapet Walls & Terracotta Cornices */}
      {isReal && (
        <mesh geometry={batched.parapetGeometry} castShadow>
          <meshStandardMaterial
            vertexColors
            roughness={0.78}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
      )}

      {/* Physical 3D Projecting Concrete Floor Ledges (Chajjas) & Vertical Structural Pilasters */}
      {isReal && (
        <mesh geometry={batched.architecturalTrimGeometry} castShadow receiveShadow>
          <meshStandardMaterial
            vertexColors
            roughness={0.86}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>
      )}

      {/* Road-Aligned 3D Building Entrance Gates, Porticos, Stairs & Rooftop Mumty/Water Tanks (7 batched draw calls!) */}
      {isReal && (
        <group name="batched-building-entrances-and-rooftops">
          {buildingDetails.concreteGeom && (
            <mesh geometry={buildingDetails.concreteGeom} castShadow receiveShadow>
              <meshStandardMaterial color="#e8e2d6" roughness={0.84} transparent={transparent} opacity={opacity} />
            </mesh>
          )}
          {buildingDetails.stoneStepsGeom && (
            <mesh geometry={buildingDetails.stoneStepsGeom} castShadow receiveShadow>
              <meshStandardMaterial color="#9c958b" roughness={0.9} transparent={transparent} opacity={opacity} />
            </mesh>
          )}
          {buildingDetails.accentFasciaGeom && (
            <mesh geometry={buildingDetails.accentFasciaGeom} castShadow>
              <meshStandardMaterial color="#873329" roughness={0.68} transparent={transparent} opacity={opacity} />
            </mesh>
          )}
          {buildingDetails.glassLobbyGeom && (
            <mesh geometry={buildingDetails.glassLobbyGeom}>
              <meshStandardMaterial
                color="#3b5a6e"
                emissive="#4a3e28"
                emissiveIntensity={0.28}
                roughness={0.14}
                metalness={0.45}
                transparent={transparent}
                opacity={opacity}
              />
            </mesh>
          )}
          {buildingDetails.darkFrameGeom && (
            <mesh geometry={buildingDetails.darkFrameGeom} castShadow>
              <meshStandardMaterial color="#3c4248" roughness={0.55} metalness={0.35} transparent={transparent} opacity={opacity} />
            </mesh>
          )}
          {buildingDetails.rooftopTanksGeom && (
            <mesh geometry={buildingDetails.rooftopTanksGeom} castShadow>
              <meshStandardMaterial color="#395b7a" roughness={0.62} metalness={0.12} transparent={transparent} opacity={opacity} />
            </mesh>
          )}
          {buildingDetails.planterGreenGeom && (
            <mesh geometry={buildingDetails.planterGreenGeom} castShadow>
              <meshStandardMaterial color="#3f6e33" roughness={0.9} transparent={transparent} opacity={opacity} />
            </mesh>
          )}
        </group>
      )}

      {/* Photographically Grounded "Ditto" IITM Hostel Entrances, Gates, View Walls, Cycle Sheds & Courtyards */}
      {isReal && <primitive object={hostelArch.group} onClick={handleHeroClick} />}

      {/* Bespoke Photographically Grounded Himalaya Mess (Mega Mess II) & Himalaya Lawns Foreground */}
      {isReal && <primitive object={himalayaMess.group} onClick={handleHeroClick} />}

      {/* Photographically Grounded Hero Landmarks & Special Structures */}
      <primitive object={heroAddons.group} onClick={handleHeroClick} />

      {/* Gajendra Circle Monument */}
      {gajendraGroup && (
        <primitive
          object={gajendraGroup}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            if (e.delta <= 4) onSelectLandmark("landmark-way1458957614");
          }}
        />
      )}

      {/* Main Gate Maroon-Granite Emblem Pylon, Security Cabins & Boom Barriers */}
      {mainGateGroup && (
        <primitive
          object={mainGateGroup}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            if (e.delta <= 4) onSelectLandmark("landmark-node268789828");
          }}
        />
      )}

      {/* Velachery Gate & Taramani Gate Monumental Archways & Guard Cabins */}
      {secondaryGatesGroup && (
        <primitive
          object={secondaryGatesGroup}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation();
            if (e.delta > 4) return;
            let obj: THREE.Object3D | null = e.object;
            while (obj) {
              if (obj.userData?.landmarkId) {
                onSelectLandmark(obj.userData.landmarkId);
                return;
              }
              obj = obj.parent;
            }
          }}
        />
      )}

      {/* Selected Building Exact Geographic Footprint Highlight */}
      {selectedHighlight && (
        <group name="selected-footprint-highlight">
          {selectedHighlight.floorPad && (
            <mesh geometry={selectedHighlight.floorPad}>
              <meshBasicMaterial
                color="#b48b3e"
                transparent
                opacity={0.32}
                depthWrite={false}
              />
            </mesh>
          )}
          {selectedHighlight.roofHalo && (
            <mesh geometry={selectedHighlight.roofHalo}>
              <meshBasicMaterial
                color="#781f19"
                transparent
                opacity={0.28}
                depthWrite={false}
              />
            </mesh>
          )}
          <lineLoop geometry={selectedHighlight.floorLine}>
            <lineBasicMaterial color="#d4a03a" />
          </lineLoop>
          <lineLoop geometry={selectedHighlight.topLine}>
            <lineBasicMaterial color="#9e261e" />
          </lineLoop>
        </group>
      )}
    </group>
  );
};
