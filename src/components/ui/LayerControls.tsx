"use client";

import React from "react";
import { Eye, Layers, Map as MapIcon, Sun, Tag, X } from "lucide-react";
import type {
  BasemapMode,
  LayerVisibility,
  LightingPreset,
  RenderMode,
} from "@/lib/geo/types";

interface LayerControlsProps {
  open: boolean;
  layers: LayerVisibility;
  onToggleOpen: () => void;
  onChange: (next: Partial<LayerVisibility>) => void;
}

export const LayerControls: React.FC<LayerControlsProps> = ({
  open,
  layers,
  onToggleOpen,
  onChange,
}) => {
  return (
    <div className="pointer-events-auto relative flex flex-col items-end gap-2">
      {/* Compact Trigger Button */}
      <button
        type="button"
        onClick={onToggleOpen}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[12px] font-medium shadow-md backdrop-blur-md transition-colors ${
          open
            ? "border-[#781f19] bg-[#781f19] text-white"
            : "border-stone-300/90 bg-[#faf8f4]/95 text-stone-800 hover:bg-white"
        }`}
      >
        <Layers className="h-3.5 w-3.5" />
        <span>Layers</span>
      </button>

      {open && (
        <div className="w-72 rounded-xl border border-stone-300/90 bg-[#faf8f4]/96 p-3.5 shadow-xl backdrop-blur-md">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11.5px] font-semibold uppercase tracking-wider text-stone-600">
              Map &amp; 3D Layers
            </span>
            <button
              type="button"
              onClick={onToggleOpen}
              className="rounded p-0.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700"
              aria-label="Close layer controls"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 3D Display Mode */}
          <div className="mb-3">
            <div className="mb-1 text-[10.5px] font-medium text-stone-500">
              Building Representation
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-stone-200/70 p-0.5">
              {(
                [
                  ["realistic", "Realistic 3D"],
                  ["footprints", "Footprints"],
                  ["confidence", "Accuracy"],
                ] as [RenderMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChange({ renderMode: mode })}
                  className={`rounded-md py-1 text-[10.5px] font-medium transition-colors ${
                    layers.renderMode === mode
                      ? "bg-white text-stone-900 shadow-sm"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {layers.renderMode === "confidence" && (
              <div className="mt-2 flex flex-wrap gap-2 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-[10px]">
                <span className="flex items-center gap-1 text-stone-700">
                  <span className="h-2 w-2 rounded-full bg-[#24875e]" /> Arch. Verified
                </span>
                <span className="flex items-center gap-1 text-stone-700">
                  <span className="h-2 w-2 rounded-full bg-[#3474b8]" /> Geo Verified
                </span>
                <span className="flex items-center gap-1 text-stone-700">
                  <span className="h-2 w-2 rounded-full bg-[#cc862e]" /> Estimated
                </span>
              </div>
            )}
          </div>

          {/* Licensed Reference Basemap */}
          <div className="mb-3">
            <div className="mb-1 flex items-center gap-1 text-[10.5px] font-medium text-stone-500">
              <MapIcon className="h-3 w-3" /> Reference Basemap (Licensed)
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-stone-200/70 p-0.5">
              {(
                [
                  ["none", "3D Terrain"],
                  ["carto_map", "OSM Map"],
                  ["sentinel2", "Sentinel-2"],
                ] as [BasemapMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChange({ basemap: mode })}
                  className={`rounded-md py-1 text-[10.5px] font-medium transition-colors ${
                    layers.basemap === mode
                      ? "bg-white text-stone-900 shadow-sm"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {layers.basemap !== "none" && (
              <div className="mt-1 text-[9.5px] text-stone-400">
                {layers.basemap === "sentinel2"
                  ? "Sentinel-2 cloudless by EOX (CC BY 4.0)"
                  : "© OpenStreetMap contributors (ODbL)"}
              </div>
            )}
          </div>

          {/* Atmosphere & Time-of-Day Lighting */}
          <div className="mb-3">
            <div className="mb-1 flex items-center gap-1 text-[10.5px] font-medium text-stone-500">
              <Sun className="h-3 w-3" /> Chennai Atmosphere
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-stone-200/70 p-0.5">
              {(
                [
                  ["daylight", "Daylight"],
                  ["golden", "Golden Hr"],
                  ["monsoon", "Monsoon"],
                ] as [LightingPreset, string][]
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChange({ lighting: preset })}
                  className={`rounded-md py-1 text-[10.5px] font-medium transition-colors ${
                    layers.lighting === preset
                      ? "bg-white text-stone-900 shadow-sm"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Core Scene Toggles */}
          <div className="mb-3 space-y-1.5 border-t border-stone-200/80 pt-2.5 text-[11.5px]">
            {(
              [
                ["roads", "Road & Footpath Network"],
                ["vegetation", "Forest & Vegetation Canopy"],
                ["water", "Lakes & Water Bodies"],
                ["surroundings", "Surrounding Chennai Context"],
                ["labels", "Building & Landmark Labels"],
                ["transparentBuildings", "Building Transparency (X-Ray)"],
              ] as [keyof LayerVisibility, string][]
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between py-0.5 text-stone-700 hover:text-stone-950"
              >
                <span className="flex items-center gap-1.5">
                  {key === "labels" && <Tag className="h-3 w-3 text-stone-400" />}
                  {key === "transparentBuildings" && (
                    <Eye className="h-3 w-3 text-stone-400" />
                  )}
                  {label}
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(layers[key])}
                  onChange={(e) => onChange({ [key]: e.target.checked })}
                  className="h-3.5 w-3.5 accent-[#781f19]"
                />
              </label>
            ))}
          </div>

          {/* Campus Functional Zones */}
          <div className="border-t border-stone-200/80 pt-2.5">
            <div className="mb-1.5 text-[10.5px] font-medium text-stone-500">
              Campus Zone Overlays
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ["academicZone", "Academic", "border-sky-300 bg-sky-50 text-sky-900"],
                  ["hostelZone", "Hostels", "border-amber-300 bg-amber-50 text-amber-900"],
                  ["residentialZone", "Residential", "border-emerald-300 bg-emerald-50 text-emerald-900"],
                ] as [keyof LayerVisibility, string, string][]
              ).map(([key, label, activeCls]) => {
                const active = Boolean(layers[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onChange({ [key]: !active })}
                    className={`rounded-lg border px-2 py-1 text-[10.5px] font-medium transition-colors ${
                      active
                        ? activeCls
                        : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
