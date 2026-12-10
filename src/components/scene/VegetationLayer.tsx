"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { wgs84ToLocal } from "@/lib/geo/projection";
import { mergeGeometriesFast } from "@/lib/three/geometryBuilders";
import {
  createBarkTexture,
  createBotanicalLeafClusterTexture,
  createFeatheredPalmFrondTexture,
} from "@/lib/three/pbrTextures";
import { generateCampusVegetation } from "@/lib/three/vegetationScatter";
import type {
  BoundaryFeature,
  BuildingFeature,
  LandmarkFeature,
  RoadFeature,
  VegetationFeature,
  WaterFeature,
} from "@/lib/geo/types";

interface VegetationLayerProps {
  boundaryFeature: BoundaryFeature | undefined;
  vegetationFeatures: VegetationFeature[];
  buildings: BuildingFeature[];
  roads: RoadFeature[];
  waterFeatures: WaterFeature[];
  landmarks: LandmarkFeature[];
  visible: boolean;
}

/**
 * Build a photorealistic alpha-cutout broadleaf tropical tree canopy
 * from 18 angled, intersecting botanical leaf-cluster cards (~36 triangles total!)
 * with baked inner-core shadow to outer-crown sunlit vertical ambient occlusion.
 */
function buildLeafClusterCanopyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cards: {
    pos: [number, number, number];
    size: number;
    rx: number;
    ry: number;
    rz: number;
  }[] = [
    // Upper sunlit umbrella crown cards (banyan / rain-tree spreading habit)
    { pos: [0, 7.6, 0], size: 6.2, rx: -Math.PI * 0.44, ry: 0.2, rz: 0.1 },
    { pos: [1.6, 7.1, 1.2], size: 5.4, rx: -Math.PI * 0.34, ry: 0.9, rz: -0.18 },
    { pos: [-1.7, 7.2, 1.1], size: 5.5, rx: -Math.PI * 0.36, ry: 2.1, rz: 0.16 },
    { pos: [1.4, 7.0, -1.6], size: 5.3, rx: -Math.PI * 0.35, ry: 3.4, rz: -0.15 },
    { pos: [-1.6, 7.1, -1.5], size: 5.4, rx: -Math.PI * 0.37, ry: 4.9, rz: 0.14 },
    // Mid-crown volumetric angled cross-cards (give lush 3D depth from street level!)
    { pos: [0.0, 6.2, 0.0], size: 6.4, rx: 0.12, ry: 0.0, rz: 0.08 },
    { pos: [0.0, 6.2, 0.0], size: 6.4, rx: -0.1, ry: Math.PI / 3, rz: -0.06 },
    { pos: [0.0, 6.2, 0.0], size: 6.4, rx: 0.08, ry: (Math.PI * 2) / 3, rz: 0.06 },
    { pos: [2.4, 5.8, 0.6], size: 5.1, rx: 0.25, ry: 0.45, rz: 0.2 },
    { pos: [-2.4, 5.9, 0.8], size: 5.2, rx: 0.22, ry: 1.85, rz: -0.18 },
    { pos: [0.8, 5.8, 2.4], size: 5.0, rx: -0.24, ry: 1.1, rz: 0.15 },
    { pos: [-0.9, 5.8, -2.4], size: 5.1, rx: 0.26, ry: 2.9, rz: -0.16 },
    { pos: [2.0, 5.7, -1.8], size: 4.9, rx: -0.2, ry: 3.9, rz: 0.2 },
    { pos: [-2.1, 5.7, -1.7], size: 5.0, rx: 0.24, ry: 5.2, rz: -0.2 },
    // Lower shaded spreading boughs
    { pos: [1.8, 4.9, 1.5], size: 4.6, rx: -Math.PI * 0.46, ry: 0.6, rz: 0.12 },
    { pos: [-1.9, 4.9, -1.3], size: 4.6, rx: -Math.PI * 0.47, ry: 2.5, rz: -0.1 },
    { pos: [-1.6, 5.0, 1.8], size: 4.4, rx: -Math.PI * 0.44, ry: 4.1, rz: 0.08 },
    { pos: [1.5, 5.0, -1.8], size: 4.5, rx: -Math.PI * 0.45, ry: 5.5, rz: -0.12 },
  ];

  for (const card of cards) {
    const g = new THREE.PlaneGeometry(card.size, card.size, 1, 1);
    g.rotateX(card.rx);
    g.rotateY(card.ry);
    g.rotateZ(card.rz);
    g.translate(card.pos[0], card.pos[1], card.pos[2]);

    // Soft spherical normals outward from tree canopy center (eliminates harsh card seams!)
    const pos = g.attributes.position as THREE.BufferAttribute;
    const norm = g.attributes.normal as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      v.set(x, (y - 5.4) * 1.15, z).normalize();
      // Bias normal gently upward for realistic sky-lit tropical foliage shading
      v.y = Math.min(1, v.y + 0.35);
      v.normalize();
      norm.setXYZ(i, v.x, v.y, v.z);

      // Rich radial + vertical ambient occlusion (deep cool shade inside, golden-green sunlit top)
      const hNorm = THREE.MathUtils.clamp((y - 3.8) / 5.2, 0, 1);
      const rNorm = THREE.MathUtils.clamp(Math.hypot(x, z) / 5.2, 0, 1);
      const ao = 0.5 + hNorm * 0.42 + rNorm * 0.22;
      cols[i * 3] = ao * 0.98;
      cols[i * 3 + 1] = ao * 1.03;
      cols[i * 3 + 2] = ao * 0.9;
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    parts.push(g);
  }

  return mergeGeometriesFast(parts)!;
}

