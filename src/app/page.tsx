"use client";

import dynamic from "next/dynamic";

const CampusExplorer = dynamic(
  () => import("@/components/CampusExplorer").then((m) => m.CampusExplorer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#f3f0ea] text-stone-800">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#781f19] border-t-transparent" />
        <p className="mt-3 text-sm font-medium">
          Initializing IIT Madras 3D Digital Twin…
        </p>
      </div>
    ),
  }
);

export default function HomePage() {
  return <CampusExplorer />;
}
