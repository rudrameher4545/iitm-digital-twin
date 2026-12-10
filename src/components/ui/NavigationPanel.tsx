"use client";

import React, { useMemo } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  CornerDownRight,
  Footprints,
  Navigation,
  X,
} from "lucide-react";
import type { CatalogItem, ComputedRoute, TurnInstruction } from "@/lib/geo/types";

interface NavigationPanelProps {
  open: boolean;
  items: CatalogItem[];
  fromId: string;
  toId: string;
  route: ComputedRoute | null;
  activeTurnIndex: number | null;
  onChangeFrom: (id: string) => void;
  onChangeTo: (id: string) => void;
  onSwap: () => void;
  onClearRoute: () => void;
  onClose: () => void;
  onSelectTurn: (turn: TurnInstruction) => void;
}

const PRESET_ROUTES: [string, string, string][] = [
  ["Main Gate → Gajendra Circle", "Main Gate (IIT Madras)", "Gajendra Circle"],
  ["Central Library → Himalaya", "Central Library", "Himalaya Mess (Mega Mess II)"],
  ["Admin Block → Ganga Hostel", "Administrative Block", "Ganga Hostel"],
];

export const NavigationPanel: React.FC<NavigationPanelProps> = ({
  open,
  items,
  fromId,
  toId,
  route,
  activeTurnIndex,
  onChangeFrom,
  onChangeTo,
  onSwap,
  onClearRoute,
  onClose,
  onSelectTurn,
}) => {
  const routableItems = useMemo(
    () =>
      items
        .filter((i) => i.verification_category !== "unmapped")
        .sort((a, b) => a.name.localeCompare(b.name)),
    [items]
  );

  if (!open) return null;

  const formatDist = (m: number) =>
    m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`;

  return (
    <div className="pointer-events-auto flex max-h-[60vh] w-[calc(100vw-24px)] max-w-[348px] flex-col overflow-hidden rounded-xl border border-stone-300/90 bg-[#faf8f4]/96 shadow-xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-stone-200/80 px-3.5 py-2.5">
        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-stone-900">
          <Navigation className="h-3.5 w-3.5 text-[#781f19]" />
          Mapped Campus Path Navigation
        </span>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-0.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700"
          aria-label="Close navigation"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="space-y-2 border-b border-stone-200/80 px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <div className="flex-1 space-y-1.5">
            <select
              value={fromId}
              onChange={(e) => onChangeFrom(e.target.value)}
              aria-label="Starting location"
              className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-[12px] text-stone-800 focus:border-[#781f19] focus:outline-none"
            >
              <option value="">Choose starting point…</option>
              {routableItems.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name}
                </option>
              ))}
            </select>
            <select
              value={toId}
              onChange={(e) => onChangeTo(e.target.value)}
              aria-label="Destination location"
              className="w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-[12px] text-stone-800 focus:border-[#781f19] focus:outline-none"
            >
              <option value="">Choose destination…</option>
              {routableItems.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={onSwap}
            title="Swap start and destination"
            className="rounded-lg border border-stone-200 bg-white p-2 text-stone-600 hover:bg-stone-100"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 rotate-90" />
          </button>
        </div>

        {/* Quick Real-Campus Presets */}
        <div className="flex flex-wrap gap-1">
          {PRESET_ROUTES.map(([label, aName, bName]) => {
            const a = routableItems.find((i) => i.name === aName);
            const b = routableItems.find((i) => i.name === bName);
            if (!a || !b) return null;
            return (
              <button
                key={label}
                type="button"
                onClick={() => {
                  onChangeFrom(a.id);
                  onChangeTo(b.id);
                }}
                className="rounded-md border border-stone-200 bg-white px-2 py-0.5 text-[10.5px] text-stone-600 hover:border-[#781f19]/40 hover:text-[#781f19]"
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Route Summary & Turn-by-Turn Steps */}
      {route ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between bg-[#781f19]/6 px-3.5 py-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 text-[13px] font-bold text-[#781f19]">
                <Footprints className="h-4 w-4" />
                {formatDist(route.totalDistanceM)}
              </div>
              <div className="text-[12px] font-medium text-stone-700">
                ~{route.estimatedWalkMinutes} min walk
              </div>
            </div>
            <button
              type="button"
              onClick={onClearRoute}
              className="text-[11px] font-medium text-stone-500 hover:text-[#781f19]"
            >
              Clear
            </button>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto px-2.5 py-2">
            {route.turns.map((t) => {
              const active = activeTurnIndex === t.index;
              return (
                <button
                  key={t.index}
                  type="button"
                  onClick={() => onSelectTurn(t)}
                  className={`flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-[11.5px] transition-colors ${
                    active
                      ? "bg-[#781f19]/10 text-[#781f19]"
                      : "text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  <CornerDownRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b48b3e]" />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium leading-snug">{t.instruction}</div>
                    {t.distanceM > 0 && (
                      <div className="font-mono text-[10px] text-stone-400">
                        after {formatDist(t.distanceM)}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-start gap-1.5 border-t border-stone-200/80 bg-stone-50 px-3 py-2 text-[10px] leading-snug text-stone-500">
            <AlertCircle className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
            <span>{route.disclaimer}</span>
          </div>
        </div>
      ) : (
        <div className="px-3.5 py-3 text-[11.5px] text-stone-500">
          Select two verified campus locations to calculate a real walking route
          strictly along mapped OSM roads and pedestrian pathways.
        </div>
      )}
    </div>
  );
};