/** Build a natural tapered tropical trunk with primary boughs & UVs for furrowed bark. */
function buildBranchingTrunk(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const main = new THREE.CylinderGeometry(0.32, 0.62, 5.2, 7);
  main.translate(0, 2.6, 0);
  parts.push(main);

  const b1 = new THREE.CylinderGeometry(0.16, 0.28, 2.8, 5);
  b1.rotateZ(0.54);
  b1.translate(-0.85, 4.9, 0.25);
  parts.push(b1);

  const b2 = new THREE.CylinderGeometry(0.15, 0.27, 2.7, 5);
  b2.rotateZ(-0.5);
  b2.rotateY(0.75);
  b2.translate(0.8, 4.8, -0.35);
  parts.push(b2);

  const b3 = new THREE.CylinderGeometry(0.14, 0.24, 2.4, 5);
  b3.rotateX(0.5);
  b3.translate(0.15, 4.85, 0.78);
  parts.push(b3);

  return mergeGeometriesFast(parts)!;
}

/**
 * Build curved arched feathered Coconut / Royal Palm crown (10 arched frond cards
 * textured with 512px individual-leaflet alpha cutout!).
 */
function buildFeatheredPalmCrown(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const frondCount = 10;

  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.14;
    const upperTier = i % 2 === 0;

    // 4-segment gracefully arched ribbon plane per palm frond
    const g = new THREE.PlaneGeometry(2.35, 4.4, 1, 4);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      const px = pos.getX(k);
      // t = 0 at frond base, t = 1 at drooping tip
      const t = (pos.getY(k) + 2.2) / 4.4;
      const forward = t * 4.2;
      // Graceful parabolic palm arch: rises near crownshaft, arcs outward & droops at tip
      const archY = upperTier
        ? Math.sin(t * Math.PI * 0.85) * 1.45 - t * t * 0.95
        : Math.sin(t * Math.PI * 0.72) * 0.85 - t * t * 1.55;
      // Slight V-fold across frond width for realistic 3D sunlight catch
      const vFold = -Math.abs(px) * 0.16;
      pos.setXYZ(k, px, archY + vFold, forward);
    }
    g.computeVertexNormals();
    g.rotateY(angle);
    g.translate(0, 9.75, 0);

    const cols = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      const y = pos.getY(k);
      const ao = THREE.MathUtils.clamp(0.76 + (y - 8.5) * 0.14, 0.7, 1.1);
      cols[k * 3] = ao;
      cols[k * 3 + 1] = ao * 1.04;
      cols[k * 3 + 2] = ao * 0.92;
    }
    g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    parts.push(g);
  }

  return mergeGeometriesFast(parts)!;
}

