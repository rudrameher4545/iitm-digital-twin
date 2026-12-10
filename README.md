# IIT Madras — Geographically Accurate 3D Digital Twin

An interactive, browser-based 3D geospatial digital twin of the **real Indian Institute of Technology Madras (IITM) main campus** in Chennai, Tamil Nadu, India (`608.67 acres` / `2.463 km²` mapped perimeter).

Built strictly from verifiable geographic datasets (**OpenStreetMap v0.6 vector geometry**, **Official IIT Madras 2021 & 2014 Campus Maps**, **Copernicus Sentinel-2 / DEM references**, and **CC-licensed Wikimedia Commons exterior photographs**), projected deterministically through **WGS84 (`EPSG:4326`) → UTM Zone 44N (`EPSG:32644`) → 1:1 metric Three.js world space**.

---

## Key Capabilities

- **Geographically Accurate Complete Campus (`way/24730814`)**: Full 608.67-acre perimeter wall, 368 verified campus building footprints (including 23 multi-courtyard multipolygon relations for hostels, Himalaya Mess, and NAC-1), 777 road/footpath segments, IIT Lake (with central island) & Oxidation Ponds, 67 mapped woodlands, wetlands, orchards & sports grounds (Chemplast Cricket Ground, Manohar C. Watsa Stadium, Sangam Ground, Hockey & Football fields), plus surrounding Chennai urban context.
- **Deterministic Metric CRS Pipeline (`EPSG:32644`)**: Exact WGS84 ↔ UTM Zone 44N ↔ Three.js (`1 unit = 1 metre`, `+X = East`, `+Y = Up`, `-Z = North`) forward and reverse projection (`< 0.001 m` round-trip error, `< 0.05%` scale variance against WGS84 ellipsoidal Vincenty geodesics). Hover or click anywhere to inspect live reverse-projected WGS84 & UTM 44N coordinates.
- **Photographically Grounded Hero Landmarks**: Footprint-locked 3D reconstructions of Gajendra Circle (twin sculpted elephants + scalloped lotus fountain), Main Gate maroon-granite emblem pylon, Open Air Theatre (stepped Roman amphitheatre), Himalaya Mess, Mandakini 9-storey ochre stair towers, Eastern modular hostels with pyramidal stairwell pavilions, Biosciences concrete tower with ceramic mosaic, Swimming Pool, Central Workshop sawtooth roof, and Overhead Water Towers (`Tank of 1974`).
- **Strict Anti-Hallucination & Provenance Transparency**: Every building carries a verification category (`Verified Architectural`, `Verified Geographic`, `Estimated Geometry`, or `Unmapped / Disclosed`), confidence score, explicit height assumption, OSM source link, and licensed Wikimedia Commons photograph where available. Post-2021 buildings lacking OSM footprints (e.g., Sudha & Shankar Innovation Hub, NAC-III, June 2026 PPP PhD Hostels) are transparently disclosed without fabricated massing.
- **Real-Network A\* Campus Navigation**: Computes walking routes strictly along the verified 1,039-node OpenStreetMap road & footpath network (never cutting through buildings, lakes, or forests), with mapped path distance, estimated walking time, highlighted 3D route ribbon, and clickable turn-by-turn turning points.
- **Interactive Exploration & Map Layers**: Aerial overview intro framing the full boundary, smooth camera flights, North-Up compass snap, Human-Scale street perspective toggle, Building Transparency (X-Ray), Realistic / Footprint / Confidence Audit rendering modes, Functional Zone overlays (Academic, Hostel, Residential), and optional licensed OSM/CARTO & Copernicus Sentinel-2 basemaps.

---

## Repository Structure

```text
iitm-digital-twin/
├── data/                         # Authoritative GeoJSON & JSON geospatial datasets
│   ├── campus-boundary.geojson   # Real OSM boundary (way/24730814) + functional zone envelopes
│   ├── buildings.geojson         # 368 verified campus building footprints with full provenance
│   ├── surroundings.geojson      # Surrounding Chennai context buildings (>=120 m²)
│   ├── roads.geojson             # 777 mapped campus & arterial roads, avenues & footpaths
│   ├── landmarks.geojson         # 22 verified named campus gates, monuments & grounds
│   ├── vegetation.geojson        # 67 mapped woodlands, wetlands, orchards & sports fields
│   ├── water.geojson             # 10 verified lakes, ponds & waterways
│   ├── building-catalog.json     # Searchable metadata catalog + unmapped disclosures
│   └── routing-graph.json        # Connected 1,039-node OSM pedestrian/road routing graph
├── public/data/                  # Static web copy served by Next.js
├── research/
│   ├── sources.md                # Authoritative references, dates, coverage & licenses
│   └── accuracy-report.md        # Validation tests, discrepancies, performance benchmarks
├── scripts/
│   └── build_gis_datasets.py     # Reproducible OSM -> GeoJSON + EPSG:32644 pipeline
├── src/
│   ├── app/                      # Next.js 15 App Router entrypoints
│   ├── components/
│   │   ├── CampusExplorer.tsx    # Application state, routing & camera orchestration
│   │   ├── scene/                # React Three Fiber 3D scene layers & camera rig
│   │   └── ui/                   # Minimalist responsive HUD, inspector, search & layers
│   └── lib/
│       ├── geo/                  # proj4 EPSG:32644 pipeline, Vincenty geodesics, A* router
│       └── three/                # Batched extrusions, hero landmarks, vegetation scatter
└── tests/
    └── geo.test.ts               # Automated CRS, geodesic, routing & GeoJSON tests
```

---

## Installation & Running Locally

### Prerequisites
- **Node.js** 20+ and **npm** 10+
- **Python** 3.10+ (only needed if regenerating GeoJSON files from raw OSM data)

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Automated Geospatial & Routing Validation Tests
```bash
npm test
```

### 3. Start Development Server
```bash
npm run dev
```
Open `http://localhost:3000` in a WebGL2-capable browser.

### 4. Production Build & Serve
```bash
npm run build
npm run start
```

### 5. Rebuilding GIS Datasets (Optional)
If `research/raw/osm_api_map.json` is refreshed from OpenStreetMap:
```bash
npm run build:gis
```
This regenerates all GeoJSON/JSON files in `data/` and syncs them into `public/data/`.

---

## Controls Quick Guide

- **Orbit / Tilt**: Left-click drag (or single-finger drag on mobile)
- **Pan**: Right-click drag or Shift + drag (two-finger drag on mobile)
- **Zoom**: Scroll wheel (pinch-to-zoom on mobile)
- **Inspect Building**: Click any 3D structure or search via the top-left floating bar
- **North Compass**: Click the compass button (bottom-right) to snap cleanly to North-Up
- **Human-Scale Mode**: Click the street-view person icon (bottom-right) to explore near eye level
- **Accuracy Audit**: Open **Layers → Accuracy** to color-code every campus building by verification tier

---

## Attribution & Data Licenses

- **Geospatial Vector Data**: `© OpenStreetMap contributors` (ODbL 1.0)
- **Institutional Map Cross-References**: Official IIT Madras Campus Maps (2021 & 2014) and IIT Madras Heritage Centre archives
- **Reference Photographs**: Wikimedia Commons contributors under CC BY-SA 3.0 / 4.0 & Public Domain (individual photographer credits displayed in the Building Inspector)
- **Optional Reference Basemaps**: CARTO Voyager (`© OpenStreetMap contributors © CARTO`) and Copernicus Sentinel-2 Cloudless (`EOX IT Services GmbH`, CC BY 4.0)
