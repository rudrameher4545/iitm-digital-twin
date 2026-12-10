"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Film } from "lucide-react";
import { localToGeo } from "@/lib/geo/projection";
import { computeCampusRoute } from "@/lib/geo/routing";
import {
  CINEMATIC_CHAPTERS,
  CINEMATIC_DURATION_SEC,
  getChapterForTime,
} from "@/lib/three/cinematicTour";
import { CampusScene } from "./scene/CampusScene";
import { OVERVIEW_POSITION, OVERVIEW_TARGET } from "./scene/CameraController";
import { SearchAndDirectory } from "./ui/SearchAndDirectory";
import { BuildingInspector } from "./ui/BuildingInspector";
import { NavigationPanel } from "./ui/NavigationPanel";
import { LayerControls } from "./ui/LayerControls";
import { SimulationPanel } from "./ui/SimulationPanel";
import { CinematicBar } from "./ui/CinematicBar";
import { CameraControls } from "./ui/CameraControls";
import { BottomInfoStrip } from "./ui/BottomInfoStrip";
import type {
  CameraMode,
  CameraTargetRequest,
  CampusDatasets,
  CatalogItem,
  CinematicState,
  LayerVisibility,
  TurnInstruction,
} from "@/lib/geo/types";

const INITIAL_LAYERS: LayerVisibility = {
  renderMode: "realistic",
  basemap: "none",
  lighting: "daylight",
  weather: "clear",
  roads: true,
  vegetation: true,
  water: true,
  surroundings: true,
  academicZone: false,
  hostelZone: false,
  residentialZone: false,
  labels: true,
  transparentBuildings: false,
};

