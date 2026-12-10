"use client";

import React from "react";
import { formatLatLon } from "@/lib/geo/projection";

interface BottomInfoStripProps {
  cursorGeo: { lat: number; lon: number; easting: number; northing: number } | null;
  metersPer100Px: number;
  altitudeM: number;
  fps: number;
  drawCalls: number;
  campusBuildingCount: number;
}

const NICE_SCALES = [10, 20, 50, 100, 200, 500, 1000, 2000];

export const BottomInfoStrip: React.FC<BottomInfoStripProps> = ({
  cursorGeo,
  metersPer100Px,
  altitudeM,
  fps,
  drawCalls,
  campusBuildingCount,
}) => {
  // Choose crisp metric scale bar width (between ~55 px and ~130 px)
  let scaleMeters = 100;
  for (const s of NICE_SCALES) {
    if (s >= metersPer100Px * 0.65) {
      scaleMeters = s;
      break;
    }
  }
  const barWidthPx = Math.max(
    44,
    Math.min(140, Math.round((scaleMeters / Math.max(1, metersPer100Px)) * 100))
  );
  const scaleLabel =
    scaleMeters >= 1000 ? `${scaleMeters / 1000} km` : `${scaleMeters} m`;

  return (
    <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-stone-300/80 bg-[#faf8f4]/92 px-3 py-1.5 text-[11px] text-stone-700 shadow-md backdrop-blur-md">
      {/* Live Reverse-Projected Cursor Coordinates */}
      <div className="flex items-center gap-3 font-mono">
        <span className="text-stone-900">
          {cursorGeo
            ? formatLatLon(cursorGeo.lat, cursorGeo.lon, 5)
            : "12.99154°N, 80.23372°E"}
        </span>
        {cursorGeo && (
          <span className="hidden text-stone-500 md:inline">
            UTM 44N · E {Math.round(cursorGeo.easting)} · N{" "}
            {Math.round(cursorGeo.northing)}
          </span>
        )}
      </div>

      {/* Dynamic Metric Scale Bar */}
      <div className="flex items-center gap-2">
        <div className="flex flex-col items-end">
          <div
            className="h-1.5 border-b-2 border-l-2 border-r-2 border-stone-800"
            style={{ width: `${barWidthPx}px` }}
          />
        </div>
        <span className="font-mono text-[10.5px] font-medium text-stone-800">
          {scaleLabel}
        </span>
      </div>

      {/* Measured Telemetry & Projection Provenance */}
      <div className="hidden items-center gap-3 text-[10.5px] text-stone-500 sm:flex">
        <span className="font-mono">Alt {altitudeM} m</span>
        <span className="font-mono">{campusBuildingCount} bldgs</span>
        <span className="font-mono text-stone-700">
          {fps > 0 ? `${fps} FPS` : "— FPS"} · {drawCalls} calls
        </span>
        <span className="hidden lg:inline">Data: © OpenStreetMap · IITM Maps</span>
      </div>
    </div>
  );
};
