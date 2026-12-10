"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import type { LightingPreset, WeatherMode } from "@/lib/geo/types";

interface WeatherAndSkyEffectsProps {
  lighting: LightingPreset;
  weather: WeatherMode;
}

function makeSeeded(seedInit: number) {
  let s = seedInit;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Starry midnight sky dome + glowing Moon for Night view. */
const NightCelestialDome: React.FC = () => {
  const starsGeom = useMemo(() => {
    const rand = makeSeeded(91827);
    const count = 1600;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(0.08 + rand() * 0.92); // upper hemisphere above horizon
      const r = 6400;
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const b = 0.65 + rand() * 0.35;
      const warm = rand() > 0.72;
      col[i * 3] = warm ? b : b * 0.86;
      col[i * 3 + 1] = b * 0.94;
      col[i * 3 + 2] = warm ? b * 0.82 : b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, []);

  useEffect(() => () => starsGeom.dispose(), [starsGeom]);

  return (
    <group name="night-celestial-dome">
      <points geometry={starsGeom}>
        <pointsMaterial
          size={16}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.92}
          depthWrite={false}
          fog={false}
        />
      </points>

      {/* Luminous Moon disc & soft atmospheric moonlight halo */}
      <group position={[-1450, 2150, -2400]}>
        <mesh>
          <sphereGeometry args={[95, 24, 24]} />
          <meshBasicMaterial color="#f2f6ff" fog={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[185, 20, 20]} />
          <meshBasicMaterial
            color="#8cb4e8"
            transparent
            opacity={0.18}
            depthWrite={false}
            fog={false}
          />
        </mesh>
      </group>
    </group>
  );
};

/**
 * Dynamic Camera-Centered 3D Precipitation System:
 * - rain: 2,200 wind-slanted rain streaks
 * - snow: 2,400 swirling 3D ice-crystal snowflakes
 * - hailstorm: 1,400 fast tumbling 3D faceted ice hailstones + 260 ground impact
 *              bounce/shatter bursts + 900 accumulated fallen hailstone pellets!
 */
const PrecipitationSystem: React.FC<{ weather: WeatherMode; isNight: boolean }> = ({
  weather,
  isNight,
}) => {
  const { camera } = useThree();
  const mainRef = useRef<THREE.InstancedMesh>(null);
  const bounceRef = useRef<THREE.InstancedMesh>(null);
  const groundHailRef = useRef<THREE.InstancedMesh>(null);
  const lightningRef = useRef<THREE.DirectionalLight>(null);

  const count = weather === "hailstorm" ? 1400 : weather === "snow" ? 2400 : 2200;
  const bounceCount = 260;
  const groundHailCount = 900;

  // Per-particle deterministic initial offsets, speeds & tumble phases
  const particles = useMemo(() => {
    const rand = makeSeeded(weather === "hailstorm" ? 55101 : weather === "snow" ? 44102 : 33103);
    const data = new Float32Array(count * 6); // x, y, z, speed, phase, scale
    const span = weather === "hailstorm" ? 220 : 260;
    const maxY = weather === "hailstorm" ? 150 : 140;
    for (let i = 0; i < count; i++) {
      data[i * 6 + 0] = (rand() - 0.5) * span;
      data[i * 6 + 1] = rand() * maxY;
      data[i * 6 + 2] = (rand() - 0.5) * span;
      data[i * 6 + 3] =
        weather === "hailstorm"
          ? 52 + rand() * 28
          : weather === "rain"
          ? 62 + rand() * 24
          : 5.5 + rand() * 5.0; // gentle snow fall speed
      data[i * 6 + 4] = rand() * Math.PI * 2;
      data[i * 6 + 5] =
        weather === "hailstorm"
          ? 0.75 + rand() * 1.15
          : weather === "snow"
          ? 0.7 + rand() * 1.0
          : 0.8 + rand() * 0.6;
    }
    return { data, span, maxY };
  }, [weather, count]);

  // Hailstone ground-impact bounce & ice-shatter splash ring pool
  const bounces = useMemo(() => {
    const rand = makeSeeded(77201);
    const data = new Float32Array(bounceCount * 5); // x, z, age, life, vx
    for (let i = 0; i < bounceCount; i++) {
      data[i * 5 + 0] = (rand() - 0.5) * 190;
      data[i * 5 + 1] = (rand() - 0.5) * 190;
      data[i * 5 + 2] = rand(); // normalized age 0..1
      data[i * 5 + 3] = 0.28 + rand() * 0.34; // bounce duration sec
      data[i * 5 + 4] = (rand() - 0.5) * 4.5;
    }
    return data;
  }, []);

  // Accumulated fallen hail pellets & frosty ice scatter on ground around camera
  const groundPellets = useMemo(() => {
    const rand = makeSeeded(88309);
    const data = new Float32Array(groundHailCount * 4); // x, z, scale, rot
    for (let i = 0; i < groundHailCount; i++) {
      data[i * 4 + 0] = (rand() - 0.5) * 210;
      data[i * 4 + 1] = (rand() - 0.5) * 210;
      data[i * 4 + 2] = 0.55 + rand() * 1.15;
      data[i * 4 + 3] = rand() * Math.PI * 2;
    }
    return data;
  }, []);

  const mainGeom = useMemo(() => {
    if (weather === "hailstorm") {
      return new THREE.IcosahedronGeometry(0.28, 0); // Crisp faceted tumbling 3D ice hailstones!
    }
    if (weather === "snow") {
      return new THREE.OctahedronGeometry(0.22, 0); // Sparkling 3D ice-crystal snowflakes!
    }
    // Rain: slim elongated raindrop streak
    return new THREE.CylinderGeometry(0.025, 0.035, 3.2, 4);
  }, [weather]);

  const bounceGeom = useMemo(() => new THREE.IcosahedronGeometry(0.2, 0), []);
  const pelletGeom = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(0.26, 0);
    g.scale(1.2, 0.45, 1.1);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      mainGeom.dispose();
    };
  }, [mainGeom]);

  useEffect(() => {
    return () => {
      bounceGeom.dispose();
      pelletGeom.dispose();
    };
  }, [bounceGeom, pelletGeom]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const flashTimer = useRef(3.2);
  const flashAge = useRef(1.0);

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    // Anchor precipitation volume ahead of camera (clamped to campus altitude)
    const lookDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const focusDist = Math.min(180, Math.max(45, camera.position.y * 0.9));
    const cx = camera.position.x + lookDir.x * focusDist;
    const cz = camera.position.z + lookDir.z * focusDist;

    // 1. Update main falling precipitation particles
    const mesh = mainRef.current;
    if (mesh) {
      const { data, span, maxY } = particles;
      const half = span * 0.5;
      const windX = weather === "hailstorm" ? 16 : weather === "rain" ? 7 : 3.2;
      const windZ = weather === "hailstorm" ? 10 : weather === "rain" ? 4 : 1.8;

      for (let i = 0; i < count; i++) {
        const idx = i * 6;
        let px = data[idx + 0];
        let py = data[idx + 1];
        let pz = data[idx + 2];
        const spd = data[idx + 3];
        const phase = data[idx + 4];
        const sc = data[idx + 5];

        py -= spd * delta;
        if (weather === "snow") {
          px += (windX + Math.sin(t * 1.6 + phase) * 3.8) * delta;
          pz += (windZ + Math.cos(t * 1.3 + phase) * 3.2) * delta;
        } else {
          px += windX * delta;
          pz += windZ * delta;
        }

        if (py < 0.35) py += maxY;
        if (px > half) px -= span;
        if (px < -half) px += span;
        if (pz > half) pz -= span;
        if (pz < -half) pz += span;

        data[idx + 0] = px;
        data[idx + 1] = py;
        data[idx + 2] = pz;

        dummy.position.set(cx + px, py, cz + pz);
        if (weather === "rain") {
          dummy.rotation.set(0.11, 0, -0.14);
          dummy.scale.set(1, sc, 1);
        } else if (weather === "hailstorm") {
          dummy.rotation.set(t * 7.5 + phase, t * 5.2 + phase, t * 4.1);
          dummy.scale.setScalar(sc);
        } else {
          dummy.rotation.set(t * 1.4 + phase, t * 1.8 + phase, t * 0.9);
          dummy.scale.setScalar(sc);
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Update hailstone ground-impact bounce & ice-shatter bursts!
    if (weather === "hailstorm" && bounceRef.current) {
      const bm = bounceRef.current;
      for (let i = 0; i < bounceCount; i++) {
        const idx = i * 5;
        let age = bounces[idx + 2] + delta / bounces[idx + 3];
        if (age >= 1) age -= 1;
        bounces[idx + 2] = age;

        const bx = cx + bounces[idx + 0] + bounces[idx + 4] * age * 0.65;
        const bz = cz + bounces[idx + 1] + bounces[idx + 4] * age * 0.4;
        // Parabolic upward ice-rebound arc on ground/roof impact!
        const by = 0.55 + Math.sin(age * Math.PI) * 2.6;
        const sc = (1 - age * 0.65) * 1.15;

        dummy.position.set(bx, by, bz);
        dummy.rotation.set(age * 11, age * 9, age * 7);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        bm.setMatrixAt(i, dummy.matrix);
      }
      bm.instanceMatrix.needsUpdate = true;
    }

    // 3. Snap accumulated ground hailstone scatter cleanly onto a world grid near the camera
    if (weather === "hailstorm" && groundHailRef.current) {
      const gm = groundHailRef.current;
      const snapX = Math.round(cx / 30) * 30;
      const snapZ = Math.round(cz / 30) * 30;
      for (let i = 0; i < groundHailCount; i++) {
        const idx = i * 4;
        dummy.position.set(snapX + groundPellets[idx + 0], 0.52, snapZ + groundPellets[idx + 1]);
        dummy.rotation.set(0, groundPellets[idx + 3], 0);
        dummy.scale.setScalar(groundPellets[idx + 2]);
        dummy.updateMatrix();
        gm.setMatrixAt(i, dummy.matrix);
      }
      gm.instanceMatrix.needsUpdate = true;
    }

    // 4. Dramatic double-pulse storm lightning flashes during Hailstorm (and subtle during Rain)
    if (lightningRef.current) {
      if (weather === "hailstorm" || weather === "rain") {
        flashTimer.current -= delta;
        if (flashTimer.current <= 0) {
          flashAge.current = 0;
          flashTimer.current = weather === "hailstorm" ? 4.2 + Math.random() * 4.5 : 8.5 + Math.random() * 7;
        }
        flashAge.current += delta;
        const a = flashAge.current;
        let intensity = 0;
        if (a < 0.09) intensity = Math.sin((a / 0.09) * Math.PI);
        else if (a > 0.14 && a < 0.24) intensity = Math.sin(((a - 0.14) / 0.1) * Math.PI) * 0.72;
        lightningRef.current.intensity = intensity * (weather === "hailstorm" ? 3.8 : 1.6);
      } else {
        lightningRef.current.intensity = 0;
      }
    }
  });

  if (weather === "clear") return null;

  return (
    <group name="weather-precipitation-system">
      {/* Main falling rain / snow / ice hailstones */}
      <instancedMesh ref={mainRef} args={[mainGeom, undefined, count]} frustumCulled={false}>
        {weather === "hailstorm" ? (
          <meshStandardMaterial
            color="#edf8ff"
            emissive="#a8d8f8"
            emissiveIntensity={isNight ? 0.55 : 0.25}
            roughness={0.1}
            metalness={0.18}
          />
        ) : weather === "snow" ? (
          <meshStandardMaterial
            color="#ffffff"
            emissive="#d6ebff"
            emissiveIntensity={isNight ? 0.52 : 0.22}
            roughness={0.4}
          />
        ) : (
          <meshBasicMaterial
            color={isNight ? "#9ab8d6" : "#d6e6f2"}
            transparent
            opacity={isNight ? 0.42 : 0.52}
            depthWrite={false}
          />
        )}
      </instancedMesh>

      {/* Hailstorm ground-impact bouncing ice fragments */}
      {weather === "hailstorm" && (
        <>
          <instancedMesh
            ref={bounceRef}
            args={[bounceGeom, undefined, bounceCount]}
            frustumCulled={false}
          >
            <meshStandardMaterial
              color="#ffffff"
              emissive="#ccebff"
              emissiveIntensity={0.48}
              roughness={0.12}
              metalness={0.15}
            />
          </instancedMesh>

          {/* Fallen icy hailstones carpeting roads, lawns & courtyards */}
          <instancedMesh
            ref={groundHailRef}
            args={[pelletGeom, undefined, groundHailCount]}
            frustumCulled={false}
          >
            <meshStandardMaterial
              color="#eef8ff"
              emissive="#b6daf2"
              emissiveIntensity={isNight ? 0.35 : 0.12}
              roughness={0.22}
              metalness={0.1}
            />
          </instancedMesh>
        </>
      )}

      {/* Subtle icy frost / snow ground glaze across campus during Snow or Hailstorm */}
      {(weather === "snow" || weather === "hailstorm") && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-110, 0.26, -50]} receiveShadow>
          <circleGeometry args={[1750, 48]} />
          <meshStandardMaterial
            color={weather === "snow" ? "#eef6fc" : "#dcecf8"}
            transparent
            opacity={weather === "snow" ? 0.36 : 0.22}
            roughness={weather === "snow" ? 0.85 : 0.28}
            metalness={weather === "hailstorm" ? 0.16 : 0.02}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Storm Lightning Flash Directional Light */}
      <directionalLight
        ref={lightningRef}
        position={[400, 1800, 300]}
        intensity={0}
        color="#c8e4ff"
      />
    </group>
  );
};

export const WeatherAndSkyEffects: React.FC<WeatherAndSkyEffectsProps> = ({
  lighting,
  weather,
}) => {
  return (
    <group name="weather-and-sky-effects">
      {lighting === "night" && <NightCelestialDome />}
      <PrecipitationSystem weather={weather} isNight={lighting === "night"} />
    </group>
  );
};
