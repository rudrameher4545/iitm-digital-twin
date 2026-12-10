"use client";

import React, { useMemo } from "react";
import { Html } from "@react-three/drei";
import type { CatalogItem, ComputedRoute } from "@/lib/geo/types";

interface LabelsOverlayProps {
  catalogItems: CatalogItem[];
  visible: boolean;
  selectedId: string | null;
  route: ComputedRoute | null;
  onSelect: (item: CatalogItem) => void;
}

// Well-spaced flagship campus landmarks for clean, non-overlapping aerial readability
const PRIORITY_LABEL_OSM_IDS = new Set([
  "node/268789828", // Main Gate
  "node/14107890266", // Velachery Gate
  "node/3405085748", // Taramani Gate
  "way/1458957614", // Gajendra Circle
  "way/30029289", // Administrative Block
  "relation/19970186", // NAC-1
  "way/1082797567", // CSE
  "way/30038504", // Electrical Engg
  "way/1444444755", // Chemical & MME
  "way/220320701", // Biosciences / Biotech
  "way/589416424", // OAT
  "way/30037051", // SAC
  "relation/19968668", // Himalaya Mess
  "relation/19968587", // Mandakini
  "relation/19968586", // Ganga
  "way/29502885", // Chemplast Cricket Ground
  "node/2245513273", // Watsa Stadium
  "relation/19969911", // IIT Lake
]);

const SHORT_NAMES: Record<string, string> = {
  "Main Gate (IIT Madras)": "Main Gate",
  "Administrative Block": "Admin Block",
  "Department of Computer Science and Engineering": "CSE Dept",
  "Department of Electrical Engineering (ESB)": "Electrical (ESB)",
  "S. Ranganathan Building (Chemical & Metallurgical Engineering)": "Chemical & MME",
  "Department of Biotechnology (Bhupat & Jyoti Mehta School of Biosciences)": "Biotechnology",
  "New Academic Complex 1 (NAC-1)": "NAC-1",
  "Himalaya Mess (Mega Mess II)": "Himalaya Mess",
  "Student Activity Centre (SAC)": "SAC",
  "Open Air Theatre (OAT)": "Open Air Theatre",
  "Manohar C. Watsa Stadium": "Watsa Stadium",
  "Chemplast Cricket Ground": "Chemplast Ground",
};

export const LabelsOverlay: React.FC<LabelsOverlayProps> = ({
  catalogItems,
  visible,
  selectedId,
  route,
  onSelect,
}) => {
  const labeledItems = useMemo(() => {
    const hiddenByRoute = new Set<string>();
    if (route) {
      hiddenByRoute.add(route.from.id);
      hiddenByRoute.add(route.to.id);
    }
    return catalogItems.filter((item) => {
      if (hiddenByRoute.has(item.id)) return false;
      return (
        (item.osm_id && PRIORITY_LABEL_OSM_IDS.has(item.osm_id)) ||
        item.id === selectedId
      );
    });
  }, [catalogItems, selectedId, route]);

  if (!visible) return null;

  return (
    <group name="labels-overlay">
      {labeledItems.map((item) => {
        const isSelected = item.id === selectedId;
        const y = (item.height_m || 4) + (isSelected ? 11 : 7);
        const label = SHORT_NAMES[item.name] || item.name;
        const isGateOrMonument =
          item.category === "gate" || item.category === "monument";

        return (
          <Html
            key={item.id}
            position={[item.local_x, y, item.local_z]}
            center
            zIndexRange={[15, 0]}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(item);
              }}
              className={`cursor-pointer whitespace-nowrap rounded-full border px-2 py-0.5 text-[9.5px] font-medium tracking-tight shadow-sm transition-transform hover:scale-105 ${
                isSelected
                  ? "border-[#b48b3e] bg-[#781f19] text-white shadow-md"
                  : isGateOrMonument
                  ? "border-[#781f19]/35 bg-[#faf8f4]/94 text-[#781f19]"
                  : "border-stone-300/85 bg-white/88 text-stone-800"
              }`}
            >
              {label}
            </button>
          </Html>
        );
      })}
    </group>
  );
};
