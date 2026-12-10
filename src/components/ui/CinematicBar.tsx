"use client";

import React from "react";
import {
  Film,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Square,
  Video,
  X,
} from "lucide-react";
import type { CinematicState } from "@/lib/geo/types";

interface CinematicBarProps {
  cinematic: CinematicState;
  isRecording: boolean;
  canRecord: boolean;
  onTogglePlay: () => void;
  onRestart: () => void;
  onToggleLoop: () => void;
  onSeek: (timeSec: number) => void;
  onToggleRecord: () => void;
  onExit: () => void;
}

function fmtSec(s: number): string {
  const clamped = Math.max(0, Math.round(s));
  const mm = Math.floor(clamped / 60);
  const ss = clamped % 60;
  return `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

export const CinematicBar: React.FC<CinematicBarProps> = ({
  cinematic,
  isRecording,
  canRecord,
  onTogglePlay,
  onRestart,
  onToggleLoop,
  onSeek,
  onToggleRecord,
  onExit,
}) => {
  if (!cinematic.active) return null;

  const pct = Math.min(100, Math.max(0, (cinematic.elapsed / cinematic.duration) * 100));

  return (
    <>
      {/* Subtle top & bottom cinema vignette frames */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 h-14 bg-gradient-to-b from-black/35 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-20 bg-gradient-to-t from-black/40 to-transparent" />

      {/* Floating Minimalist Cinematic Video Player Bar */}
      <div className="pointer-events-auto fixed bottom-14 left-1/2 z-30 w-[min(92vw,540px)] -translate-x-1/2 rounded-2xl border border-stone-300/80 bg-[#faf8f4]/94 px-4 py-2.5 shadow-2xl backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#781f19] text-white">
              <Film className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-[12px] font-semibold text-stone-900">
                {cinematic.chapterTitle}
              </div>
              <div className="truncate text-[10px] text-stone-500">
                {cinematic.chapterSubtitle}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#781f19] text-white hover:bg-[#5e1712]"
              title={cinematic.playing ? "Pause Cinematic" : "Play Cinematic"}
            >
              {cinematic.playing ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
              title="Restart 26s Tour"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleLoop}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-colors ${
                cinematic.loop
                  ? "border-[#781f19] bg-[#781f19]/10 text-[#781f19]"
                  : "border-stone-200 bg-white text-stone-500 hover:bg-stone-100"
              }`}
              title={cinematic.loop ? "Looping On" : "Looping Off"}
            >
              <Repeat className="h-3.5 w-3.5" />
            </button>

            {canRecord && (
              <button
                type="button"
                onClick={onToggleRecord}
                className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10.5px] font-medium transition-colors ${
                  isRecording
                    ? "border-rose-600 bg-rose-600 text-white"
                    : "border-stone-200 bg-white text-stone-700 hover:bg-stone-100"
                }`}
                title="Record & Download Cinematic Tour as .webm Video"
              >
                {isRecording ? (
                  <>
                    <Square className="h-2.5 w-2.5 fill-current" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Video className="h-3 w-3" />
                    <span className="hidden sm:inline">Save Video</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onExit}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-500 hover:bg-stone-100 hover:text-stone-900"
              title="Exit Cinematic View"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Scrubbable Timeline Progress Bar */}
        <div className="mt-2 flex items-center gap-2.5">
          <span className="font-mono text-[10px] text-stone-600">
            {fmtSec(cinematic.elapsed)}
          </span>
          <input
            type="range"
            min={0}
            max={cinematic.duration}
            step={0.1}
            value={cinematic.elapsed}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Cinematic timeline scrubber"
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-stone-200 accent-[#781f19]"
            style={{
              background: `linear-gradient(to right, #781f19 ${pct}%, #e5e2dc ${pct}%)`,
            }}
          />
          <span className="font-mono text-[10px] text-stone-500">
            {fmtSec(cinematic.duration)}
          </span>
        </div>
      </div>
    </>
  );
};
