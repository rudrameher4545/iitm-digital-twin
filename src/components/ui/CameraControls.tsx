"use client";

import React from "react";
import {
  Compass,
  Maximize2,
  Minimize2,
  PersonStanding,
  Plane,
  RotateCcw,
} from "lucide-react";
import type { CameraMode } from "@/lib/geo/types";

interface CameraControlsProps {
  azimuthDeg: number;
  cameraMode: CameraMode;
  isFullscreen: boolean;
  onAlignNorth: () => void;
  onResetOverview: () => void;
  onToggleCameraMode: () => void;
  onToggleFullscreen: () => void;
}

export const CameraControls: React.FC<CameraControlsProps> = ({
  azimuthDeg,
  cameraMode,
  isFullscreen,
  onAlignNorth,
  onResetOverview,
  onToggleCameraMode,
  onToggleFullscreen,
}) => {
  return (
    <div className="pointer-events-auto flex flex-col gap-1.5">
      {/* Live Rotating North Compass (click to orient North-Up) */}
      <button
        type="button"
        onClick={onAlignNorth}
        title="Snap to North-Up orientation"
        className="group relative flex h-10 w-10 items-center justify-center rounded-xl border border-stone-300/90 bg-[#faf8f4]/95 shadow-md backdrop-blur-md hover:bg-white"
      >
        <div
          className="flex flex-col items-center transition-transform duration-100"
          style={{ transform: `rotate(${azimuthDeg}deg)` }}
        >
          <span className="text-[9px] font-bold leading-none text-[#781f19]">
            N
          </span>
          <Compass className="h-4 w-4 text-stone-700 group-hover:text-[#781f19]" />
        </div>
      </button>

      {/* Aerial vs Human-Scale Camera Mode */}
      <button
        type="button"
        onClick={onToggleCameraMode}
        title={
          cameraMode === "aerial"
            ? "Switch to Human-Scale Street Perspective"
            : "Return to Aerial Campus Perspective"
        }
        className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-md backdrop-blur-md transition-colors ${
          cameraMode === "human"
            ? "border-[#781f19] bg-[#781f19] text-white"
            : "border-stone-300/90 bg-[#faf8f4]/95 text-stone-700 hover:bg-white hover:text-stone-950"
        }`}
      >
        {cameraMode === "human" ? (
          <Plane className="h-4 w-4" />
        ) : (
          <PersonStanding className="h-4 w-4" />
        )}
      </button>

      {/* Reset Full Campus Overview */}
      <button
        type="button"
        onClick={onResetOverview}
        title="Reset to complete 608.7-acre campus overview"
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-300/90 bg-[#faf8f4]/95 text-stone-700 shadow-md backdrop-blur-md hover:bg-white hover:text-stone-950"
      >
        <RotateCcw className="h-4 w-4" />
      </button>

      {/* Fullscreen Toggle */}
      <button
        type="button"
        onClick={onToggleFullscreen}
        title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-300/90 bg-[#faf8f4]/95 text-stone-700 shadow-md backdrop-blur-md hover:bg-white hover:text-stone-950"
      >
        {isFullscreen ? (
          <Minimize2 className="h-4 w-4" />
        ) : (
          <Maximize2 className="h-4 w-4" />
        )}
      </button>
    </div>
  );
};
