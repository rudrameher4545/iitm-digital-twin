"use client";

import React from "react";
import {
  CloudHail,
  CloudLightning,
  CloudRain,
  Moon,
  Snowflake,
  Sun,
  Sunset,
  X,
} from "lucide-react";
import type { LightingPreset, WeatherMode } from "@/lib/geo/types";

interface SimulationPanelProps {
  open: boolean;
  lighting: LightingPreset;
  weather: WeatherMode;
  onToggleOpen: () => void;
  onChangeLighting: (lighting: LightingPreset) => void;
  onChangeWeather: (weather: WeatherMode) => void;
}

export const SimulationPanel: React.FC<SimulationPanelProps> = ({
  open,
  lighting,
  weather,
  onToggleOpen,
  onChangeLighting,
  onChangeWeather,
}) => {
  const isSimActive = lighting !== "daylight" || weather !== "clear";

  return (
    <div className="pointer-events-auto relative flex flex-col items-end gap-2">
      <button
        type="button"
        onClick={onToggleOpen}
        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[12px] font-medium shadow-md backdrop-blur-md transition-colors ${
          open || isSimActive
            ? "border-[#781f19] bg-[#781f19] text-white"
            : "border-stone-300/90 bg-[#faf8f4]/95 text-stone-800 hover:bg-white"
        }`}
        title="Time-of-day & Weather Simulation (Day, Evening, Night, Rain, Snow/Ice, Hailstorm)"
      >
        {weather === "hailstorm" ? (
          <CloudHail className="h-3.5 w-3.5" />
        ) : weather === "snow" ? (
          <Snowflake className="h-3.5 w-3.5" />
        ) : weather === "rain" ? (
          <CloudRain className="h-3.5 w-3.5" />
        ) : lighting === "night" ? (
          <Moon className="h-3.5 w-3.5" />
        ) : lighting === "evening" ? (
          <Sunset className="h-3.5 w-3.5" />
        ) : (
          <CloudLightning className="h-3.5 w-3.5" />
        )}
        <span>Simulate</span>
      </button>

      {open && (
        <div className="w-76 rounded-xl border border-stone-300/90 bg-[#faf8f4]/96 p-3.5 shadow-xl backdrop-blur-md">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11.5px] font-semibold uppercase tracking-wider text-stone-600">
              Time &amp; Weather Simulation
            </span>
            <button
              type="button"
              onClick={onToggleOpen}
              className="rounded p-0.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700"
              aria-label="Close simulation controls"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Time of Day */}
          <div className="mb-3">
            <div className="mb-1.5 text-[10.5px] font-medium text-stone-500">
              Time of Day View
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-stone-200/70 p-0.5">
              {(
                [
                  ["daylight", "Day", Sun],
                  ["evening", "Evening", Sunset],
                  ["night", "Night", Moon],
                ] as [LightingPreset, string, React.FC<{ className?: string }>][]
              ).map(([preset, label, Icon]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeLighting(preset)}
                  className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-[11px] font-medium transition-colors ${
                    lighting === preset
                      ? "bg-white text-stone-900 shadow-sm"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Weather & Ice/Hailstorm Simulation */}
          <div className="mb-3">
            <div className="mb-1.5 text-[10.5px] font-medium text-stone-500">
              Weather &amp; Ice Fall Simulation
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ["clear", "Clear Sky", Sun, "Normal Chennai sky"],
                  ["rain", "Monsoon Rain", CloudRain, "Wet roads & rain streaks"],
                  ["snow", "Snow / Ice", Snowflake, "Falling ice crystals & frost"],
                  ["hailstorm", "Hailstorm Ice", CloudHail, "Heavy falling & bouncing hail"],
                ] as [WeatherMode, string, React.FC<{ className?: string }>, string][]
              ).map(([mode, label, Icon, desc]) => {
                const active = weather === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeWeather(mode)}
                    className={`flex flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? "border-[#781f19] bg-[#781f19]/10 text-[#5c1611]"
                        : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 text-[11.5px] font-semibold">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      {label}
                    </span>
                    <span className="mt-0.5 text-[9.5px] text-stone-500">{desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick 1-Click Combined Scene Presets */}
          <div className="border-t border-stone-200/80 pt-2.5">
            <div className="mb-1.5 text-[10.5px] font-medium text-stone-500">
              Quick Presets
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["Day Hailstorm", "daylight", "hailstorm"],
                  ["Night Hailstorm", "night", "hailstorm"],
                  ["Evening Snow", "evening", "snow"],
                  ["Starry Night", "night", "clear"],
                  ["Reset Clear Day", "daylight", "clear"],
                ] as [string, LightingPreset, WeatherMode][]
              ).map(([title, l, w]) => (
                <button
                  key={title}
                  type="button"
                  onClick={() => {
                    onChangeLighting(l);
                    onChangeWeather(w);
                  }}
                  className="rounded-md border border-stone-200 bg-white px-2 py-1 text-[10px] font-medium text-stone-700 hover:border-stone-300 hover:bg-stone-100"
                >
                  {title}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
