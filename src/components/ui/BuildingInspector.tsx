"use client";

import React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Info,
  MapPin,
  Navigation,
  Ruler,
  X,
} from "lucide-react";
import { formatLatLon } from "@/lib/geo/projection";
import type { CatalogItem, VerificationCategory } from "@/lib/geo/types";

interface BuildingInspectorProps {
  item: CatalogItem | null;
  onClose: () => void;
  onFocus: (item: CatalogItem) => void;
  onRouteFrom: (item: CatalogItem) => void;
  onRouteTo: (item: CatalogItem) => void;
}

const VERIFICATION_BADGES: Record<
  VerificationCategory,
  { label: string; className: string }
> = {
  verified_architectural: {
    label: "Verified Architectural",
    className: "border-emerald-300 bg-emerald-50 text-emerald-800",
  },
  verified_geographic: {
    label: "Verified Geographic",
    className: "border-sky-300 bg-sky-50 text-sky-800",
  },
  estimated_geometry: {
    label: "Estimated Geometry",
    className: "border-amber-300 bg-amber-50 text-amber-800",
  },
  unmapped: {
    label: "Unmapped / Disclosed",
    className: "border-rose-300 bg-rose-50 text-rose-800",
  },
};

export const BuildingInspector: React.FC<BuildingInspectorProps> = ({
  item,
  onClose,
  onFocus,
  onRouteFrom,
  onRouteTo,
}) => {
  if (!item) return null;

  const badge = VERIFICATION_BADGES[item.verification_category];
  const confPct = Math.round(item.confidence_score * 100);

  return (
    <aside className="pointer-events-auto flex max-h-[calc(100vh-230px)] w-[calc(100vw-72px)] max-w-[348px] flex-col overflow-hidden rounded-xl border border-stone-300/90 bg-[#faf8f4]/96 shadow-xl backdrop-blur-md sm:max-h-[calc(100vh-140px)] sm:w-[348px]">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-stone-200/80 px-4 py-3">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <span className="rounded bg-stone-200/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-stone-700">
              {item.category.replace("_", " ")}
            </span>
            <span className="text-[10.5px] font-medium text-stone-500">
              {item.zone}
            </span>
            {item.official_map_grid && (
              <span className="rounded bg-[#781f19]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#781f19]">
                Map {item.official_map_grid}
              </span>
            )}
          </div>
          <h2 className="text-[15px] font-semibold leading-snug text-stone-900">
            {item.name}
          </h2>
          {item.alt_names.length > 0 && (
            <p className="mt-0.5 text-[11px] text-stone-500">
              Also: {item.alt_names.join(" · ")}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-800"
          aria-label="Close inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="space-y-3 overflow-y-auto px-4 py-3 text-[12px]">
        {/* Verification & Confidence Indicator */}
        <div className="rounded-lg border border-stone-200 bg-white p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${badge.className}`}
            >
              {item.verification_category === "unmapped" ? (
                <AlertTriangle className="h-3 w-3" />
              ) : (
                <CheckCircle2 className="h-3 w-3" />
              )}
              {badge.label}
            </span>
            <span className="font-mono text-[11px] font-semibold text-stone-700">
              {confPct}% confidence
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
            <div
              className={`h-full rounded-full ${
                confPct >= 85
                  ? "bg-emerald-600"
                  : confPct >= 70
                  ? "bg-sky-600"
                  : confPct >= 50
                  ? "bg-amber-500"
                  : "bg-rose-500"
              }`}
              style={{ width: `${confPct}%` }}
            />
          </div>
        </div>

        {/* Licensed Reference Photograph (Wikimedia Commons CC/PD only) */}
        {item.photo && (
          <div className="overflow-hidden rounded-lg border border-stone-200 bg-stone-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.photo.thumb_url}
              alt={item.name}
              className="h-40 w-full object-cover"
              loading="lazy"
            />
            <div className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 text-[10px] text-stone-500">
              <span className="truncate">
                Photo: {item.photo.artist || "Wikimedia Commons"} ·{" "}
                <strong className="font-medium text-stone-700">
                  {item.photo.license}
                </strong>
              </span>
              <a
                href={item.photo.description_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-0.5 text-[#781f19] hover:underline"
              >
                Source <ExternalLink className="h-2.5 w-2.5" />
              </a>
            </div>
          </div>
        )}

        {/* Description / Unmapped Disclosure */}
        {item.description && (
          <p className="leading-relaxed text-stone-700">{item.description}</p>
        )}

        {/* Real Geographic Coordinates */}
        <div className="rounded-lg border border-stone-200 bg-white p-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-stone-500">
            <MapPin className="h-3 w-3 text-[#781f19]" />
            Geographic Coordinates
          </div>
          <div className="grid grid-cols-1 gap-1 font-mono text-[11px] text-stone-800">
            <div className="flex justify-between">
              <span className="text-stone-500">WGS84</span>
              <span>{formatLatLon(item.lat, item.lon, 6)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-500">UTM 44N</span>
              <span>
                E {item.utm_easting.toFixed(1)} · N {item.utm_northing.toFixed(1)}
              </span>
            </div>
          </div>
        </div>

        {/* Dimensions & Geometry Provenance */}
        {item.type === "building" && (
          <div className="rounded-lg border border-stone-200 bg-white p-2.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-stone-500">
              <Ruler className="h-3 w-3 text-[#781f19]" />
              Structural Geometry
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11.5px]">
              <div>
                <div className="text-[10px] text-stone-400">Footprint Area</div>
                <div className="font-mono font-medium text-stone-800">
                  {item.footprint_area_m2
                    ? `${Math.round(item.footprint_area_m2).toLocaleString()} m²`
                    : "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-stone-400">
                  Storeys ({item.levels_verified ? "Verified" : "Est."})
                </div>
                <div className="font-mono font-medium text-stone-800">
                  {item.levels ?? "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-stone-400">
                  Height ({item.height_source === "osm_height" ? "Verified" : "Derived/Est."})
                </div>
                <div className="font-mono font-medium text-stone-800">
                  {item.height_m ? `${item.height_m} m` : "—"}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-stone-400">
                  Roof ({item.roof_verified ? "Verified" : "Est."})
                </div>
                <div className="capitalize font-medium text-stone-800">
                  {item.roof_shape?.replace("_", " ") ?? "—"}
                </div>
              </div>
            </div>
            {item.height_assumption && (
              <div className="mt-2 flex items-start gap-1.5 rounded bg-stone-50 p-2 text-[10.5px] leading-snug text-stone-600">
                <Info className="mt-0.5 h-3 w-3 shrink-0 text-stone-400" />
                <span>{item.height_assumption}</span>
              </div>
            )}
          </div>
        )}

        {/* Provenance Source Link */}
        <div className="flex items-center justify-between text-[10.5px] text-stone-500">
          <span>
            ID: <span className="font-mono">{item.osm_id || item.id}</span> ·{" "}
            {item.source_date}
          </span>
          <a
            href={item.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#781f19] hover:underline"
          >
            Inspect Source <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Action Footer */}
      <div className="grid grid-cols-3 gap-1.5 border-t border-stone-200/80 bg-stone-50/90 px-3 py-2.5">
        <button
          type="button"
          onClick={() => onFocus(item)}
          className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-[11px] font-medium text-stone-800 hover:bg-stone-100"
        >
          <Crosshair className="h-3.5 w-3.5" /> Focus
        </button>
        <button
          type="button"
          onClick={() => onRouteFrom(item)}
          className="inline-flex items-center justify-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-[11px] font-medium text-stone-800 hover:bg-stone-100"
        >
          <Navigation className="h-3.5 w-3.5 text-emerald-700" /> From
        </button>
        <button
          type="button"
          onClick={() => onRouteTo(item)}
          className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#781f19] px-2 py-1.5 text-[11px] font-medium text-white hover:bg-[#5e1712]"
        >
          <Navigation className="h-3.5 w-3.5" /> Route To
        </button>
      </div>
    </aside>
  );
};