export const CampusExplorer: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const reqIdRef = useRef(1);

  const [datasets, setDatasets] = useState<CampusDatasets | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [layers, setLayers] = useState<LayerVisibility>(INITIAL_LAYERS);
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [simOpen, setSimOpen] = useState(false);

  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [canRecord, setCanRecord] = useState(false);

  const seekIdRef = useRef(1);
  const [cinematicSeekRequest, setCinematicSeekRequest] = useState<{
    id: number;
    timeSec: number;
  } | null>(null);
  const [cinematic, setCinematic] = useState<CinematicState>({
    active: false,
    playing: false,
    loop: true,
    elapsed: 0,
    duration: CINEMATIC_DURATION_SEC,
    chapterTitle: CINEMATIC_CHAPTERS[0].title,
    chapterSubtitle: CINEMATIC_CHAPTERS[0].subtitle,
  });

  const [routeFromId, setRouteFromId] = useState("");
  const [routeToId, setRouteToId] = useState("");
  const [activeTurnIndex, setActiveTurnIndex] = useState<number | null>(null);

  const [cameraMode, setCameraMode] = useState<CameraMode>("aerial");
  const [cameraRequest, setCameraRequest] = useState<CameraTargetRequest | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [cursorGeo, setCursorGeo] = useState<{
    lat: number;
    lon: number;
    easting: number;
    northing: number;
  } | null>(null);
  const [telemetry, setTelemetry] = useState({
    azimuthDeg: 0,
    metersPer100Px: 200,
    altitudeM: 1480,
  });
  const [perf, setPerf] = useState({ fps: 0, drawCalls: 0, triangles: 0 });

  // Load all prepared GeoJSON/JSON datasets in parallel
  useEffect(() => {
    let cancelled = false;
    async function loadAll() {
      try {
        const urls = [
          "/data/campus-boundary.geojson",
          "/data/buildings.geojson",
          "/data/surroundings.geojson",
          "/data/roads.geojson",
          "/data/landmarks.geojson",
          "/data/vegetation.geojson",
          "/data/water.geojson",
          "/data/building-catalog.json",
          "/data/routing-graph.json",
        ];
        const responses = await Promise.all(urls.map((u) => fetch(u)));
        for (const r of responses) {
          if (!r.ok) throw new Error(`Failed loading ${r.url} (HTTP ${r.status})`);
        }
        const [
          boundary,
          buildings,
          surroundings,
          roads,
          landmarks,
          vegetation,
          water,
          catalog,
          routingGraph,
        ] = await Promise.all(responses.map((r) => r.json()));

        if (!cancelled) {
          setDatasets({
            boundary,
            buildings,
            surroundings,
            roads,
            landmarks,
            vegetation,
            water,
            catalog,
            routingGraph,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Failed to load GIS datasets");
        }
      }
    }
    loadAll();
    return () => {
      cancelled = true;
    };
  }, []);

  // Track browser fullscreen state & MediaRecorder support
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    setCanRecord(
      typeof window !== "undefined" &&
        typeof MediaRecorder !== "undefined" &&
        typeof HTMLCanvasElement !== "undefined" &&
        "captureStream" in HTMLCanvasElement.prototype
    );
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const stopRecordingIfActive = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  const handleToggleRecord = useCallback(() => {
    if (isRecording) {
      stopRecordingIfActive();
      return;
    }
    const canvas = canvasElRef.current;
    if (!canvas || typeof MediaRecorder === "undefined") return;
    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
        ? "video/webm;codecs=vp9"
        : "video/webm";
      const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 });
      recordedChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `iitm-digital-twin-${layers.lighting}-${layers.weather}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        setIsRecording(false);
      };
      recorderRef.current = rec;
      rec.start(250);
      setIsRecording(true);
    } catch {
      setIsRecording(false);
    }
  }, [isRecording, stopRecordingIfActive, layers.lighting, layers.weather]);

  const handleStartCinematic = useCallback(() => {
    setSelectedItem(null);
    setDirectoryOpen(false);
    setNavOpen(false);
    setLayersOpen(false);
    setSimOpen(false);
    seekIdRef.current += 1;
    setCinematicSeekRequest({ id: seekIdRef.current, timeSec: 0 });
    setCinematic((prev) => ({
      ...prev,
      active: true,
      playing: true,
      elapsed: 0,
      chapterTitle: CINEMATIC_CHAPTERS[0].title,
      chapterSubtitle: CINEMATIC_CHAPTERS[0].subtitle,
    }));
  }, []);

  const handleExitCinematic = useCallback(() => {
    stopRecordingIfActive();
    setCinematic((prev) => ({ ...prev, active: false, playing: false, elapsed: 0 }));
  }, [stopRecordingIfActive]);

  const handleCinematicTick = useCallback((elapsedSec: number) => {
    const ch = getChapterForTime(elapsedSec);
    setCinematic((prev) => ({
      ...prev,
      elapsed: elapsedSec,
      chapterTitle: ch.title,
      chapterSubtitle: ch.subtitle,
    }));
  }, []);

  const handleCinematicComplete = useCallback(() => {
    stopRecordingIfActive();
    setCinematic((prev) => ({ ...prev, playing: false }));
  }, [stopRecordingIfActive]);

  const handleCinematicSeek = useCallback((timeSec: number) => {
    seekIdRef.current += 1;
    setCinematicSeekRequest({ id: seekIdRef.current, timeSec });
    const ch = getChapterForTime(timeSec);
    setCinematic((prev) => ({
      ...prev,
      elapsed: timeSec,
      chapterTitle: ch.title,
      chapterSubtitle: ch.subtitle,
    }));
  }, []);

  // Allow Escape key to cleanly exit cinematic tour
  useEffect(() => {
    if (!cinematic.active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleExitCinematic();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cinematic.active, handleExitCinematic]);

  // Lookup helpers for clicking any 3D building (even unnamed campus structures!)
  const catalogById = useMemo(() => {
    const map = new Map<string, CatalogItem>();
    if (!datasets) return map;
    for (const item of datasets.catalog.items) {
      map.set(item.id, item);
    }
    return map;
  }, [datasets]);

  const buildingPropsById = useMemo(() => {
    const map = new Map<string, CampusDatasets["buildings"]["features"][number]["properties"]>();
    if (!datasets) return map;
    for (const f of datasets.buildings.features) {
      map.set(f.properties.id, f.properties);
    }
    return map;
  }, [datasets]);

  const focusItem = useCallback((item: CatalogItem, modeOverride?: CameraMode) => {
    const mode = modeOverride ?? cameraMode;
    reqIdRef.current += 1;
    const targetY = mode === "human" ? 4 : Math.min(18, (item.height_m || 6) * 0.45);
    const dist =
      mode === "human"
        ? 58
        : item.footprint_area_m2 && item.footprint_area_m2 > 3000
        ? 230
        : 175;
    setCameraRequest({
      id: reqIdRef.current,
      target: [item.local_x, targetY, item.local_z],
      distance: dist,
      polarAngle: mode === "human" ? 1.38 : 0.92,
      mode,
    });
  }, [cameraMode]);

  const handleSelectCatalogItem = useCallback(
    (item: CatalogItem) => {
      setSelectedItem(item);
      setLayersOpen(false);
      focusItem(item);
    },
    [focusItem]
  );

  const handleSelectBuilding = useCallback(
    (buildingId: string) => {
      const cat = catalogById.get(buildingId);
      if (cat) {
        handleSelectCatalogItem(cat);
        return;
      }
      // Unnamed OSM campus building — synthesize accurate inspector entry straight from GeoJSON properties
      const bp = buildingPropsById.get(buildingId);
      if (!bp) return;
      const synthetic: CatalogItem = {
        id: bp.id,
        type: "building",
        osm_id: bp.osm_id,
        name: bp.name,
        alt_names: bp.alt_names,
        category: bp.category,
        zone: bp.zone,
        hero_landmark: bp.hero_landmark,
        lat: bp.centroid_lat,
        lon: bp.centroid_lon,
        utm_easting: bp.utm_easting,
        utm_northing: bp.utm_northing,
        local_x: bp.local_x,
        local_z: bp.local_z,
        footprint_area_m2: bp.footprint_area_m2,
        levels: bp.levels,
        levels_verified: bp.levels_verified,
        height_m: bp.height_m,
        height_source: bp.height_source,
        height_assumption: bp.height_assumption,
        roof_shape: bp.roof_shape,
        roof_verified: bp.roof_verified,
        architectural_style: bp.architectural_style,
        verification_category: bp.verification_category,
        confidence_score: bp.confidence_score,
        official_map_grid: bp.official_map_grid,
        description:
          "Verified OpenStreetMap building footprint without a tagged name in OSM. Displayed with restrained footprint-based approximate massing.",
        photo: bp.photo,
        source_url: bp.source_url,
        source_date: bp.source_date,
        nearest_graph_node: 0,
        graph_snap_distance_m: 0,
      };
      handleSelectCatalogItem(synthetic);
    },
    [catalogById, buildingPropsById, handleSelectCatalogItem]
  );

  const handleSelectLandmark = useCallback(
    (landmarkId: string) => {
      const cat = catalogById.get(landmarkId);
      if (cat) handleSelectCatalogItem(cat);
    },
    [catalogById, handleSelectCatalogItem]
  );

  // Real-path A* Route Calculation
  const computedRoute = useMemo(() => {
    if (!datasets || !routeFromId || !routeToId) return null;
    const from = catalogById.get(routeFromId);
    const to = catalogById.get(routeToId);
    if (!from || !to) return null;
    return computeCampusRoute(datasets.routingGraph, from, to);
  }, [datasets, routeFromId, routeToId, catalogById]);

  // Smoothly frame route midpoint when a new route is computed
  useEffect(() => {
    if (!computedRoute || computedRoute.pathPoints.length < 2) return;
    setActiveTurnIndex(null);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of computedRoute.pathPoints) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const span = Math.max(240, Math.hypot(maxX - minX, maxZ - minZ));
    reqIdRef.current += 1;
    setCameraRequest({
      id: reqIdRef.current,
      target: [(minX + maxX) * 0.5, 4, (minZ + maxZ) * 0.5],
      distance: Math.min(2200, span * 1.15),
      polarAngle: 0.78,
      azimuthAngle: 0,
    });
  }, [computedRoute]);

  const handleRouteFrom = useCallback((item: CatalogItem) => {
    setRouteFromId(item.id);
    setNavOpen(true);
    setDirectoryOpen(false);
  }, []);

  const handleRouteTo = useCallback((item: CatalogItem) => {
    setRouteToId(item.id);
    setNavOpen(true);
    setDirectoryOpen(false);
  }, []);

  const handleSelectTurn = useCallback((turn: TurnInstruction) => {
    setActiveTurnIndex(turn.index);
    reqIdRef.current += 1;
    setCameraRequest({
      id: reqIdRef.current,
      target: [turn.localX, 2, turn.localZ],
      distance: 145,
      polarAngle: 0.88,
    });
  }, []);

  // Camera controls handlers
  const handleResetOverview = useCallback(() => {
    setCameraMode("aerial");
    reqIdRef.current += 1;
    setCameraRequest({
      id: reqIdRef.current,
      position: OVERVIEW_POSITION,
      target: OVERVIEW_TARGET,
      mode: "aerial",
    });
  }, []);

  const handleAlignNorth = useCallback(() => {
    reqIdRef.current += 1;
    const focusT: [number, number, number] = selectedItem
      ? [selectedItem.local_x, 4, selectedItem.local_z]
      : OVERVIEW_TARGET;
    setCameraRequest({
      id: reqIdRef.current,
      target: focusT,
      distance: selectedItem ? 240 : 1850,
      polarAngle: selectedItem ? 0.85 : 0.68,
      azimuthAngle: 0,
    });
  }, [selectedItem]);

  const handleToggleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      const next: CameraMode = prev === "aerial" ? "human" : "aerial";
      reqIdRef.current += 1;
      if (next === "human") {
        // Drop to street-level view near selected building or Gajendra Circle
        const anchor = selectedItem
          ? { x: selectedItem.local_x, z: selectedItem.local_z }
          : { x: -229, z: 105 }; // Gajendra Circle exact local metric coordinates
        setCameraRequest({
          id: reqIdRef.current,
          position: [anchor.x + 28, 7.5, anchor.z + 44],
          target: [anchor.x, 4.5, anchor.z],
          mode: "human",
        });
      } else {
        setCameraRequest({
          id: reqIdRef.current,
          position: OVERVIEW_POSITION,
          target: OVERVIEW_TARGET,
          mode: "aerial",
        });
      }
      return next;
    });
  }, [selectedItem]);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const lastHoverTs = useRef(0);
  const handleGroundHover = useCallback((x: number, z: number) => {
    const now = performance.now();
    if (now - lastHoverTs.current < 80) return;
    lastHoverTs.current = now;
    setCursorGeo(localToGeo(x, z));
  }, []);

  const handleGroundClick = useCallback((x: number, z: number) => {
    setCursorGeo(localToGeo(x, z));
  }, []);

  if (loadError) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#faf8f4] p-6 text-stone-800">
        <div className="max-w-md rounded-xl border border-rose-200 bg-white p-6 shadow-md">
          <h1 className="text-base font-semibold text-rose-800">
            Geospatial Dataset Load Error
          </h1>
          <p className="mt-2 text-sm text-stone-600">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!datasets) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#f3f0ea] text-stone-800">
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#781f19] border-t-transparent" />
          <span className="text-sm font-medium tracking-tight">
            Loading IIT Madras GIS datasets (EPSG:32644)…
          </span>
        </div>
        <p className="mt-2 text-xs text-stone-500">
          608.7 acres · OpenStreetMap vector footprints, roads, water &amp; vegetation
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-screen w-screen overflow-hidden bg-[#dce6ed] select-none"
    >
      {/* Fullscreen Interactive 3D Campus Viewport */}
      <CampusScene
        datasets={datasets}
        layers={layers}
        selectedId={selectedItem?.id ?? null}
        route={computedRoute}
        activeTurnIndex={activeTurnIndex}
        cameraRequest={cameraRequest}
        cameraMode={cameraMode}
        cinematicActive={cinematic.active}
        cinematicPlaying={cinematic.playing}
        cinematicLoop={cinematic.loop}
        cinematicSeekRequest={cinematicSeekRequest}
        onCinematicTick={handleCinematicTick}
        onCinematicComplete={handleCinematicComplete}
        onCinematicInterrupt={handleExitCinematic}
        onCanvasReady={(el) => {
          canvasElRef.current = el;
        }}
        onSelectBuilding={handleSelectBuilding}
        onSelectLandmark={handleSelectLandmark}
        onSelectCatalogItem={handleSelectCatalogItem}
        onGroundHover={handleGroundHover}
        onGroundClick={handleGroundClick}
        onTelemetry={setTelemetry}
        onPerf={setPerf}
      />

      {/* Top-Left Floating Search, Directory & Navigation Stack */}
      <div className="pointer-events-none fixed left-3 top-3 z-20 flex flex-col gap-2">
        <SearchAndDirectory
          items={datasets.catalog.items}
          selectedId={selectedItem?.id ?? null}
          directoryOpen={directoryOpen}
          navOpen={navOpen}
          onToggleDirectory={() => {
            setDirectoryOpen((o) => !o);
            setNavOpen(false);
          }}
          onToggleNav={() => {
            setNavOpen((o) => !o);
            setDirectoryOpen(false);
          }}
          onSelectItem={handleSelectCatalogItem}
        />

        <NavigationPanel
          open={navOpen}
          items={datasets.catalog.items}
          fromId={routeFromId}
          toId={routeToId}
          route={computedRoute}
          activeTurnIndex={activeTurnIndex}
          onChangeFrom={setRouteFromId}
          onChangeTo={setRouteToId}
          onSwap={() => {
            setRouteFromId(routeToId);
            setRouteToId(routeFromId);
          }}
          onClearRoute={() => {
            setRouteFromId("");
            setRouteToId("");
            setActiveTurnIndex(null);
          }}
          onClose={() => setNavOpen(false)}
          onSelectTurn={handleSelectTurn}
        />
      </div>

      {/* Top-Right Floating Simulation, Cinematic Tour, Layer Controls & Building Inspector */}
      <div className="pointer-events-none fixed right-3 top-3 z-20 flex flex-col items-end gap-2">
        <div className="flex items-start gap-2">
          {/* 26s Auto Cinematic Tour Trigger */}
          <button
            type="button"
            onClick={() =>
              cinematic.active ? handleExitCinematic() : handleStartCinematic()
            }
            className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[12px] font-medium shadow-md backdrop-blur-md transition-colors ${
              cinematic.active
                ? "border-[#781f19] bg-[#781f19] text-white"
                : "border-stone-300/90 bg-[#faf8f4]/95 text-stone-800 hover:bg-white"
            }`}
            title="Start 26-second Auto Cinematic Campus Flythrough"
          >
            <Film className="h-3.5 w-3.5" />
            <span>{cinematic.active ? "Stop Tour" : "Cinematic"}</span>
          </button>

          {/* Time-of-Day & Weather / Hailstorm Simulation Controls */}
          <SimulationPanel
            open={simOpen}
            lighting={layers.lighting}
            weather={layers.weather}
            onToggleOpen={() => {
              setSimOpen((o) => !o);
              setLayersOpen(false);
            }}
            onChangeLighting={(lighting) => setLayers((prev) => ({ ...prev, lighting }))}
            onChangeWeather={(weather) => setLayers((prev) => ({ ...prev, weather }))}
          />

          <LayerControls
            open={layersOpen}
            layers={layers}
            onToggleOpen={() => {
              setLayersOpen((o) => !o);
              setSimOpen(false);
            }}
            onChange={(patch) => setLayers((prev) => ({ ...prev, ...patch }))}
          />
        </div>

        <BuildingInspector
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onFocus={(item) => focusItem(item)}
          onRouteFrom={handleRouteFrom}
          onRouteTo={handleRouteTo}
        />
      </div>

      {/* 26-Second Auto Cinematic Video Player Overlay */}
      <CinematicBar
        cinematic={cinematic}
        isRecording={isRecording}
        canRecord={canRecord}
        onTogglePlay={() =>
          setCinematic((prev) => ({ ...prev, playing: !prev.playing }))
        }
        onRestart={() => {
          handleCinematicSeek(0);
          setCinematic((prev) => ({ ...prev, playing: true }));
        }}
        onToggleLoop={() =>
          setCinematic((prev) => ({ ...prev, loop: !prev.loop }))
        }
        onSeek={handleCinematicSeek}
        onToggleRecord={handleToggleRecord}
        onExit={handleExitCinematic}
      />

      {/* Bottom-Right Floating Camera Controls (shifts cleanly left of Inspector when open so there is zero overlap!) */}
      <div
        className={`pointer-events-none fixed bottom-14 z-20 transition-all duration-200 ${
          selectedItem ? "right-[366px]" : "right-3"
        }`}
      >
        <CameraControls
          azimuthDeg={telemetry.azimuthDeg}
          cameraMode={cameraMode}
          isFullscreen={isFullscreen}
          onAlignNorth={handleAlignNorth}
          onResetOverview={handleResetOverview}
          onToggleCameraMode={handleToggleCameraMode}
          onToggleFullscreen={handleToggleFullscreen}
        />
      </div>

      {/* Bottom Minimalist Geographic & Performance Info Strip */}
      <div className="pointer-events-none fixed bottom-3 left-3 right-3 z-20 flex justify-center sm:justify-start">
        <BottomInfoStrip
          cursorGeo={cursorGeo}
          metersPer100Px={telemetry.metersPer100Px}
          altitudeM={telemetry.altitudeM}
          fps={perf.fps}
          drawCalls={perf.drawCalls}
          campusBuildingCount={datasets.catalog.stats.total_campus_buildings}
        />
      </div>
    </div>
  );
};
