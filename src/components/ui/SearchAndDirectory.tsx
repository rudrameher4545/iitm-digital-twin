"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Compass,
  FolderTree,
  Navigation,
  Search,
  X,
} from "lucide-react";
import type { CatalogItem } from "@/lib/geo/types";

interface SearchAndDirectoryProps {
  items: CatalogItem[];
  selectedId: string | null;
  directoryOpen: boolean;
  navOpen: boolean;
  onToggleDirectory: () => void;
  onToggleNav: () => void;
  onSelectItem: (item: CatalogItem) => void;
}

const VERIF_DOT: Record<string, string> = {
  verified_architectural: "bg-emerald-600",
  verified_geographic: "bg-sky-600",
  estimated_geometry: "bg-amber-600",
  unmapped: "bg-rose-600",
};

const QUICK_PICKS = [
  "Gajendra Circle",
  "Main Gate (IIT Madras)",
  "Administrative Block",
  "Central Library",
  "New Academic Complex 1 (NAC-1)",
  "Himalaya Mess (Mega Mess II)",
  "Open Air Theatre (OAT)",
  "Ganga Hostel",
];

export const SearchAndDirectory: React.FC<SearchAndDirectoryProps> = ({
  items,
  selectedId,
  directoryOpen,
  navOpen,
  onToggleDirectory,
  onToggleNav,
  onSelectItem,
}) => {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [openGroup, setOpenGroup] = useState<string>("Landmarks & Gates");

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return items
      .filter((item) => {
        if (item.name.toLowerCase().includes(q)) return true;
        if (item.alt_names.some((a) => a.toLowerCase().includes(q))) return true;
        if (item.category.toLowerCase().includes(q)) return true;
        if (item.zone.toLowerCase().includes(q)) return true;
        return false;
      })
      .slice(0, 14);
  }, [items, query]);

  const groups = useMemo(() => {
    const map: Record<string, CatalogItem[]> = {
      "Landmarks & Gates": [],
      "Academic & Research": [],
      "Hostels & Dining": [],
      "Sports, Nature & Water": [],
      "Residential & Campus Services": [],
      "Post-2021 Unmapped Disclosures": [],
    };
    for (const item of items) {
      if (item.verification_category === "unmapped") {
        map["Post-2021 Unmapped Disclosures"].push(item);
      } else if (
        item.category === "gate" ||
        item.category === "monument" ||
        item.category === "administrative" ||
        item.category === "library" ||
        item.category === "landmark"
      ) {
        map["Landmarks & Gates"].push(item);
      } else if (item.category === "academic" || item.category === "research") {
        map["Academic & Research"].push(item);
      } else if (
        item.category === "hostel" ||
        item.category === "dining" ||
        item.category === "student_facility"
      ) {
        map["Hostels & Dining"].push(item);
      } else if (
        item.category === "sports" ||
        item.category === "nature" ||
        item.category === "water"
      ) {
        map["Sports, Nature & Water"].push(item);
      } else {
        map["Residential & Campus Services"].push(item);
      }
    }
    return map;
  }, [items]);

  const handleChoose = (item: CatalogItem) => {
    onSelectItem(item);
    setFocused(false);
    setQuery("");
  };

  return (
    <div className="pointer-events-auto flex w-[calc(100vw-24px)] max-w-[348px] flex-col gap-2">
      {/* Identity + Floating Search Bar */}
      <div className="rounded-xl border border-stone-300/90 bg-[#faf8f4]/95 shadow-lg backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-stone-200/80 px-3.5 py-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#781f19] text-[11px] font-bold tracking-tight text-[#f7eedc]">
              IM
            </span>
            <div className="leading-tight">
              <div className="text-[13px] font-semibold tracking-tight text-stone-900">
                IIT Madras Digital Twin
              </div>
              <div className="text-[10px] text-stone-500">
                608.7 acres · Chennai · EPSG:32644
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleNav}
              title="Campus Route Finder"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                navOpen
                  ? "bg-[#781f19] text-white"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              }`}
            >
              <Navigation className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Route</span>
            </button>
            <button
              type="button"
              onClick={onToggleDirectory}
              title="Location Directory"
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                directoryOpen
                  ? "bg-stone-800 text-white"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              }`}
            >
              <FolderTree className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Index</span>
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative px-2.5 py-2">
          <Search className="pointer-events-none absolute left-5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={query}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 180)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Gajendra Circle, Central Library, Ganga…"
            aria-label="Search IIT Madras campus locations"
            className="w-full rounded-lg border border-stone-200 bg-white py-1.5 pl-8 pr-7 text-[12.5px] text-stone-900 placeholder:text-stone-400 focus:border-[#781f19] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Search Dropdown */}
        {focused && (
          <div className="max-h-72 overflow-y-auto border-t border-stone-200/80 px-1.5 py-1.5">
            {query.trim() === "" ? (
              <div>
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                  Verified Key Landmarks
                </div>
                {QUICK_PICKS.map((name) => {
                  const found = items.find((i) => i.name === name);
                  if (!found) return null;
                  return (
                    <button
                      key={found.id}
                      type="button"
                      onMouseDown={() => handleChoose(found)}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[12px] text-stone-800 hover:bg-stone-100"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            VERIF_DOT[found.verification_category] || "bg-stone-400"
                          }`}
                        />
                        <span className="truncate font-medium">{found.name}</span>
                      </span>
                      <span className="ml-2 shrink-0 text-[10px] text-stone-400">
                        {found.zone}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : searchResults.length === 0 ? (
              <div className="px-3 py-4 text-center text-[12px] text-stone-500">
                No verified campus feature matches &ldquo;{query}&rdquo;.
              </div>
            ) : (
              searchResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onMouseDown={() => handleChoose(item)}
                  className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left hover:bg-stone-100"
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-medium text-stone-900">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          VERIF_DOT[item.verification_category] || "bg-stone-400"
                        }`}
                      />
                      <span className="truncate">{item.name}</span>
                    </div>
                    {item.alt_names.length > 0 && (
                      <div className="truncate pl-3.5 text-[10px] text-stone-500">
                        {item.alt_names.slice(0, 3).join(" · ")}
                      </div>
                    )}
                  </div>
                  <span className="shrink-0 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] capitalize text-stone-600">
                    {item.category.replace("_", " ")}
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Collapsible Verified Campus Location Directory */}
      {directoryOpen && (
        <div className="max-h-[58vh] overflow-y-auto rounded-xl border border-stone-300/90 bg-[#faf8f4]/95 p-2 shadow-lg backdrop-blur-md">
          <div className="mb-1.5 flex items-center justify-between px-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-600">
              <Compass className="h-3.5 w-3.5 text-[#781f19]" />
              Campus Directory ({items.length})
            </span>
            <button
              type="button"
              onClick={onToggleDirectory}
              className="rounded p-0.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700"
              aria-label="Close directory"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-1">
            {Object.entries(groups).map(([groupName, groupItems]) => {
              const isOpen = openGroup === groupName;
              return (
                <div
                  key={groupName}
                  className="overflow-hidden rounded-lg border border-stone-200/80 bg-white/80"
                >
                  <button
                    type="button"
                    onClick={() => setOpenGroup(isOpen ? "" : groupName)}
                    className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[11.5px] font-semibold text-stone-800 hover:bg-stone-50"
                  >
                    <span>
                      {groupName}{" "}
                      <span className="font-normal text-stone-400">
                        ({groupItems.length})
                      </span>
                    </span>
                    {isOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 text-stone-500" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-stone-500" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="max-h-52 overflow-y-auto border-t border-stone-100 p-1">
                      {groupItems.map((item) => {
                        const active = item.id === selectedId;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelectItem(item)}
                            className={`flex w-full items-center justify-between rounded px-2 py-1 text-left text-[11.5px] transition-colors ${
                              active
                                ? "bg-[#781f19] text-white"
                                : "text-stone-700 hover:bg-stone-100"
                            }`}
                          >
                            <span className="flex items-center gap-1.5 truncate">
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                  active
                                    ? "bg-[#f2d084]"
                                    : VERIF_DOT[item.verification_category] || "bg-stone-400"
                                }`}
                              />
                              <span className="truncate">{item.name}</span>
                            </span>
                            {item.official_map_grid && (
                              <span
                                className={`ml-1.5 shrink-0 text-[9.5px] ${
                                  active ? "text-stone-200" : "text-stone-400"
                                }`}
                              >
                                {item.official_map_grid.split(" ")[0]}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