export const VegetationLayer: React.FC<VegetationLayerProps> = ({
  boundaryFeature,
  vegetationFeatures,
  buildings,
  roads,
  waterFeatures,
  landmarks,
  visible,
}) => {
  const { broadleaf, palms } = useMemo(() => {
    if (!boundaryFeature) return { broadleaf: [], palms: [] };

    const extraExclusions: { x: number; z: number; radius: number }[] = [];
    for (const lm of landmarks) {
      if (
        lm.properties.osm_id === "way/1458957614" ||
        lm.properties.osm_id === "node/268789828"
      ) {
        if (lm.geometry.type === "Point") {
          const p = wgs84ToLocal(lm.geometry.coordinates[0], lm.geometry.coordinates[1]);
          extraExclusions.push({ x: p.x, z: p.z, radius: 18.5 });
        }
      }
    }

    return generateCampusVegetation(
      boundaryFeature,
      vegetationFeatures,
      buildings,
      roads,
      waterFeatures,
      extraExclusions
    );
  }, [boundaryFeature, vegetationFeatures, buildings, roads, waterFeatures, landmarks]);

  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const canopyRef = useRef<THREE.InstancedMesh>(null);
  const palmTrunkRef = useRef<THREE.InstancedMesh>(null);
  const palmCrownRef = useRef<THREE.InstancedMesh>(null);

  const assets = useMemo(() => {
    const trunk = buildBranchingTrunk();
    const canopy = buildLeafClusterCanopyGeometry();
    const palmTrunk = new THREE.CylinderGeometry(0.18, 0.36, 9.8, 6);
    palmTrunk.translate(0, 4.9, 0);
    const palmCrown = buildFeatheredPalmCrown();

    const leafTex = createBotanicalLeafClusterTexture();
    const palmTex = createFeatheredPalmFrondTexture();
    const barkTex = createBarkTexture();

    return { trunk, canopy, palmTrunk, palmCrown, leafTex, palmTex, barkTex };
  }, []);

  useEffect(() => {
    return () => {
      assets.trunk.dispose();
      assets.canopy.dispose();
      assets.palmTrunk.dispose();
      assets.palmCrown.dispose();
      assets.leafTex.dispose();
      assets.palmTex.dispose();
      assets.barkTex.dispose();
    };
  }, [assets]);

  useEffect(() => {
    if (!visible) return;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    if (trunkRef.current && canopyRef.current) {
      broadleaf.forEach((t, i) => {
        const hRatio = t.height / 10.2;
        dummy.position.set(t.x, 0, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.set(t.scale, hRatio, t.scale);
        dummy.updateMatrix();
        trunkRef.current!.setMatrixAt(i, dummy.matrix);
        canopyRef.current!.setMatrixAt(i, dummy.matrix);
        // Slightly lift brightness since alpha leaf texture carries natural mid-tone depth
        col.set(t.colorHex).multiplyScalar(1.22);
        canopyRef.current!.setColorAt(i, col);
      });
      trunkRef.current.instanceMatrix.needsUpdate = true;
      canopyRef.current.instanceMatrix.needsUpdate = true;
      if (canopyRef.current.instanceColor) {
        canopyRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (palmTrunkRef.current && palmCrownRef.current) {
      palms.forEach((p, i) => {
        const hRatio = p.height / 10.5;
        dummy.position.set(p.x, 0, p.z);
        dummy.rotation.set(0.05, p.rotY, 0.04);
        dummy.scale.set(p.scale, hRatio, p.scale);
        dummy.updateMatrix();
        palmTrunkRef.current!.setMatrixAt(i, dummy.matrix);
        palmCrownRef.current!.setMatrixAt(i, dummy.matrix);
        col.set(p.colorHex).multiplyScalar(1.25);
        palmCrownRef.current!.setColorAt(i, col);
      });
      palmTrunkRef.current.instanceMatrix.needsUpdate = true;
      palmCrownRef.current.instanceMatrix.needsUpdate = true;
      if (palmCrownRef.current.instanceColor) {
        palmCrownRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [broadleaf, palms, visible]);

  if (!visible) return null;

  return (
    <group name="vegetation-layer">
      {broadleaf.length > 0 && (
        <>
          <instancedMesh
            ref={trunkRef}
            args={[assets.trunk, undefined, broadleaf.length]}
            castShadow
            frustumCulled={false}
          >
            <meshStandardMaterial
              map={assets.barkTex}
              color="#7a6450"
              roughness={0.96}
            />
          </instancedMesh>
          <instancedMesh
            ref={canopyRef}
            args={[assets.canopy, undefined, broadleaf.length]}
            castShadow
            receiveShadow
            frustumCulled={false}
          >
            <meshStandardMaterial
              map={assets.leafTex}
              vertexColors
              alphaTest={0.42}
              roughness={0.86}
              metalness={0.0}
              side={THREE.DoubleSide}
            />
          </instancedMesh>
        </>
      )}
      {palms.length > 0 && (
        <>
          <instancedMesh
            ref={palmTrunkRef}
            args={[assets.palmTrunk, undefined, palms.length]}
            castShadow
            frustumCulled={false}
          >
            <meshStandardMaterial
              map={assets.barkTex}
              color="#9a8874"
              roughness={0.95}
            />
          </instancedMesh>
          <instancedMesh
            ref={palmCrownRef}
            args={[assets.palmCrown, undefined, palms.length]}
            castShadow
            receiveShadow
            frustumCulled={false}
          >
            <meshStandardMaterial
              map={assets.palmTex}
              vertexColors
              alphaTest={0.38}
              roughness={0.78}
              metalness={0.02}
              side={THREE.DoubleSide}
            />
          </instancedMesh>
        </>
      )}
    </group>
  );
};
